import { useEffect, useState } from 'react';
import {
  View, Text, TextInput, TouchableOpacity, ScrollView,
  ActivityIndicator, Alert, Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { supabase } from '@/lib/supabase';
import { getUserRoles } from '@/lib/roles';

type Service = { id: string; name: string; price: number; duration_minutes: number };

const HOURS = Array.from({ length: 24 * 2 }, (_, i) => {
  const h = Math.floor(i / 2).toString().padStart(2, '0');
  const m = i % 2 === 0 ? '00' : '30';
  return `${h}:${m}`;
}).filter(h => h >= '08:00' && h <= '21:00');

function todayISO() { return new Date().toISOString().split('T')[0]; }

export default function NewBookingScreen() {
  const router = useRouter();

  const [barbershopId, setBarbershopId] = useState<string | null>(null);
  const [barberId, setBarberId]         = useState<string | null>(null);
  const [services, setServices]         = useState<Service[]>([]);
  const [selectedService, setSelectedService] = useState<Service | null>(null);
  const [clientName, setClientName]     = useState('');
  const [date, setDate]                 = useState(todayISO());
  const [time, setTime]                 = useState('10:00');
  const [saving, setSaving]             = useState(false);
  const [loading, setLoading]           = useState(true);

  useEffect(() => {
    (async () => {
      const roles = await getUserRoles();
      const adminRole  = roles.find(r => r.role === 'admin');
      const barberRole = roles.find(r => r.role === 'barber');
      const bsId = adminRole?.barbershop_id ?? barberRole?.barbershop_id ?? null;
      const bId  = barberRole?.barber_id ?? null;
      setBarbershopId(bsId);
      setBarberId(bId);

      if (bsId) {
        const { data } = await supabase.from('services').select('id, name, price, duration_minutes').eq('barbershop_id', bsId).eq('is_active', true).order('name');
        setServices((data as Service[]) ?? []);
      }
      setLoading(false);
    })();
  }, []);

  async function handleSave() {
    if (!clientName.trim()) { Alert.alert('Aviso', 'Introduce el nombre del cliente.'); return; }
    if (!selectedService)   { Alert.alert('Aviso', 'Selecciona un servicio.'); return; }
    if (!date || !time)     { Alert.alert('Aviso', 'Indica fecha y hora.'); return; }
    if (!barbershopId)      return;

    setSaving(true);

    const { error } = await supabase.from('bookings').insert({
      barbershop_id: barbershopId,
      barber_id:     barberId,
      service_id:    selectedService.id,
      client_name:   clientName.trim(),
      booking_date:  date,
      booking_time:  time + ':00',
      status:        'confirmed',
    });

    setSaving(false);

    if (error) {
      Alert.alert('Error', 'No se pudo guardar la cita. Inténtalo de nuevo.');
      return;
    }

    Alert.alert('✅ Cita apuntada', `${clientName} el ${date} a las ${time}`, [
      { text: 'OK', onPress: () => router.back() },
    ]);
  }

  if (loading) {
    return <View className="flex-1 bg-uc-bg items-center justify-center"><ActivityIndicator size="large" color="#C5A880" /></View>;
  }

  // Build date range: today + next 30 days
  const dates = Array.from({ length: 31 }, (_, i) => {
    const d = new Date();
    d.setDate(d.getDate() + i);
    return d.toISOString().split('T')[0];
  });

  return (
    <SafeAreaView className="flex-1 bg-uc-bg">
      <ScrollView contentContainerStyle={{ paddingBottom: 60 }}>
        <View className={`px-6 ${Platform.OS === 'android' ? 'pt-6' : 'pt-2'}`}>

          {/* Header */}
          <View className="flex-row items-center mb-8 mt-2">
            <TouchableOpacity onPress={() => router.back()} className="w-12 h-12 bg-[#1A1A1A] rounded-full items-center justify-center border border-[#2A2A2A] mr-4">
              <Ionicons name="arrow-back" size={22} color="#FFFFFF" />
            </TouchableOpacity>
            <Text className="text-white text-2xl font-black">Nueva Cita</Text>
          </View>

          {/* Nombre del cliente */}
          <Text className="text-[#666666] text-xs font-medium tracking-widest uppercase mb-3">Cliente</Text>
          <TextInput
            value={clientName}
            onChangeText={setClientName}
            placeholder="Nombre del cliente"
            placeholderTextColor="#444444"
            className="bg-[#1A1A1A] text-white px-5 py-4 rounded-2xl border border-[#2A2A2A] mb-6"
          />

          {/* Servicio */}
          <Text className="text-[#666666] text-xs font-medium tracking-widest uppercase mb-3">Servicio</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} className="mb-6" contentContainerStyle={{ paddingRight: 8 }}>
            {services.map(s => (
              <TouchableOpacity
                key={s.id}
                onPress={() => setSelectedService(s)}
                className={`mr-3 px-4 py-3 rounded-2xl border ${selectedService?.id === s.id ? 'bg-uc-gold/10 border-uc-gold' : 'bg-[#1A1A1A] border-[#2A2A2A]'}`}
              >
                <Text className={`font-bold text-sm ${selectedService?.id === s.id ? 'text-uc-gold' : 'text-white'}`}>{s.name}</Text>
                <Text className={`text-xs mt-0.5 ${selectedService?.id === s.id ? 'text-uc-gold/70' : 'text-[#666666]'}`}>{s.duration_minutes} min · {s.price}€</Text>
              </TouchableOpacity>
            ))}
          </ScrollView>

          {/* Fecha */}
          <Text className="text-[#666666] text-xs font-medium tracking-widest uppercase mb-3">Fecha</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} className="mb-6" contentContainerStyle={{ paddingRight: 8 }}>
            {dates.map(d => {
              const label = new Date(d + 'T12:00:00').toLocaleDateString('es-ES', { weekday: 'short', day: 'numeric', month: 'short' });
              return (
                <TouchableOpacity
                  key={d}
                  onPress={() => setDate(d)}
                  className={`mr-3 px-4 py-3 rounded-2xl border items-center ${date === d ? 'bg-uc-gold/10 border-uc-gold' : 'bg-[#1A1A1A] border-[#2A2A2A]'}`}
                >
                  <Text className={`font-bold text-sm capitalize ${date === d ? 'text-uc-gold' : 'text-white'}`}>{label}</Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>

          {/* Hora */}
          <Text className="text-[#666666] text-xs font-medium tracking-widest uppercase mb-3">Hora</Text>
          <View className="flex-row flex-wrap mb-8">
            {HOURS.map(h => (
              <TouchableOpacity
                key={h}
                onPress={() => setTime(h)}
                className={`m-1.5 px-4 py-2.5 rounded-2xl border ${time === h ? 'bg-uc-gold/10 border-uc-gold' : 'bg-[#1A1A1A] border-[#2A2A2A]'}`}
              >
                <Text className={`text-sm font-bold ${time === h ? 'text-uc-gold' : 'text-[#888888]'}`}>{h}</Text>
              </TouchableOpacity>
            ))}
          </View>

          {/* Guardar */}
          <TouchableOpacity
            onPress={handleSave}
            disabled={saving}
            activeOpacity={0.85}
            className={`w-full py-5 rounded-[20px] items-center flex-row justify-center ${saving ? 'bg-uc-gold/60' : 'bg-uc-gold'}`}
          >
            {saving
              ? <ActivityIndicator size="small" color="#111111" />
              : <>
                  <Ionicons name="calendar" size={20} color="#111111" />
                  <Text className="text-[#111111] font-black text-base ml-2">Confirmar Cita</Text>
                </>
            }
          </TouchableOpacity>

        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
