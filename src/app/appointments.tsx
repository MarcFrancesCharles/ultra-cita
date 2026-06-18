import { useEffect, useState, useCallback } from 'react';
import {
  View,
  Text,
  FlatList,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
  RefreshControl,
  Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { supabase } from '@/lib/supabase';
import AppointmentCard, { type Appointment } from '@/components/AppointmentCard';

type Tab = 'upcoming' | 'history';

// ── Helpers de fecha ──────────────────────────────────────────────────────────
function todayISO() {
  return new Date().toISOString().split('T')[0];
}

export default function AppointmentsScreen() {
  const router = useRouter();
  const [tab, setTab] = useState<Tab>('upcoming');
  const [upcoming, setUpcoming] = useState<Appointment[]>([]);
  const [history, setHistory] = useState<Appointment[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [cancelling, setCancelling] = useState<string | null>(null);

  // ── Fetch ─────────────────────────────────────────────────────────────────
  const fetchAppointments = useCallback(async () => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;

    const today = todayISO();

    const { data, error } = await supabase
      .from('bookings')
      .select(`
        id,
        booking_date,
        booking_time,
        status,
        barbershops ( name, address ),
        services ( name, price )
      `)
      .eq('user_id', user.id)
      .order('booking_date', { ascending: true })
      .order('booking_time', { ascending: true });

    if (error || !data) return;

    const all = data as unknown as Appointment[];

    // Próximas: confirmadas/pendientes con fecha >= hoy
    setUpcoming(
      all.filter(
        (a) => a.booking_date >= today && a.status !== 'cancelled'
      )
    );

    // Historial: pasadas O canceladas
    setHistory(
      all
        .filter((a) => a.booking_date < today || a.status === 'cancelled')
        .sort((a, b) => {
          // más recientes primero
          const da = `${a.booking_date}T${a.booking_time}`;
          const db = `${b.booking_date}T${b.booking_time}`;
          return da < db ? 1 : -1;
        })
    );
  }, []);

  useEffect(() => {
    (async () => {
      setLoading(true);
      await fetchAppointments();
      setLoading(false);
    })();
  }, [fetchAppointments]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await fetchAppointments();
    setRefreshing(false);
  }, [fetchAppointments]);

  // ── Cancel flow ───────────────────────────────────────────────────────────
  function confirmCancel(id: string) {
    Alert.alert(
      'Cancelar cita',
      '¿Estás seguro? Esta acción no se puede deshacer.',
      [
        { text: 'No, mantener', style: 'cancel' },
        {
          text: 'Sí, cancelar',
          style: 'destructive',
          onPress: () => executeCancel(id),
        },
      ]
    );
  }

  async function executeCancel(id: string) {
    setCancelling(id);

    const { error } = await supabase
      .from('bookings')
      .update({ status: 'cancelled' })
      .eq('id', id);

    if (error) {
      Alert.alert('Error', 'No se pudo cancelar la cita. Intenta de nuevo.');
      setCancelling(null);
      return;
    }

    // Actualizar estado local sin re-fetch completo
    setUpcoming((prev) => {
      const moved = prev.find((a) => a.id === id);
      if (moved) {
        setHistory((h) => [{ ...moved, status: 'cancelled' }, ...h]);
      }
      return prev.filter((a) => a.id !== id);
    });

    setCancelling(null);
  }

  // ── Render item ───────────────────────────────────────────────────────────
  const renderItem = ({ item }: { item: Appointment }) => (
    <View className={cancelling === item.id ? 'opacity-40' : 'opacity-100'}>
      <AppointmentCard
        appointment={item}
        onCancel={tab === 'upcoming' ? confirmCancel : undefined}
      />
    </View>
  );

  // ── Empty states ──────────────────────────────────────────────────────────
  const EmptyUpcoming = () => (
    <View className="items-center mt-16 px-8">
      <View className="w-20 h-20 bg-[#1A1A1A] rounded-full items-center justify-center mb-5 border border-[#2A2A2A]">
        <Ionicons name="calendar-outline" size={36} color="#444444" />
      </View>
      <Text className="text-white text-xl font-black text-center mb-2">
        Sin citas próximas
      </Text>
      <Text className="text-[#666666] text-sm text-center leading-6 mb-8">
        Explora las barberías y reserva tu primer turno.
      </Text>
      <TouchableOpacity
        onPress={() => router.push('/hub')}
        className="bg-uc-gold px-8 py-4 rounded-2xl flex-row items-center"
        activeOpacity={0.85}
      >
        <Ionicons name="storefront-outline" size={18} color="#111111" />
        <Text className="text-[#111111] font-black ml-2">Explorar barberías</Text>
      </TouchableOpacity>
    </View>
  );

  const EmptyHistory = () => (
    <View className="items-center mt-16 px-8">
      <View className="w-20 h-20 bg-[#1A1A1A] rounded-full items-center justify-center mb-5 border border-[#2A2A2A]">
        <Ionicons name="time-outline" size={36} color="#444444" />
      </View>
      <Text className="text-[#666666] text-sm text-center">
        Aquí aparecerán tus citas pasadas y canceladas.
      </Text>
    </View>
  );

  const currentData = tab === 'upcoming' ? upcoming : history;

  // ── Render ────────────────────────────────────────────────────────────────
  return (
    <SafeAreaView className="flex-1 bg-uc-bg">
      <View className={`flex-1 ${Platform.OS === 'android' ? 'pt-4' : ''}`}>

        {/* Header */}
        <View className="flex-row items-center px-6 mt-2 mb-6">
          <TouchableOpacity
            onPress={() => router.back()}
            className="w-12 h-12 bg-[#1A1A1A] rounded-full items-center justify-center border border-[#2A2A2A] mr-4"
          >
            <Ionicons name="arrow-back" size={22} color="#FFFFFF" />
          </TouchableOpacity>
          <View className="flex-1">
            <Text className="text-[#888888] text-xs font-medium tracking-widest uppercase mb-0.5">
              Mi perfil
            </Text>
            <Text className="text-white text-2xl font-black tracking-tight">
              Mis Citas
            </Text>
          </View>
          {/* Badge contador de próximas */}
          {upcoming.length > 0 && (
            <View className="bg-uc-gold w-8 h-8 rounded-full items-center justify-center">
              <Text className="text-[#111111] text-xs font-black">
                {upcoming.length > 9 ? '9+' : upcoming.length}
              </Text>
            </View>
          )}
        </View>

        {/* Tabs */}
        <View className="flex-row mx-6 mb-6 bg-[#1A1A1A] rounded-2xl p-1 border border-[#2A2A2A]">
          {(['upcoming', 'history'] as Tab[]).map((t) => {
            const isActive = tab === t;
            const label = t === 'upcoming' ? 'Próximas' : 'Historial';
            const count = t === 'upcoming' ? upcoming.length : history.length;
            return (
              <TouchableOpacity
                key={t}
                onPress={() => setTab(t)}
                activeOpacity={0.8}
                className={`flex-1 py-3 rounded-xl flex-row items-center justify-center ${
                  isActive ? 'bg-uc-gold' : ''
                }`}
              >
                <Text
                  className={`font-bold text-sm ${
                    isActive ? 'text-[#111111]' : 'text-[#666666]'
                  }`}
                >
                  {label}
                </Text>
                {!loading && count > 0 && (
                  <View
                    className={`ml-2 w-5 h-5 rounded-full items-center justify-center ${
                      isActive ? 'bg-[#111111]/20' : 'bg-[#2A2A2A]'
                    }`}
                  >
                    <Text
                      className={`text-[10px] font-black ${
                        isActive ? 'text-[#111111]' : 'text-[#555555]'
                      }`}
                    >
                      {count > 9 ? '9+' : count}
                    </Text>
                  </View>
                )}
              </TouchableOpacity>
            );
          })}
        </View>

        {/* Content */}
        {loading ? (
          <View className="flex-1 items-center justify-center">
            <ActivityIndicator size="large" color="#C5A880" />
          </View>
        ) : (
          <FlatList
            data={currentData}
            keyExtractor={(item) => item.id}
            renderItem={renderItem}
            showsVerticalScrollIndicator={false}
            contentContainerStyle={{ paddingHorizontal: 24, paddingBottom: 40 }}
            ListEmptyComponent={
              tab === 'upcoming' ? <EmptyUpcoming /> : <EmptyHistory />
            }
            refreshControl={
              <RefreshControl
                refreshing={refreshing}
                onRefresh={onRefresh}
                tintColor="#C5A880"
                colors={['#C5A880']}
              />
            }
          />
        )}
      </View>
    </SafeAreaView>
  );
}
