import { useEffect, useState } from 'react';
import { View, Text, TouchableOpacity, FlatList, Image, ActivityIndicator, TextInput, Platform } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { supabase } from '../lib/supabase';
import { useRouter } from 'expo-router';

export default function HubScreen() {
  const router = useRouter();
  const [barbershops, setBarbershops] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeCategory, setActiveCategory] = useState('Todos');

  const categories = ['Todos', 'Cerca de ti', 'Populares', 'Ofertas'];

  useEffect(() => {
    fetchBarbershops();
  }, []);

  async function fetchBarbershops() {
    const { data, error } = await supabase
      .from('barbershops')
      .select('*')
      .eq('is_active', true);

    if (!error && data) {
      setBarbershops(data);
    }
    setLoading(false);
  }

  async function handleLogout() {
    await supabase.auth.signOut();
  }

  const renderBarbershop = ({ item }: { item: any }) => (
    <TouchableOpacity 
      className="bg-[#1A1A1A] rounded-[32px] mb-8 border border-[#2A2A2A] shadow-2xl overflow-hidden"
      activeOpacity={0.9}
      onPress={() => router.push(`/barbershop/${item.id}`)} 
    >
      {/* Imagen Superior con Overlay */}
      <View className="relative">
        <Image 
          source={{ uri: item.photo_url }} 
          className="w-full h-64"
          resizeMode="cover"
        />
        {/* Etiqueta de puntuación flotante */}
        <View className="absolute top-5 right-5 bg-black/60 px-4 py-2 rounded-full flex-row items-center border border-white/10 overflow-hidden">
          <Ionicons name="star" size={14} color="#C5A880" />
          <Text className="text-white font-bold ml-1.5 text-sm">4.9</Text>
        </View>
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
        
        <Text className="text-[#A0A0A0] text-sm leading-6" numberOfLines={2}>
          {item.description}
        </Text>
      </View>
    </TouchableOpacity>
  );

  return (
    <SafeAreaView className="flex-1 bg-uc-bg">
      <View className={`flex-1 px-6 ${Platform.OS === 'android' ? 'pt-10' : ''}`}>
        
        {/* Cabecera Premium */}
        <View className="flex-row justify-between items-center mt-4 mb-8">
          <View>
            <Text className="text-[#888888] text-sm font-medium tracking-wider uppercase mb-1">Explorar</Text>
            <Text className="text-3xl font-black text-white tracking-tight">Ultra Cita</Text>
          </View>
          <TouchableOpacity 
            className="w-12 h-12 bg-[#1A1A1A] rounded-full items-center justify-center border border-[#2A2A2A]"
            onPress={handleLogout}
          >
            <Ionicons name="log-out-outline" size={22} color="#C5A880" />
          </TouchableOpacity>
        </View>

        {/* Barra de Búsqueda */}
        <View className="flex-row items-center bg-[#1A1A1A] px-5 py-4 rounded-3xl border border-[#2A2A2A] mb-8">
          <Ionicons name="search" size={20} color="#888888" />
          <TextInput 
            className="flex-1 text-white ml-3 text-base"
            placeholder="Buscar por nombre o servicio..."
            placeholderTextColor="#666666"
          />
          <TouchableOpacity className="bg-uc-gold p-2 rounded-xl">
            <Ionicons name="options" size={18} color="#111111" />
          </TouchableOpacity>
        </View>

        {/* Píldoras de Categorías (Scroll Horizontal) */}
        <View className="mb-8">
          <FlatList 
            horizontal
            showsHorizontalScrollIndicator={false}
            data={categories}
            keyExtractor={(item) => item}
            renderItem={({ item }) => (
              <TouchableOpacity 
                onPress={() => setActiveCategory(item)}
                className={`px-6 py-3 rounded-full mr-3 ${activeCategory === item ? 'bg-uc-gold' : 'bg-[#1A1A1A] border border-[#2A2A2A]'}`}
              >
                <Text className={`font-bold ${activeCategory === item ? 'text-[#111111]' : 'text-[#888888]'}`}>
                  {item}
                </Text>
              </TouchableOpacity>
            )}
          />
        </View>

        {/* Lista de Barberías */}
        {loading ? (
          <View className="flex-1 justify-center items-center">
            <ActivityIndicator size="large" color="#C5A880" />
          </View>
        ) : (
          <FlatList
            data={barbershops}
            keyExtractor={(item) => item.id}
            renderItem={renderBarbershop}
            showsVerticalScrollIndicator={false}
            contentContainerStyle={{ paddingBottom: 100 }}
            ListEmptyComponent={
              <View className="items-center mt-10">
                <Ionicons name="storefront-outline" size={48} color="#333333" className="mb-4" />
                <Text className="text-[#888888] text-center text-lg">No hay barberías disponibles en este momento.</Text>
              </View>
            }
          />
        )}
      </View>
    </SafeAreaView>
  );
}