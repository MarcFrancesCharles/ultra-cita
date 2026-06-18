import { useEffect, useState, useCallback } from 'react';
import {
  View, Text, TouchableOpacity, FlatList, Image,
  ActivityIndicator, TextInput, Platform, Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { supabase } from '../lib/supabase';
import { useRouter, useFocusEffect } from 'expo-router';
import { getUserRoles } from '@/lib/roles';

type Barbershop = {
  id: string;
  name: string;
  address: string;
  description: string | null;
  photo_url: string | null;
  latitude: number | null;
  longitude: number | null;
  has_promotion: boolean | null;
  promotion_text: string | null;
  bookingCount?: number;
  distance?: number;
};

const CATEGORIES = ['Todos', 'Cerca de ti', 'Populares'] as const;
type Category = typeof CATEGORIES[number];

function haversineKm(lat1: number, lon1: number, lat2: number, lon2: number) {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export default function HubScreen() {
  const router = useRouter();

  const [allBarbershops, setAllBarbershops] = useState<Barbershop[]>([]);
  const [displayed, setDisplayed]           = useState<Barbershop[]>([]);
  const [loading, setLoading]               = useState(true);
  const [categoryLoading, setCategoryLoading] = useState(false);
  const [activeCategory, setActiveCategory] = useState<Category>('Todos');
  const [searchQuery, setSearchQuery]       = useState('');
  const [isAdmin, setIsAdmin]               = useState(false);
  const [isBarber, setIsBarber]             = useState(false);
  const [userName, setUserName]             = useState('');

  // Load roles + user name once
  useEffect(() => {
    getUserRoles().then(roles => {
      setIsAdmin(roles.some(r => r.role === 'admin'));
      setIsBarber(roles.some(r => r.role === 'barber'));
    });
    supabase.auth.getUser().then(({ data: { user } }) => {
      if (!user) return;
      supabase.from('users').select('full_name').eq('id', user.id).maybeSingle()
        .then(({ data }) => { if (data?.full_name) setUserName(data.full_name.split(' ')[0]); });
    });
  }, []);

  const fetchBarbershops = useCallback(async () => {
    const { data, error } = await supabase
      .from('barbershops')
      .select('id, name, address, description, photo_url, latitude, longitude, has_promotion, promotion_text')
      .eq('is_active', true);
    if (!error && data) {
      setAllBarbershops(data as Barbershop[]);
      setDisplayed(data as Barbershop[]);
    }
    setLoading(false);
  }, []);

  useFocusEffect(useCallback(() => { fetchBarbershops(); }, [fetchBarbershops]));

  // Apply category filter whenever category or base list changes
  useEffect(() => {
    applyCategory(activeCategory);
  }, [activeCategory, allBarbershops]);

  async function applyCategory(cat: Category) {
    if (cat === 'Todos') { setDisplayed(allBarbershops); return; }

    if (cat === 'Populares') {
      setCategoryLoading(true);
      // Count confirmed bookings per barbershop
      const { data: bookings } = await supabase
        .from('bookings')
        .select('barbershop_id')
        .eq('status', 'confirmed');

      const counts: Record<string, number> = {};
      (bookings ?? []).forEach((b: { barbershop_id: string }) => {
        counts[b.barbershop_id] = (counts[b.barbershop_id] ?? 0) + 1;
      });

      const sorted = [...allBarbershops]
        .map(b => ({ ...b, bookingCount: counts[b.id] ?? 0 }))
        .sort((a, b) => (b.bookingCount ?? 0) - (a.bookingCount ?? 0));

      setDisplayed(sorted);
      setCategoryLoading(false);
      return;
    }

    if (cat === 'Cerca de ti') {
      setCategoryLoading(true);
      try {
        // Dynamic import so the app doesn't crash if expo-location isn't installed
        // eslint-disable-next-line @typescript-eslint/no-require-imports
        const Location = require('expo-location');
        const { status } = await Location.requestForegroundPermissionsAsync();
        if (status !== 'granted') {
          Alert.alert('Permiso denegado', 'Activa la ubicación para ver barberías cercanas.');
          setActiveCategory('Todos');
          setCategoryLoading(false);
          return;
        }
        const loc = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
        const { latitude: myLat, longitude: myLon } = loc.coords;

        const withDistance = allBarbershops
          .filter(b => b.latitude != null && b.longitude != null)
          .map(b => ({ ...b, distance: haversineKm(myLat, myLon, b.latitude!, b.longitude!) }))
          .sort((a, b) => (a.distance ?? 0) - (b.distance ?? 0));

        if (withDistance.length === 0) {
          Alert.alert('Sin datos', 'Las barberías aún no tienen ubicación GPS configurada.');
          setDisplayed(allBarbershops);
        } else {
          setDisplayed(withDistance);
        }
      } catch {
        Alert.alert('Ubicación no disponible', 'Instala expo-location para esta función:\nnpx expo install expo-location');
        setActiveCategory('Todos');
        setDisplayed(allBarbershops);
      }
      setCategoryLoading(false);
      return;
    }
  }

  const filteredDisplayed = displayed.filter(b => {
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase();
    return (
      b.name?.toLowerCase().includes(q) ||
      b.description?.toLowerCase().includes(q) ||
      b.address?.toLowerCase().includes(q)
    );
  });

  const renderBarbershop = ({ item }: { item: Barbershop }) => (
    <TouchableOpacity
      className="bg-[#1A1A1A] rounded-[32px] mb-8 border border-[#2A2A2A] shadow-2xl overflow-hidden"
      activeOpacity={0.9}
      onPress={() => router.push(`/barbershop/${item.id}`)}
    >
      {/* Imagen Superior con Overlay */}
      <View className="relative">
        <Image
          source={{ uri: item.photo_url ?? undefined }}
          className="w-full h-64"
          resizeMode="cover"
        />
        {/* Rating */}
        <View className="absolute top-5 right-5 bg-black/60 px-4 py-2 rounded-full flex-row items-center border border-white/10">
          <Ionicons name="star" size={14} color="#C5A880" />
          <Text className="text-white font-bold ml-1.5 text-sm">4.9</Text>
        </View>
        {/* Distancia badge */}
        {item.distance != null && (
          <View className="absolute bottom-4 left-4 bg-black/60 px-3 py-1.5 rounded-full flex-row items-center border border-white/10">
            <Ionicons name="navigate" size={12} color="#C5A880" />
            <Text className="text-white font-semibold text-xs ml-1">
              {item.distance < 1 ? `${Math.round(item.distance * 1000)} m` : `${item.distance.toFixed(1)} km`}
            </Text>
          </View>
        )}
        {/* Populares badge */}
        {item.bookingCount != null && item.bookingCount > 0 && (
          <View className="absolute bottom-4 left-4 bg-black/60 px-3 py-1.5 rounded-full flex-row items-center border border-white/10">
            <Ionicons name="flame" size={12} color="#C5A880" />
            <Text className="text-white font-semibold text-xs ml-1">{item.bookingCount} reservas</Text>
          </View>
        )}
      </View>

      {/* Contenido Inferior */}
      <View className="p-6">
        <View className="flex-row justify-between items-center mb-3">
          <Text className="text-white text-2xl font-black flex-1 mr-4">{item.name}</Text>
          <View className="bg-uc-gold/10 w-12 h-12 rounded-full items-center justify-center">
            <Ionicons name="cut" size={20} color="#C5A880" />
          </View>
        </View>

        <View className="flex-row items-center mb-4">
          <Ionicons name="location" size={16} color="#888888" />
          <Text className="text-[#888888] font-medium ml-1.5 text-sm" numberOfLines={1}>{item.address}</Text>
        </View>

        <Text className="text-[#A0A0A0] text-sm leading-6" numberOfLines={2}>{item.description}</Text>
      </View>
    </TouchableOpacity>
  );

  return (
    <SafeAreaView className="flex-1 bg-uc-bg">
      <View className={`flex-1 px-6 ${Platform.OS === 'android' ? 'pt-10' : ''}`}>

        {/* Cabecera */}
        <View className="flex-row justify-between items-center mt-4 mb-8">
          <View>
            <Text className="text-[#888888] text-sm font-medium tracking-wider uppercase mb-1">
              {userName ? `Hola, ${userName}` : 'Explorar'}
            </Text>
            <Text className="text-3xl font-black text-white tracking-tight">Ultra Cita</Text>
          </View>
          <View className="flex-row items-center">
            {/* Citas del cliente */}
            <TouchableOpacity
              className="w-12 h-12 bg-[#1A1A1A] rounded-full items-center justify-center border border-[#2A2A2A] mr-2"
              onPress={() => router.push('/appointments')}
            >
              <Ionicons name="calendar-outline" size={22} color="#C5A880" />
            </TouchableOpacity>
            {/* Panel barbero */}
            {(isBarber || isAdmin) && (
              <TouchableOpacity
                className="w-12 h-12 bg-[#1A1A1A] rounded-full items-center justify-center border border-[#2A2A2A] mr-2"
                onPress={() => router.push('/barber/dashboard' as any)}
              >
                <Ionicons name="cut-outline" size={20} color="#C5A880" />
              </TouchableOpacity>
            )}
            {/* Panel admin */}
            {isAdmin && (
              <TouchableOpacity
                className="w-12 h-12 bg-uc-gold/10 rounded-full items-center justify-center border border-uc-gold/30 mr-2"
                onPress={() => router.push('/admin' as any)}
              >
                <Ionicons name="settings-outline" size={20} color="#C5A880" />
              </TouchableOpacity>
            )}
            {/* Perfil (reemplaza logout) */}
            <TouchableOpacity
              className="w-12 h-12 bg-[#1A1A1A] rounded-full items-center justify-center border border-[#2A2A2A]"
              onPress={() => router.push('/profile' as any)}
            >
              <Ionicons name="person-outline" size={22} color="#C5A880" />
            </TouchableOpacity>
          </View>
        </View>

        {/* Barra de Búsqueda */}
        <View className="flex-row items-center bg-[#1A1A1A] px-5 py-4 rounded-3xl border border-[#2A2A2A] mb-8">
          <Ionicons name="search" size={20} color="#888888" />
          <TextInput
            value={searchQuery}
            onChangeText={setSearchQuery}
            className="flex-1 text-white ml-3 text-base"
            placeholder="Buscar por nombre o dirección..."
            placeholderTextColor="#666666"
          />
          {searchQuery.length > 0 && (
            <TouchableOpacity onPress={() => setSearchQuery('')}>
              <Ionicons name="close-circle" size={18} color="#555555" />
            </TouchableOpacity>
          )}
        </View>

        {/* Categorías */}
        <View className="mb-8">
          <FlatList
            horizontal
            showsHorizontalScrollIndicator={false}
            data={CATEGORIES}
            keyExtractor={item => item}
            renderItem={({ item }) => (
              <TouchableOpacity
                onPress={() => setActiveCategory(item)}
                className={`px-6 py-3 rounded-full mr-3 flex-row items-center ${activeCategory === item ? 'bg-uc-gold' : 'bg-[#1A1A1A] border border-[#2A2A2A]'}`}
              >
                <Ionicons
                  name={
                    item === 'Cerca de ti' ? 'navigate-outline' :
                    item === 'Populares'   ? 'flame-outline' : 'grid-outline'
                  }
                  size={14}
                  color={activeCategory === item ? '#111111' : '#888888'}
                  style={{ marginRight: 6 }}
                />
                <Text className={`font-bold ${activeCategory === item ? 'text-[#111111]' : 'text-[#888888]'}`}>
                  {item}
                </Text>
              </TouchableOpacity>
            )}
          />
        </View>

        {/* Banner "Hazte Barbería" */}
        {!isAdmin && !isBarber && (
          <TouchableOpacity
            onPress={() => router.push('/become-barbershop' as any)}
            activeOpacity={0.85}
            className="bg-[#1A1A1A] rounded-3xl p-5 mb-6 border border-uc-gold/30 flex-row items-center"
          >
            <View className="w-12 h-12 bg-uc-gold/10 rounded-2xl items-center justify-center mr-4 border border-uc-gold/20">
              <Ionicons name="storefront-outline" size={22} color="#C5A880" />
            </View>
            <View className="flex-1">
              <Text className="text-white font-bold text-base">¿Tienes una barbería?</Text>
              <Text className="text-[#666666] text-sm mt-0.5">Primer mes gratis · 30€/mes</Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color="#444444" />
          </TouchableOpacity>
        )}

        {/* Lista */}
        {loading || categoryLoading ? (
          <View className="flex-1 justify-center items-center">
            <ActivityIndicator size="large" color="#C5A880" />
          </View>
        ) : (
          <FlatList
            data={filteredDisplayed}
            keyExtractor={item => item.id}
            renderItem={renderBarbershop}
            showsVerticalScrollIndicator={false}
            contentContainerStyle={{ paddingBottom: 100 }}
            ListEmptyComponent={
              <View className="items-center mt-10">
                <Ionicons
                  name={activeCategory === 'Ofertas' ? 'pricetag-outline' : 'storefront-outline'}
                  size={48}
                  color="#333333"
                />
                <Text className="text-[#888888] text-center text-lg mt-4">
                  {searchQuery.trim()
                    ? 'Sin resultados para tu búsqueda.'
                    : activeCategory === 'Ofertas'
                    ? 'No hay ofertas activas ahora.'
                    : 'No hay barberías disponibles.'}
                </Text>
              </View>
            }
          />
        )}
      </View>
    </SafeAreaView>
  );
}
