import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState, useCallback } from 'react';
import {
  View, Text, TouchableOpacity, ScrollView, FlatList,
  ActivityIndicator, Alert, Platform, Image,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { supabase } from '@/lib/supabase';
import { scheduleBookingConfirmation, scheduleBookingReminder } from '@/lib/notifications';
import BarberCard, { type Barber } from '@/components/BarberCard';

// ── Types ─────────────────────────────────────────────────────────────────────
type DayItem = {
  date: Date;
  dayLabel: string;
  dayNumber: string;
  monthLabel: string;
  isoDate: string;
  dayOfWeek: number;
};

type TimeSlot = {
  time: string;
  label: string;
  taken: boolean;
};

type BarberSchedule = {
  is_working: boolean;
  start_time: string; // "09:00:00"
  end_time: string;   // "19:00:00"
} | null;

// ── Helpers ───────────────────────────────────────────────────────────────────
const DAY_NAMES   = ['Dom', 'Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb'];
const MONTH_NAMES = ['Ene','Feb','Mar','Abr','May','Jun','Jul','Ago','Sep','Oct','Nov','Dic'];

function buildDays(count = 14): DayItem[] {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return Array.from({ length: count }, (_, i) => {
    const d = new Date(today);
    d.setDate(today.getDate() + i);
    return {
      date: d,
      dayLabel:   DAY_NAMES[d.getDay()],
      dayNumber:  String(d.getDate()).padStart(2, '0'),
      monthLabel: MONTH_NAMES[d.getMonth()],
      isoDate:    d.toISOString().split('T')[0],
      dayOfWeek:  d.getDay(),
    };
  });
}

function buildSlots(durationMinutes: number, openH = 9, closeH = 19): TimeSlot[] {
  const slots: TimeSlot[] = [];
  const total = (closeH - openH) * 60;
  let cursor = 0;
  while (cursor + durationMinutes <= total) {
    const abs = openH * 60 + cursor;
    const h = Math.floor(abs / 60);
    const m = abs % 60;
    const time  = `${String(h).padStart(2,'0')}:${String(m).padStart(2,'0')}`;
    const h12   = h % 12 === 0 ? 12 : h % 12;
    const label = `${h12}:${String(m).padStart(2,'0')} ${h < 12 ? 'AM' : 'PM'}`;
    slots.push({ time, label, taken: false });
    cursor += durationMinutes;
  }
  return slots;
}

function toHM(pgTime: string) { return pgTime.slice(0, 5); }

function parseHour(pgTime: string) {
  const [h] = pgTime.split(':').map(Number);
  return h;
}

// ── Screen ────────────────────────────────────────────────────────────────────
export default function BookingScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{
    barbershopId: string;
    barbershopName: string;
    serviceId: string;
    serviceName: string;
    servicePrice: string;
    serviceDuration: string;
  }>();

  const duration = parseInt(params.serviceDuration ?? '30', 10);
  const price    = parseFloat(params.servicePrice ?? '0');
  const DAYS     = buildDays(14);

  // ── State ─────────────────────────────────────────────────────────────────
  const [barbers, setBarbers]               = useState<Barber[]>([]);
  const [selectedBarber, setSelectedBarber] = useState<Barber | null | undefined>(undefined); // undefined = no elegido aún
  const [barberSchedule, setBarberSchedule] = useState<BarberSchedule>(null);

  const [selectedDay,  setSelectedDay]  = useState<DayItem>(DAYS[0]);
  const [slots,        setSlots]        = useState<TimeSlot[]>([]);
  const [selectedSlot, setSelectedSlot] = useState<TimeSlot | null>(null);

  const [loadingBarbers, setLoadingBarbers] = useState(true);
  const [loadingSlots,   setLoadingSlots]   = useState(false);
  const [confirming,     setConfirming]     = useState(false);
  const [confirmed,      setConfirmed]      = useState(false);

  // ── Fetch barbers ─────────────────────────────────────────────────────────
  useEffect(() => {
    (async () => {
      const { data } = await supabase
        .from('barbers')
        .select('id, name, photo_url, bio')
        .eq('barbershop_id', params.barbershopId)
        .eq('is_active', true)
        .order('name');
      setBarbers((data as Barber[]) ?? []);
      setLoadingBarbers(false);
    })();
  }, []);

  // ── Fetch barber schedule for selected day ────────────────────────────────
  const fetchSchedule = useCallback(async (barberId: string | null, dayOfWeek: number): Promise<BarberSchedule> => {
    if (!barberId) {
      setBarberSchedule(null);
      return null;
    }
    const { data } = await supabase
      .from('barber_schedules')
      .select('is_working, start_time, end_time')
      .eq('barber_id', barberId)
      .eq('day_of_week', dayOfWeek)
      .single();
    setBarberSchedule(data as BarberSchedule);
    return data as BarberSchedule;
  }, []);

  // ── Fetch occupied slots ──────────────────────────────────────────────────
  const fetchSlots = useCallback(async (
    isoDate: string,
    barberId: string | null,
    schedule: BarberSchedule,
  ) => {
    setLoadingSlots(true);
    setSelectedSlot(null);

    // Si el barbero no trabaja ese día
    if (barberId && schedule && !schedule.is_working) {
      setSlots([]);
      setLoadingSlots(false);
      return;
    }

    // Determinar rango horario
    const openH  = schedule ? parseHour(schedule.start_time) : 9;
    const closeH = schedule ? parseHour(schedule.end_time)   : 19;
    const base   = buildSlots(duration, openH, closeH);

    // Query de reservas existentes
    let query = supabase
      .from('bookings')
      .select('booking_time')
      .eq('booking_date', isoDate)
      .eq('status', 'confirmed');

    if (barberId) {
      query = query.eq('barber_id', barberId);
    } else {
      query = query.eq('barbershop_id', params.barbershopId);
    }

    const { data } = await query;
    const taken = new Set((data ?? []).map((b: any) => toHM(b.booking_time)));
    setSlots(base.map(s => ({ ...s, taken: taken.has(s.time) })));
    setLoadingSlots(false);
  }, [duration, params.barbershopId]);

  // Cuando cambia barbero o día → refetch schedule y luego slots con el valor recién llegado
  useEffect(() => {
    if (selectedBarber === undefined) return;
    const barberId = selectedBarber?.id ?? null;
    (async () => {
      const schedule = await fetchSchedule(barberId, selectedDay.dayOfWeek);
      await fetchSlots(selectedDay.isoDate, barberId, schedule);
    })();
  }, [selectedBarber, selectedDay]);

  function handleSelectBarber(barber: Barber | null) {
    setSelectedBarber(barber);
    setSelectedSlot(null);
    const barberId = barber?.id ?? null;
    fetchSchedule(barberId, selectedDay.dayOfWeek);
  }

  // ── Confirm ───────────────────────────────────────────────────────────────
  async function handleConfirm() {
    if (!selectedSlot || selectedBarber === undefined) return;
    setConfirming(true);

    const { data: { user } } = await supabase.auth.getUser();
    if (!user) {
      Alert.alert('Sesión expirada', 'Vuelve a iniciar sesión.');
      setConfirming(false);
      return;
    }

    const { error } = await supabase.from('bookings').insert({
      user_id:      user.id,
      barbershop_id: params.barbershopId,
      service_id:   params.serviceId,
      barber_id:    selectedBarber?.id ?? null,
      booking_date: selectedDay.isoDate,
      booking_time: selectedSlot.time,
      status:       'confirmed',
    });

    setConfirming(false);
    if (error) {
      Alert.alert('Error al reservar', error.message ?? 'No se pudo confirmar. Intenta de nuevo.');
      return;
    }

    const dateLabel = `${selectedDay.dayLabel} ${selectedDay.dayNumber} ${selectedDay.monthLabel}`;
    await Promise.allSettled([
      scheduleBookingConfirmation({
        serviceName:    params.serviceName ?? '',
        barbershopName: params.barbershopName ?? '',
        dateLabel,
        timeLabel:      selectedSlot.label,
      }),
      scheduleBookingReminder({
        serviceName:    params.serviceName ?? '',
        barbershopName: params.barbershopName ?? '',
        dateLabel,
        timeLabel:      selectedSlot.label,
        bookingDate:    selectedDay.isoDate,
        bookingTime:    selectedSlot.time,
      }),
    ]);
    setConfirmed(true);
  }

  // ── Success ───────────────────────────────────────────────────────────────
  if (confirmed) {
    return (
      <SafeAreaView className="flex-1 bg-uc-bg items-center justify-center px-8">
        <View className="w-24 h-24 bg-uc-gold/15 rounded-full items-center justify-center mb-6 border border-uc-gold/30">
          <Ionicons name="checkmark-circle" size={52} color="#C5A880" />
        </View>
        <Text className="text-white text-3xl font-black text-center mb-2 tracking-tight">¡Cita Confirmada!</Text>
        <Text className="text-[#888888] text-base text-center leading-7 mb-1">{params.serviceName}</Text>
        {selectedBarber && (
          <Text className="text-[#666666] text-sm text-center mb-1">con {selectedBarber.name}</Text>
        )}
        <Text className="text-uc-gold font-bold text-base text-center mb-10">
          {selectedDay.dayLabel} {selectedDay.dayNumber} {selectedDay.monthLabel}  ·  {selectedSlot?.label}
        </Text>
        <TouchableOpacity onPress={() => router.push('/hub')} className="w-full bg-uc-gold py-5 rounded-[20px] items-center mb-4" activeOpacity={0.85}>
          <Text className="text-[#111111] font-black text-base">Volver al Hub</Text>
        </TouchableOpacity>
        <TouchableOpacity onPress={() => router.push('/appointments')} className="w-full bg-[#1A1A1A] py-5 rounded-[20px] items-center border border-[#2A2A2A]" activeOpacity={0.85}>
          <Text className="text-[#888888] font-semibold text-base">Ver mis citas</Text>
        </TouchableOpacity>
      </SafeAreaView>
    );
  }

  const barberNotWorking = selectedBarber !== undefined && selectedBarber !== null
    && barberSchedule && !barberSchedule.is_working;

  // ── Main ──────────────────────────────────────────────────────────────────
  return (
    <View className="flex-1 bg-uc-bg">
      <SafeAreaView className="flex-1">

        {/* Header */}
        <View className={`flex-row items-center px-6 mb-6 ${Platform.OS === 'android' ? 'mt-4' : 'mt-2'}`}>
          <TouchableOpacity onPress={() => router.back()} className="w-12 h-12 bg-[#1A1A1A] rounded-full items-center justify-center border border-[#2A2A2A] mr-4">
            <Ionicons name="arrow-back" size={22} color="#FFFFFF" />
          </TouchableOpacity>
          <View className="flex-1">
            <Text className="text-[#888888] text-xs font-medium tracking-widest uppercase mb-0.5">Reservar cita</Text>
            <Text className="text-white text-xl font-black tracking-tight" numberOfLines={1}>{params.serviceName}</Text>
          </View>
          <View className="bg-uc-gold/10 px-3 py-1.5 rounded-full border border-uc-gold/30">
            <Text className="text-uc-gold font-bold text-sm">${price.toFixed(2)}</Text>
          </View>
        </View>

        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 140 }}>

          {/* ── PASO 1: Elige tu barbero ── */}
          <View className="mb-8">
            <Text className="text-white text-lg font-bold px-6 mb-4">Elige tu barbero</Text>
            {loadingBarbers ? (
              <View className="px-6"><ActivityIndicator size="small" color="#C5A880" /></View>
            ) : (
              <FlatList
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={{ paddingHorizontal: 24 }}
                data={[null, ...barbers] as (Barber | null)[]}
                keyExtractor={(item) => item?.id ?? 'any'}
                renderItem={({ item }) => (
                  <BarberCard
                    barber={item}
                    isSelected={
                      item === null
                        ? selectedBarber === null
                        : selectedBarber?.id === item?.id
                    }
                    onSelect={handleSelectBarber}
                  />
                )}
              />
            )}
          </View>

          {/* El resto solo aparece una vez elegido el barbero */}
          {selectedBarber !== undefined && (
            <>
              {/* ── PASO 2: Elige el día ── */}
              <View className="mb-8">
                <Text className="text-white text-lg font-bold px-6 mb-4">Selecciona el día</Text>
                <FlatList
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  data={DAYS}
                  keyExtractor={(item) => item.isoDate}
                  contentContainerStyle={{ paddingHorizontal: 24 }}
                  renderItem={({ item }) => {
                    const isSelected = item.isoDate === selectedDay.isoDate;
                    return (
                      <TouchableOpacity
                        onPress={() => setSelectedDay(item)}
                        activeOpacity={0.8}
                        className={`mr-3 w-16 py-4 rounded-3xl items-center border ${isSelected ? 'bg-uc-gold border-uc-gold' : 'bg-[#1A1A1A] border-[#2A2A2A]'}`}
                      >
                        <Text className={`text-xs font-semibold mb-1 ${isSelected ? 'text-[#111111]' : 'text-[#666666]'}`}>{item.dayLabel}</Text>
                        <Text className={`text-2xl font-black mb-1 ${isSelected ? 'text-[#111111]' : 'text-white'}`}>{item.dayNumber}</Text>
                        <Text className={`text-xs ${isSelected ? 'text-[#333333]' : 'text-[#555555]'}`}>{item.monthLabel}</Text>
                      </TouchableOpacity>
                    );
                  }}
                />
              </View>

              {/* ── PASO 3: Horarios ── */}
              <View className="px-6 mb-8">
                <View className="flex-row justify-between items-center mb-4">
                  <Text className="text-white text-lg font-bold">Selecciona el horario</Text>
                  {!barberNotWorking && (
                    <View className="flex-row items-center">
                      <View className="w-2.5 h-2.5 rounded-full bg-uc-gold mr-1.5" />
                      <Text className="text-[#666666] text-xs mr-3">Libre</Text>
                      <View className="w-2.5 h-2.5 rounded-full bg-[#2A2A2A] mr-1.5" />
                      <Text className="text-[#666666] text-xs">Ocupado</Text>
                    </View>
                  )}
                </View>

                {barberNotWorking ? (
                  <View className="bg-[#1A1A1A] p-8 rounded-3xl border border-dashed border-[#2A2A2A] items-center">
                    <Ionicons name="moon-outline" size={32} color="#444444" />
                    <Text className="text-[#555555] font-medium mt-3 text-center">
                      {selectedBarber?.name} no trabaja este día.{'\n'}Elige otro día o selecciona "Cualquier barbero".
                    </Text>
                  </View>
                ) : loadingSlots ? (
                  <View className="py-10 items-center">
                    <ActivityIndicator size="small" color="#C5A880" />
                    <Text className="text-[#555555] mt-3 text-sm">Verificando disponibilidad...</Text>
                  </View>
                ) : (
                  <View className="flex-row flex-wrap">
                    {slots.map(slot => {
                      const isSel = selectedSlot?.time === slot.time;
                      return (
                        <TouchableOpacity
                          key={slot.time}
                          onPress={() => !slot.taken && setSelectedSlot(slot)}
                          disabled={slot.taken}
                          activeOpacity={slot.taken ? 1 : 0.8}
                          className={`w-[30%] mr-[3.33%] mb-3 py-4 rounded-2xl items-center border ${
                            slot.taken ? 'bg-[#141414] border-[#1E1E1E]'
                            : isSel ? 'bg-uc-gold border-uc-gold'
                            : 'bg-[#1A1A1A] border-[#2A2A2A]'
                          }`}
                        >
                          {slot.taken
                            ? <Ionicons name="close" size={16} color="#333333" />
                            : <Text className={`text-sm font-bold ${isSel ? 'text-[#111111]' : 'text-[#CCCCCC]'}`}>{slot.label}</Text>
                          }
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                )}
              </View>

              {/* ── Resumen ── */}
              {selectedSlot && (
                <View className="mx-6 mb-8 bg-[#1A1A1A] rounded-3xl p-5 border border-[#2A2A2A]">
                  <Text className="text-[#666666] text-xs font-medium tracking-widest uppercase mb-4">Resumen de tu cita</Text>
                  <View className="flex-row justify-between mb-3">
                    <Text className="text-[#888888]">Servicio</Text>
                    <Text className="text-white font-semibold" numberOfLines={1}>{params.serviceName}</Text>
                  </View>
                  {selectedBarber && (
                    <View className="flex-row justify-between mb-3">
                      <Text className="text-[#888888]">Barbero</Text>
                      <Text className="text-white font-semibold">{selectedBarber.name}</Text>
                    </View>
                  )}
                  <View className="flex-row justify-between mb-3">
                    <Text className="text-[#888888]">Fecha</Text>
                    <Text className="text-white font-semibold">{selectedDay.dayLabel} {selectedDay.dayNumber} {selectedDay.monthLabel}</Text>
                  </View>
                  <View className="flex-row justify-between mb-3">
                    <Text className="text-[#888888]">Hora</Text>
                    <Text className="text-white font-semibold">{selectedSlot.label}</Text>
                  </View>
                  <View className="flex-row justify-between mb-3">
                    <Text className="text-[#888888]">Duración</Text>
                    <Text className="text-white font-semibold">{duration} min</Text>
                  </View>
                  <View className="w-full h-[1px] bg-[#2A2A2A] my-2" />
                  <View className="flex-row justify-between mt-2">
                    <Text className="text-white font-bold">Total</Text>
                    <Text className="text-uc-gold font-black text-lg">${price.toFixed(2)}</Text>
                  </View>
                </View>
              )}
            </>
          )}
        </ScrollView>

        {/* ── Sticky CTA ── */}
        <View className="px-6 pb-8 pt-4 border-t border-[#1E1E1E]">
          <TouchableOpacity
            onPress={handleConfirm}
            disabled={!selectedSlot || confirming || selectedBarber === undefined}
            activeOpacity={0.85}
            className={`w-full py-5 rounded-[20px] items-center justify-center flex-row ${
              selectedSlot && !confirming ? 'bg-uc-gold' : 'bg-[#1A1A1A] border border-[#2A2A2A]'
            }`}
          >
            {confirming ? (
              <ActivityIndicator size="small" color="#111111" />
            ) : (
              <>
                <Ionicons
                  name={selectedSlot ? 'checkmark-circle' : selectedBarber === undefined ? 'person-outline' : 'time-outline'}
                  size={20}
                  color={selectedSlot ? '#111111' : '#444444'}
                />
                <Text className={`text-base font-black ml-2 tracking-wide ${selectedSlot ? 'text-[#111111]' : 'text-[#444444]'}`}>
                  {selectedBarber === undefined
                    ? 'Primero elige un barbero'
                    : selectedSlot
                    ? 'Confirmar Cita'
                    : 'Elige día y horario'}
                </Text>
              </>
            )}
          </TouchableOpacity>
        </View>

      </SafeAreaView>
    </View>
  );
}
