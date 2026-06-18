import { useEffect, useState } from 'react';
import { View, Text, TouchableOpacity, ScrollView, ActivityIndicator, Platform } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { supabase } from '@/lib/supabase';
import { getUserRoles } from '@/lib/roles';

type Stats = {
  totalBarbers: number;
  todayBookings: number;
  totalBookings: number;
};

export default function AdminDashboard() {
  const router = useRouter();
  const [stats, setStats] = useState<Stats>({ totalBarbers: 0, todayBookings: 0, totalBookings: 0 });
  const [barbershopId, setBarbershopId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      const roles = await getUserRoles();
      const adminRole = roles.find(r => r.role === 'admin');
      if (!adminRole) return;
      const bsId = adminRole.barbershop_id;
      setBarbershopId(bsId);

      const today = new Date().toISOString().split('T')[0];

      const [barbersRes, todayRes, totalRes] = await Promise.all([
        supabase.from('barbers').select('id', { count: 'exact', head: true }).eq('barbershop_id', bsId).eq('is_active', true),
        supabase.from('bookings').select('id', { count: 'exact', head: true }).eq('barbershop_id', bsId).eq('booking_date', today).eq('status', 'confirmed'),
        supabase.from('bookings').select('id', { count: 'exact', head: true }).eq('barbershop_id', bsId).eq('status', 'confirmed'),
      ]);

      setStats({
        totalBarbers:  barbersRes.count ?? 0,
        todayBookings: todayRes.count ?? 0,
        totalBookings: totalRes.count ?? 0,
      });
      setLoading(false);
    })();
  }, []);

  const actions = [
    { label: 'Gestionar Barberos', icon: 'people'          as const, route: '/admin/barbers',   desc: 'Añade, edita y configura horarios' },
    { label: 'Servicios y Precios', icon: 'pricetag'       as const, route: '/admin/services',  desc: 'Crea y gestiona el catálogo' },
    { label: 'Citas de Hoy',       icon: 'calendar'        as const, route: '/barber/dashboard', desc: 'Ver todas las reservas del día' },
    { label: 'Ajustes de Barbería', icon: 'storefront'     as const, route: '/admin/settings',  desc: 'Edita perfil, foto y dirección' },
  ];

  return (
    <SafeAreaView className="flex-1 bg-uc-bg">
      <ScrollView className="flex-1" contentContainerStyle={{ paddingBottom: 40 }}>
        <View className={`px-6 ${Platform.OS === 'android' ? 'pt-6' : 'pt-2'}`}>

          {/* Header */}
          <View className="flex-row items-center mb-8 mt-2">
            <TouchableOpacity onPress={() => router.push('/hub')} className="w-12 h-12 bg-[#1A1A1A] rounded-full items-center justify-center border border-[#2A2A2A] mr-4">
              <Ionicons name="arrow-back" size={22} color="#FFFFFF" />
            </TouchableOpacity>
            <View>
              <Text className="text-[#888888] text-xs tracking-widest uppercase">Panel de control</Text>
              <Text className="text-white text-2xl font-black tracking-tight">Admin</Text>
            </View>
            <View className="ml-auto bg-uc-gold/10 px-3 py-1.5 rounded-full border border-uc-gold/30">
              <Text className="text-uc-gold text-xs font-bold">ADMIN</Text>
            </View>
          </View>

          {/* Stats */}
          {loading ? (
            <View className="py-8 items-center"><ActivityIndicator color="#C5A880" /></View>
          ) : (
            <View className="flex-row mb-8">
              {[
                { label: 'Barberos',       value: stats.totalBarbers,  icon: 'people-outline' as const },
                { label: 'Hoy',            value: stats.todayBookings, icon: 'today-outline' as const },
                { label: 'Total citas',    value: stats.totalBookings, icon: 'calendar-outline' as const },
              ].map(s => (
                <View key={s.label} className="flex-1 bg-[#1A1A1A] rounded-2xl p-4 items-center mx-1 border border-[#2A2A2A]">
                  <Ionicons name={s.icon} size={20} color="#C5A880" />
                  <Text className="text-white text-2xl font-black mt-1">{s.value}</Text>
                  <Text className="text-[#666666] text-xs mt-0.5">{s.label}</Text>
                </View>
              ))}
            </View>
          )}

          {/* Acciones rápidas */}
          <Text className="text-[#666666] text-xs font-medium tracking-widest uppercase mb-4">Acciones</Text>
          {actions.map(a => (
            <TouchableOpacity
              key={a.label}
              onPress={() => router.push(a.route as any)}
              activeOpacity={0.85}
              className="bg-[#1A1A1A] rounded-3xl p-5 mb-4 border border-[#2A2A2A] flex-row items-center"
            >
              <View className="w-12 h-12 bg-uc-gold/10 rounded-2xl items-center justify-center mr-4 border border-uc-gold/20">
                <Ionicons name={a.icon} size={22} color="#C5A880" />
              </View>
              <View className="flex-1">
                <Text className="text-white font-bold text-base">{a.label}</Text>
                <Text className="text-[#666666] text-sm mt-0.5">{a.desc}</Text>
              </View>
              <Ionicons name="chevron-forward" size={18} color="#444444" />
            </TouchableOpacity>
          ))}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
