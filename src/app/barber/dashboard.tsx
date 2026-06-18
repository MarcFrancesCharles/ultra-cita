import { useEffect, useState, useCallback } from 'react';
import {
  View, Text, TouchableOpacity, FlatList, ActivityIndicator,
  RefreshControl, Platform, Alert, ScrollView,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { supabase } from '@/lib/supabase';
import { getUserRoles } from '@/lib/roles';

type Booking = {
  id: string;
  booking_date: string;
  booking_time: string;
  status: string;
  client_name: string | null;
  user_id: string | null;
  barber_id: string | null;
  services: { name: string; duration_minutes: number; price: number } | null;
  barbers: { name: string } | null;
};

type BarberChip = { id: string; name: string };

const STATUS_CONFIG = {
  confirmed: { label: 'Confirmada', color: 'text-green-400',  bg: 'bg-green-500/10'  },
  pending:   { label: 'Pendiente',  color: 'text-yellow-400', bg: 'bg-yellow-500/10' },
  cancelled: { label: 'Cancelada',  color: 'text-red-400',    bg: 'bg-red-500/10'    },
} as const;

// Lunes = 0 en nuestro display, Domingo = 6
const DAY_LETTERS = ['L', 'M', 'X', 'J', 'V', 'S', 'D'];
const MONTH_NAMES = [
  'Enero','Febrero','Marzo','Abril','Mayo','Junio',
  'Julio','Agosto','Septiembre','Octubre','Noviembre','Diciembre',
];

function isoDate(d: Date) {
  return d.toISOString().split('T')[0];
}

function getWeekStart(date: Date): Date {
  const d = new Date(date);
  d.setHours(0, 0, 0, 0);
  const day = d.getDay(); // 0 = domingo
  const diff = day === 0 ? -6 : 1 - day; // retroceder hasta el lunes
  d.setDate(d.getDate() + diff);
  return d;
}

function getWeekDays(weekStart: Date): Date[] {
  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date(weekStart);
    d.setDate(d.getDate() + i);
    return d;
  });
}

export default function BarberDashboard() {
  const router  = useRouter();
  const today   = new Date();
  today.setHours(0, 0, 0, 0);

  const [weekStart,   setWeekStart]   = useState<Date>(() => getWeekStart(today));
  const [selectedDay, setSelectedDay] = useState<Date>(new Date(today));

  const [bookings,     setBookings]     = useState<Booking[]>([]);
  const [loading,      setLoading]      = useState(true);
  const [refreshing,   setRefreshing]   = useState(false);
  const [initialized,  setInitialized]  = useState(false);

  const [barberId,     setBarberId]     = useState<string | null>(null);
  const [barbershopId, setBarbershopId] = useState<string | null>(null);
  const [isAdmin,      setIsAdmin]      = useState(false);
  const [barbers,      setBarbers]      = useState<BarberChip[]>([]);
  const [filterBarber, setFilterBarber] = useState<string | 'all'>('all');

  // ── Semana: días de la semana visible ─────────────────────────────────────
  const weekDays = getWeekDays(weekStart);
  const monthLabel = (() => {
    const mid = weekDays[3]; // miércoles = medio de la semana
    return `${MONTH_NAMES[mid.getMonth()]} ${mid.getFullYear()}`;
  })();

  function prevWeek() {
    const d = new Date(weekStart);
    d.setDate(d.getDate() - 7);
    setWeekStart(d);
    setSelectedDay(d); // ir al lunes de la semana anterior
  }

  function nextWeek() {
    const d = new Date(weekStart);
    d.setDate(d.getDate() + 7);
    setWeekStart(d);
    setSelectedDay(d);
  }

  // ── Fetch bookings ─────────────────────────────────────────────────────────
  const fetchBookings = useCallback(async (
    bId: string | null,
    bsId: string | null,
    date: Date,
    admin: boolean,
    barberFilter: string | 'all',
  ) => {
    let query = supabase
      .from('bookings')
      .select(`
        id, booking_date, booking_time, status, client_name, user_id, barber_id,
        services ( name, duration_minutes, price ),
        barbers ( name )
      `)
      .eq('booking_date', isoDate(date))
      .neq('status', 'cancelled')
      .order('booking_time');

    if (admin && bsId) {
      if (barberFilter !== 'all') {
        query = query.eq('barber_id', barberFilter);
      } else {
        query = query.eq('barbershop_id', bsId);
      }
    } else if (bId) {
      query = query.eq('barber_id', bId);
    }

    const { data, error } = await query;
    if (error) console.log('bookings error:', error.message);
    setBookings((data as Booking[]) ?? []);
  }, []);

  // ── Carga inicial de roles ─────────────────────────────────────────────────
  useEffect(() => {
    (async () => {
      const roles     = await getUserRoles();
      const adminRole = roles.find(r => r.role === 'admin');
      const barberRole = roles.find(r => r.role === 'barber');
      const admin = !!adminRole;
      const bId   = barberRole?.barber_id ?? null;
      const bsId  = adminRole?.barbershop_id ?? barberRole?.barbershop_id ?? null;

      setIsAdmin(admin);
      setBarberId(bId);
      setBarbershopId(bsId);

      // Cargar lista de barberos para filtro (solo admin)
      if (admin && bsId) {
        const { data: barbersData } = await supabase
          .from('barbers')
          .select('id, name')
          .eq('barbershop_id', bsId)
          .order('name');
        setBarbers((barbersData as BarberChip[]) ?? []);
      }

      await fetchBookings(bId, bsId, selectedDay, admin, 'all');
      setLoading(false);
      setInitialized(true);
    })();
  }, []);

  // ── Re-fetch cuando cambia el día seleccionado o el filtro de barbero ──────
  useEffect(() => {
    if (!initialized) return;
    setLoading(true);
    fetchBookings(barberId, barbershopId, selectedDay, isAdmin, filterBarber)
      .then(() => setLoading(false));
  }, [selectedDay, filterBarber, initialized]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await fetchBookings(barberId, barbershopId, selectedDay, isAdmin, filterBarber);
    setRefreshing(false);
  }, [barberId, barbershopId, selectedDay, isAdmin, filterBarber]);

  async function confirmBooking(id: string) {
    await supabase.from('bookings').update({ status: 'confirmed' }).eq('id', id);
    setBookings(prev => prev.map(b => b.id === id ? { ...b, status: 'confirmed' } : b));
  }

  function cancelBooking(id: string, clientName: string | null) {
    Alert.alert(
      'Cancelar cita',
      `¿Seguro que quieres cancelar la cita de ${clientName ?? 'este cliente'}?`,
      [
        { text: 'No', style: 'cancel' },
        {
          text: 'Cancelar cita',
          style: 'destructive',
          onPress: async () => {
            await supabase.from('bookings').update({ status: 'cancelled' }).eq('id', id);
            setBookings(prev => prev.filter(b => b.id !== id));
          },
        },
      ]
    );
  }

  function getClientLabel(b: Booking) {
    return b.client_name || 'Cliente';
  }

  // ── Render item ────────────────────────────────────────────────────────────
  const renderItem = ({ item }: { item: Booking }) => {
    const cfg     = STATUS_CONFIG[item.status as keyof typeof STATUS_CONFIG] ?? STATUS_CONFIG.pending;
    const timeStr = item.booking_time.slice(0, 5);
    return (
      <View className="bg-[#1A1A1A] rounded-3xl p-5 mb-4 border border-[#2A2A2A]">
        {/* Hora + estado */}
        <View className="flex-row items-center justify-between mb-3">
          <View className="flex-row items-center">
            <View className="w-10 h-10 bg-uc-gold/10 rounded-2xl items-center justify-center mr-3 border border-uc-gold/20">
              <Ionicons name="time-outline" size={18} color="#C5A880" />
            </View>
            <Text className="text-white text-xl font-black">{timeStr}</Text>
          </View>
          <View className={`px-3 py-1 rounded-full ${cfg.bg}`}>
            <Text className={`text-xs font-bold ${cfg.color}`}>{cfg.label}</Text>
          </View>
        </View>

        {/* Servicio */}
        {item.services && (
          <View className="flex-row items-center mb-2">
            <Ionicons name="cut-outline" size={14} color="#666666" />
            <Text className="text-[#AAAAAA] text-sm ml-2">{item.services.name}</Text>
            <Text className="text-[#666666] text-sm ml-2">· {item.services.duration_minutes} min</Text>
            <Text className="text-uc-gold text-sm font-bold ml-auto">{item.services.price}€</Text>
          </View>
        )}

        {/* Cliente */}
        <View className="flex-row items-center mb-1">
          <Ionicons name="person-outline" size={14} color="#666666" />
          <Text className="text-[#888888] text-sm ml-2">{getClientLabel(item)}</Text>
        </View>

        {/* Barbero (solo en vista "Todos") */}
        {isAdmin && filterBarber === 'all' && item.barbers?.name && (
          <View className="flex-row items-center">
            <Ionicons name="cut-outline" size={13} color="#555555" />
            <Text className="text-[#666666] text-xs ml-2">{item.barbers.name}</Text>
          </View>
        )}

        {/* Acciones */}
        {(item.status === 'pending' || item.status === 'confirmed') && (
          <View className="flex-row mt-4 gap-2">
            {item.status === 'pending' && (
              <TouchableOpacity
                onPress={() => confirmBooking(item.id)}
                className="flex-1 py-3 bg-uc-gold/10 border border-uc-gold/30 rounded-2xl items-center flex-row justify-center"
              >
                <Ionicons name="checkmark-circle-outline" size={16} color="#C5A880" />
                <Text className="text-uc-gold text-sm font-bold ml-1.5">Confirmar</Text>
              </TouchableOpacity>
            )}
            <TouchableOpacity
              onPress={() => cancelBooking(item.id, item.client_name)}
              className="flex-1 py-3 bg-red-500/5 border border-red-500/20 rounded-2xl items-center flex-row justify-center"
            >
              <Ionicons name="close-circle-outline" size={16} color="#EF4444" />
              <Text className="text-red-400 text-sm font-bold ml-1.5">Cancelar</Text>
            </TouchableOpacity>
          </View>
        )}
      </View>
    );
  };

  const todayIso    = isoDate(today);
  const selectedIso = isoDate(selectedDay);

  return (
    <SafeAreaView className="flex-1 bg-uc-bg">
      <View className={`flex-1 ${Platform.OS === 'android' ? 'pt-2' : ''}`}>

        {/* ── Header ─────────────────────────────────────────────────────── */}
        <View className="flex-row items-center px-6 mt-2 mb-4">
          <TouchableOpacity
            onPress={() => router.back()}
            className="w-12 h-12 bg-[#1A1A1A] rounded-full items-center justify-center border border-[#2A2A2A] mr-4"
          >
            <Ionicons name="arrow-back" size={22} color="#FFFFFF" />
          </TouchableOpacity>
          <View className="flex-1">
            <Text className="text-[#888888] text-xs tracking-widest uppercase">Panel barbero</Text>
            <Text className="text-white text-2xl font-black">Mis Citas</Text>
          </View>
          <TouchableOpacity
            onPress={() => router.push('/barber/new-booking' as any)}
            className="w-12 h-12 bg-uc-gold rounded-full items-center justify-center"
          >
            <Ionicons name="add" size={26} color="#111111" />
          </TouchableOpacity>
        </View>

        {/* ── Semana: mes/año + flechas ──────────────────────────────────── */}
        <View className="flex-row items-center justify-between px-6 mb-3">
          <TouchableOpacity
            onPress={prevWeek}
            className="w-9 h-9 bg-[#1A1A1A] rounded-full items-center justify-center border border-[#2A2A2A]"
          >
            <Ionicons name="chevron-back" size={18} color="#FFFFFF" />
          </TouchableOpacity>
          <TouchableOpacity onPress={() => { setWeekStart(getWeekStart(today)); setSelectedDay(new Date(today)); }}>
            <Text className="text-white font-bold text-base capitalize">{monthLabel}</Text>
          </TouchableOpacity>
          <TouchableOpacity
            onPress={nextWeek}
            className="w-9 h-9 bg-[#1A1A1A] rounded-full items-center justify-center border border-[#2A2A2A]"
          >
            <Ionicons name="chevron-forward" size={18} color="#FFFFFF" />
          </TouchableOpacity>
        </View>

        {/* ── Tira de días (lunes → domingo) ─────────────────────────────── */}
        <View className="flex-row px-4 mb-4">
          {weekDays.map((day, idx) => {
            const iso      = isoDate(day);
            const isToday  = iso === todayIso;
            const isActive = iso === selectedIso;
            return (
              <TouchableOpacity
                key={iso}
                onPress={() => setSelectedDay(new Date(day))}
                className={`flex-1 items-center py-2.5 rounded-2xl mx-1 ${
                  isActive ? 'bg-uc-gold' : 'bg-[#1A1A1A]'
                }`}
                activeOpacity={0.75}
              >
                <Text
                  className={`text-[10px] font-bold mb-1 ${
                    isActive ? 'text-[#111111]' : '#555555'
                  }`}
                  style={{ color: isActive ? '#111' : '#666' }}
                >
                  {DAY_LETTERS[idx]}
                </Text>
                <Text
                  className={`text-sm font-black ${
                    isActive ? 'text-[#111111]' : 'text-white'
                  }`}
                >
                  {day.getDate()}
                </Text>
                {/* Punto "hoy" */}
                {isToday && !isActive && (
                  <View className="w-1.5 h-1.5 rounded-full bg-uc-gold mt-1" />
                )}
                {!isToday && !isActive && <View className="w-1.5 h-1.5 mt-1" />}
              </TouchableOpacity>
            );
          })}
        </View>

        {/* ── Filtro por barbero (solo admin con barberos) ─────────────────── */}
        {isAdmin && barbers.length > 0 && (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={{ paddingHorizontal: 24, paddingBottom: 12 }}
          >
            <TouchableOpacity
              onPress={() => setFilterBarber('all')}
              className={`px-4 py-2 rounded-full mr-2 border ${
                filterBarber === 'all'
                  ? 'bg-uc-gold border-uc-gold'
                  : 'bg-[#1A1A1A] border-[#2A2A2A]'
              }`}
            >
              <Text className={`text-sm font-bold ${filterBarber === 'all' ? 'text-[#111111]' : 'text-[#888888]'}`}>
                Todos
              </Text>
            </TouchableOpacity>

            {barbers.map(b => (
              <TouchableOpacity
                key={b.id}
                onPress={() => setFilterBarber(b.id)}
                className={`px-4 py-2 rounded-full mr-2 border ${
                  filterBarber === b.id
                    ? 'bg-uc-gold border-uc-gold'
                    : 'bg-[#1A1A1A] border-[#2A2A2A]'
                }`}
              >
                <Text className={`text-sm font-bold ${filterBarber === b.id ? 'text-[#111111]' : 'text-[#888888]'}`}>
                  {b.name}
                </Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
        )}

        {/* ── Lista de citas ──────────────────────────────────────────────── */}
        {loading ? (
          <View className="flex-1 items-center justify-center">
            <ActivityIndicator size="large" color="#C5A880" />
          </View>
        ) : (
          <FlatList
            data={bookings}
            keyExtractor={item => item.id}
            renderItem={renderItem}
            contentContainerStyle={{ paddingHorizontal: 24, paddingBottom: 40 }}
            showsVerticalScrollIndicator={false}
            refreshControl={
              <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#C5A880" />
            }
            ListEmptyComponent={
              <View className="items-center mt-16">
                <Ionicons name="calendar-outline" size={48} color="#333333" />
                <Text className="text-white text-lg font-bold mt-4 mb-2">Sin citas este día</Text>
                <Text className="text-[#666666] text-sm text-center">
                  Pulsa + para apuntar una reserva por teléfono.
                </Text>
              </View>
            }
          />
        )}
      </View>
    </SafeAreaView>
  );
}
