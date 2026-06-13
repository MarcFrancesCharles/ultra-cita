import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { View, Text, Image, TouchableOpacity, ActivityIndicator, ScrollView, Platform } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { supabase } from '@/lib/supabase';

export default function BarbershopProfileScreen() {
  const { id } = useLocalSearchParams();
  const router = useRouter();
  const [barbershop, setBarbershop] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function fetchDetails() {
      const { data, error } = await supabase
        .from('barbershops')
        .select('*')
        .eq('id', id)
        .single();
      if (!error && data) {
        setBarbershop(data);
      }
      setLoading(false);
    }
    fetchDetails();
  }, [id]);

  if (loading) {
    return (
      <View className="flex-1 bg-uc-bg justify-center items-center">
        <ActivityIndicator size="large" color="#C5A880" />
      </View>
    );
  }

  if (!barbershop) {
    return (
      <View className="flex-1 bg-uc-bg justify-center items-center px-6">
        <Text className="text-white text-xl text-center mb-4">No se encontró la barbería.</Text>
        <TouchableOpacity onPress={() => router.back()} className="bg-uc-gold px-6 py-3 rounded-full">
          <Text className="text-[#111111] font-bold">Volver al Hub</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <View className="flex-1 bg-uc-bg">
      <ScrollView showsVerticalScrollIndicator={false} className="flex-1" bounces={false}>
        <View className="relative w-full h-80">
          <Image source={{ uri: barbershop.photo_url }} className="w-full h-full" resizeMode="cover" />
          <View className="absolute inset-0 bg-black/40" />
          <SafeAreaView className="absolute top-0 w-full px-5 flex-row">
            <TouchableOpacity 
              onPress={() => router.back()}
              className={`w-12 h-12 bg-black/50 rounded-full items-center justify-center backdrop-blur-md border border-white/20 ${Platform.OS === 'android' ? 'mt-4' : ''}`}
            >
              <Ionicons name="arrow-back" size={24} color="#FFFFFF" />
            </TouchableOpacity>
          </SafeAreaView>
        </View>
        <View className="bg-uc-bg rounded-t-[40px] px-6 pt-8 pb-20 -mt-10">
          <View className="flex-row justify-between items-end mb-4">
            <Text className="text-white text-4xl font-black flex-1 mr-4 tracking-tight">{barbershop.name}</Text>
            <View className="bg-[#1A1A1A] px-4 py-2 rounded-full flex-row items-center border border-[#2A2A2A]">
              <Ionicons name="star" size={16} color="#C5A880" />
              <Text className="text-white font-bold ml-1.5">4.9</Text>
            </View>
          </View>
          <View className="flex-row items-center mb-6">
            <View className="bg-[#1A1A1A] w-10 h-10 rounded-full items-center justify-center mr-3 border border-[#2A2A2A]">
              <Ionicons name="location" size={18} color="#C5A880" />
            </View>
            <Text className="text-[#A0A0A0] text-base flex-1">{barbershop.address}</Text>
          </View>
          <View className="w-full h-[1px] bg-[#2A2A2A] mb-6" />
          <Text className="text-white text-xl font-bold mb-3">Sobre nosotros</Text>
          <Text className="text-[#888888] text-base leading-7 mb-8">{barbershop.description}</Text>
          <Text className="text-white text-xl font-bold mb-4">Servicios</Text>
          <View className="bg-[#1A1A1A] p-6 rounded-3xl border border-[#2A2A2A] items-center border-dashed">
            <Ionicons name="cut-outline" size={32} color="#555555" className="mb-2" />
            <Text className="text-[#666666] font-medium">Cargando catálogo de cortes...</Text>
          </View>
        </View>
      </ScrollView>
    </View>
  );
}