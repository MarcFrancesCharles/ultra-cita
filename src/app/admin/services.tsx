import { useEffect, useState, useCallback } from 'react';
import {
  View, Text, TouchableOpacity, FlatList, ActivityIndicator,
  Alert, RefreshControl, Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useRouter, useFocusEffect } from 'expo-router';
import { supabase } from '@/lib/supabase';
import { getUserRoles } from '@/lib/roles';

type Service = {
  id: string;
  name: string;
  description: string | null;
  price: number;
  duration_minutes: number;
  is_active: boolean;
};

export default function AdminServicesScreen() {
  const router = useRouter();
  const [services, setServices]         = useState<Service[]>([]);
  const [barbershopId, setBarbershopId] = useState<string | null>(null);
  const [loading, setLoading]           = useState(true);
  const [refreshing, setRefreshing]     = useState(false);

  const fetchServices = useCallback(async (bsId: string) => {
    const { data } = await supabase
      .from('services')
      .select('id, name, description, price, duration_minutes, is_active')
      .eq('barbershop_id', bsId)
      .order('name');
    setServices((data as Service[]) ?? []);
  }, []);

  useEffect(() => {
    (async () => {
      const roles = await getUserRoles();
      const adminRole = roles.find(r => r.role === 'admin');
      if (!adminRole) return;
      setBarbershopId(adminRole.barbershop_id);
      await fetchServices(adminRole.barbershop_id);
      setLoading(false);
    })();
  }, []);

  // Refresca cuando el usuario vuelve de crear/editar un servicio
  useFocusEffect(
    useCallback(() => {
      if (barbershopId) fetchServices(barbershopId);
    }, [barbershopId, fetchServices])
  );

  const onRefresh = useCallback(async () => {
    if (!barbershopId) return;
    setRefreshing(true);
    await fetchServices(barbershopId);
    setRefreshing(false);
  }, [barbershopId]);

  async function toggleActive(service: Service) {
    const action = service.is_active ? 'desactivar' : 'activar';
    Alert.alert(
      `¿${action.charAt(0).toUpperCase() + action.slice(1)} "${service.name}"?`,
      service.is_active ? 'No aparecerá en las reservas.' : 'Volverá a estar disponible.',
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: action.charAt(0).toUpperCase() + action.slice(1),
          onPress: async () => {
            await supabase.from('services').update({ is_active: !service.is_active }).eq('id', service.id);
            setServices(prev => prev.map(s => s.id === service.id ? { ...s, is_active: !s.is_active } : s));
          },
        },
      ]
    );
  }

  async function deleteService(service: Service) {
    Alert.alert(
      `¿Eliminar "${service.name}"?`,
      'Esta acción no se puede deshacer.',
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: 'Eliminar',
          style: 'destructive',
          onPress: async () => {
            const { error } = await supabase.from('services').delete().eq('id', service.id);
            if (error) {
              Alert.alert('Error', 'No se pudo eliminar. Puede que tenga reservas asociadas.');
              return;
            }
            setServices(prev => prev.filter(s => s.id !== service.id));
          },
        },
      ]
    );
  }

  const renderService = ({ item }: { item: Service }) => (
    <View className={`bg-[#1A1A1A] rounded-3xl p-5 mb-4 border border-[#2A2A2A] ${!item.is_active ? 'opacity-50' : ''}`}>
      <View className="flex-row items-start justify-between mb-3">
        <View className="flex-1 mr-3">
          <View className="flex-row items-center mb-1">
            <Text className="text-white text-base font-bold mr-2">{item.name}</Text>
            <View className={`px-2 py-0.5 rounded-full ${item.is_active ? 'bg-green-500/10' : 'bg-[#2A2A2A]'}`}>
              <Text className={`text-[10px] font-bold ${item.is_active ? 'text-green-400' : 'text-[#555555]'}`}>
                {item.is_active ? 'Activo' : 'Inactivo'}
              </Text>
            </View>
          </View>
          {item.description && (
            <Text className="text-[#666666] text-xs" numberOfLines={1}>{item.description}</Text>
          )}
        </View>
        <View className="items-end">
          <Text className="text-uc-gold text-lg font-black">{item.price}€</Text>
          <Text className="text-[#666666] text-xs">{item.duration_minutes} min</Text>
        </View>
      </View>

      <View className="flex-row border-t border-[#252525] pt-4">
        <TouchableOpacity
          onPress={() => router.push(`/admin/service/${item.id}` as any)}
          className="flex-1 flex-row items-center justify-center py-2 mr-2 bg-[#222222] rounded-2xl"
        >
          <Ionicons name="create-outline" size={16} color="#C5A880" />
          <Text className="text-uc-gold text-sm font-semibold ml-1.5">Editar</Text>
        </TouchableOpacity>
        <TouchableOpacity
          onPress={() => toggleActive(item)}
          className="flex-1 flex-row items-center justify-center py-2 mr-2 bg-[#222222] rounded-2xl"
        >
          <Ionicons name={item.is_active ? 'eye-off-outline' : 'eye-outline'} size={16} color="#666666" />
          <Text className="text-[#666666] text-sm font-semibold ml-1.5">{item.is_active ? 'Ocultar' : 'Activar'}</Text>
        </TouchableOpacity>
        <TouchableOpacity
          onPress={() => deleteService(item)}
          className="w-10 items-center justify-center py-2 bg-red-500/10 rounded-2xl"
        >
          <Ionicons name="trash-outline" size={16} color="#EF4444" />
        </TouchableOpacity>
      </View>
    </View>
  );

  return (
    <SafeAreaView className="flex-1 bg-uc-bg">
      <View className={`flex-1 ${Platform.OS === 'android' ? 'pt-4' : ''}`}>

        <View className="flex-row items-center px-6 mt-2 mb-6">
          <TouchableOpacity onPress={() => router.back()} className="w-12 h-12 bg-[#1A1A1A] rounded-full items-center justify-center border border-[#2A2A2A] mr-4">
            <Ionicons name="arrow-back" size={22} color="#FFFFFF" />
          </TouchableOpacity>
          <View className="flex-1">
            <Text className="text-[#888888] text-xs tracking-widest uppercase">Admin</Text>
            <Text className="text-white text-2xl font-black">Servicios</Text>
          </View>
          <TouchableOpacity
            onPress={() => router.push('/admin/service/new' as any)}
            className="w-12 h-12 bg-uc-gold rounded-full items-center justify-center"
          >
            <Ionicons name="add" size={26} color="#111111" />
          </TouchableOpacity>
        </View>

        {loading ? (
          <View className="flex-1 items-center justify-center"><ActivityIndicator size="large" color="#C5A880" /></View>
        ) : (
          <FlatList
            data={services}
            keyExtractor={item => item.id}
            renderItem={renderService}
            contentContainerStyle={{ paddingHorizontal: 24, paddingBottom: 40 }}
            showsVerticalScrollIndicator={false}
            refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#C5A880" />}
            ListEmptyComponent={
              <View className="items-center mt-16">
                <Ionicons name="pricetag-outline" size={48} color="#333333" />
                <Text className="text-white text-lg font-bold mt-4 mb-2">Sin servicios</Text>
                <Text className="text-[#666666] text-sm text-center">Pulsa + para añadir tu primer servicio.</Text>
              </View>
            }
          />
        )}
      </View>
    </SafeAreaView>
  );
}
