import { useEffect, useState, useCallback } from 'react';
import {
  View, Text, TouchableOpacity, FlatList, ActivityIndicator,
  Alert, RefreshControl, Image, Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useRouter, useFocusEffect } from 'expo-router';
import { supabase } from '@/lib/supabase';
import { getUserRoles } from '@/lib/roles';

type Barber = {
  id: string;
  name: string;
  photo_url: string | null;
  bio: string | null;
  is_active: boolean;
};

export default function AdminBarbersScreen() {
  const router = useRouter();
  const [barbers, setBarbers]         = useState<Barber[]>([]);
  const [barbershopId, setBarbershopId] = useState<string | null>(null);
  const [loading, setLoading]         = useState(true);
  const [refreshing, setRefreshing]   = useState(false);

  const fetchBarbers = useCallback(async (bsId: string) => {
    const { data } = await supabase
      .from('barbers')
      .select('id, name, photo_url, bio, is_active')
      .eq('barbershop_id', bsId)
      .order('name');
    setBarbers((data as Barber[]) ?? []);
  }, []);

  useEffect(() => {
    (async () => {
      const roles = await getUserRoles();
      const adminRole = roles.find(r => r.role === 'admin');
      if (!adminRole) return;
      setBarbershopId(adminRole.barbershop_id);
      await fetchBarbers(adminRole.barbershop_id);
      setLoading(false);
    })();
  }, []);

  // Refresca al volver del editor de barbero
  useFocusEffect(
    useCallback(() => {
      if (barbershopId) fetchBarbers(barbershopId);
    }, [barbershopId, fetchBarbers])
  );

  const onRefresh = useCallback(async () => {
    if (!barbershopId) return;
    setRefreshing(true);
    await fetchBarbers(barbershopId);
    setRefreshing(false);
  }, [barbershopId]);

  async function toggleActive(barber: Barber) {
    const action = barber.is_active ? 'desactivar' : 'activar';
    Alert.alert(
      `¿${action.charAt(0).toUpperCase() + action.slice(1)} a ${barber.name}?`,
      barber.is_active ? 'No aparecerá en las reservas.' : 'Volverá a estar disponible.',
      [
        { text: 'Cancelar', style: 'cancel' },
        {
          text: action.charAt(0).toUpperCase() + action.slice(1),
          onPress: async () => {
            await supabase.from('barbers').update({ is_active: !barber.is_active }).eq('id', barber.id);
            setBarbers(prev => prev.map(b => b.id === barber.id ? { ...b, is_active: !b.is_active } : b));
          },
        },
      ]
    );
  }

  function getInitials(name: string) {
    return name.split(' ').map(n => n[0]).join('').slice(0, 2).toUpperCase();
  }

  const renderBarber = ({ item }: { item: Barber }) => (
    <View className={`bg-[#1A1A1A] rounded-3xl p-5 mb-4 border border-[#2A2A2A] ${!item.is_active ? 'opacity-50' : ''}`}>
      <View className="flex-row items-center">
        {/* Avatar */}
        {item.photo_url ? (
          <Image source={{ uri: item.photo_url }} className="w-14 h-14 rounded-full mr-4 border-2 border-[#2A2A2A]" />
        ) : (
          <View className="w-14 h-14 rounded-full bg-[#222222] border-2 border-[#2A2A2A] items-center justify-center mr-4">
            <Text className="text-uc-gold text-lg font-black">{getInitials(item.name)}</Text>
          </View>
        )}

        <View className="flex-1">
          <View className="flex-row items-center">
            <Text className="text-white text-base font-bold mr-2">{item.name}</Text>
            <View className={`px-2 py-0.5 rounded-full ${item.is_active ? 'bg-green-500/10' : 'bg-[#2A2A2A]'}`}>
              <Text className={`text-[10px] font-bold ${item.is_active ? 'text-green-400' : 'text-[#555555]'}`}>
                {item.is_active ? 'Activo' : 'Inactivo'}
              </Text>
            </View>
          </View>
          {item.bio && <Text className="text-[#666666] text-xs mt-1" numberOfLines={1}>{item.bio}</Text>}
        </View>
      </View>

      {/* Acciones */}
      <View className="flex-row mt-4 border-t border-[#252525] pt-4">
        <TouchableOpacity
          onPress={() => router.push(`/admin/barber/${item.id}` as any)}
          className="flex-1 flex-row items-center justify-center py-2 mr-2 bg-[#222222] rounded-2xl"
        >
          <Ionicons name="create-outline" size={16} color="#C5A880" />
          <Text className="text-uc-gold text-sm font-semibold ml-1.5">Editar</Text>
        </TouchableOpacity>
        <TouchableOpacity
          onPress={() => toggleActive(item)}
          className="flex-1 flex-row items-center justify-center py-2 bg-[#222222] rounded-2xl"
        >
          <Ionicons name={item.is_active ? 'eye-off-outline' : 'eye-outline'} size={16} color="#666666" />
          <Text className="text-[#666666] text-sm font-semibold ml-1.5">{item.is_active ? 'Desactivar' : 'Activar'}</Text>
        </TouchableOpacity>
      </View>
    </View>
  );

  return (
    <SafeAreaView className="flex-1 bg-uc-bg">
      <View className={`flex-1 ${Platform.OS === 'android' ? 'pt-4' : ''}`}>

        {/* Header */}
        <View className="flex-row items-center px-6 mt-2 mb-6">
          <TouchableOpacity onPress={() => router.back()} className="w-12 h-12 bg-[#1A1A1A] rounded-full items-center justify-center border border-[#2A2A2A] mr-4">
            <Ionicons name="arrow-back" size={22} color="#FFFFFF" />
          </TouchableOpacity>
          <View className="flex-1">
            <Text className="text-[#888888] text-xs tracking-widest uppercase">Admin</Text>
            <Text className="text-white text-2xl font-black">Barberos</Text>
          </View>
          {/* Botón añadir */}
          <TouchableOpacity
            onPress={() => router.push('/admin/barber/new' as any)}
            className="w-12 h-12 bg-uc-gold rounded-full items-center justify-center"
          >
            <Ionicons name="add" size={26} color="#111111" />
          </TouchableOpacity>
        </View>

        {loading ? (
          <View className="flex-1 items-center justify-center"><ActivityIndicator size="large" color="#C5A880" /></View>
        ) : (
          <FlatList
            data={barbers}
            keyExtractor={item => item.id}
            renderItem={renderBarber}
            contentContainerStyle={{ paddingHorizontal: 24, paddingBottom: 40 }}
            showsVerticalScrollIndicator={false}
            refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#C5A880" />}
            ListEmptyComponent={
              <View className="items-center mt-16">
                <Ionicons name="people-outline" size={48} color="#333333" />
                <Text className="text-white text-lg font-bold mt-4 mb-2">Sin barberos</Text>
                <Text className="text-[#666666] text-sm text-center">Pulsa + para añadir tu primer barbero.</Text>
              </View>
            }
          />
        )}
      </View>
    </SafeAreaView>
  );
}
