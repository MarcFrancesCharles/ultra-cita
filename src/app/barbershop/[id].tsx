import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import {
  View,
  Text,
  Image,
  TouchableOpacity,
  ActivityIndicator,
  ScrollView,
  Platform,
  Linking,
  FlatList,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { SafeAreaView } from 'react-native-safe-area-context';
import { supabase } from '@/lib/supabase';
import ServiceCard, { type Service } from '@/components/ServiceCard';

type Barbershop = {
  id: string;
  name: string;
  address: string;
  description: string;
  photo_url: string;
  phone: string | null;
  has_promotion: boolean | null;
  promotion_text: string | null;
};

type Barber = {
  id: string;
  name: string;
  photo_url: string | null;
  bio: string | null;
};

export default function BarbershopProfileScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();

  const [barbershop, setBarbershop]       = useState<Barbershop | null>(null);
  const [services, setServices]           = useState<Service[]>([]);
  const [barbers, setBarbers]             = useState<Barber[]>([]);
  const [selectedService, setSelectedService] = useState<Service | null>(null);
  const [loadingShop, setLoadingShop]     = useState(true);
  const [loadingServices, setLoadingServices] = useState(true);

  // ── Fetch barbershop ──────────────────────────────────────────────────────
  useEffect(() => {
    async function fetchDetails() {
      const [shopRes, barbersRes] = await Promise.all([
        supabase.from('barbershops')
          .select('id, name, address, description, photo_url, phone, has_promotion, promotion_text')
          .eq('id', id)
          .single(),
        supabase.from('barbers')
          .select('id, name, photo_url, bio')
          .eq('barbershop_id', id)
          .eq('is_active', true)
          .order('name'),
      ]);

      if (!shopRes.error && shopRes.data) setBarbershop(shopRes.data as Barbershop);
      if (!barbersRes.error && barbersRes.data) setBarbers(barbersRes.data as Barber[]);
      setLoadingShop(false);
    }
    fetchDetails();
  }, [id]);

  // ── Fetch services ────────────────────────────────────────────────────────
  useEffect(() => {
    async function fetchServices() {
      const { data, error } = await supabase
        .from('services')
        .select('*')
        .eq('barbershop_id', id)
        .eq('is_active', true)
        .order('price', { ascending: true });

      if (!error && data) setServices(data as Service[]);
      setLoadingServices(false);
    }
    fetchServices();
  }, [id]);

  function handleSelectService(service: Service) {
    setSelectedService((prev) => (prev?.id === service.id ? null : service));
  }

  function handleBook() {
    if (!selectedService) return;
    router.push({
      pathname: '/booking',
      params: {
        barbershopId: id,
        serviceId: selectedService.id,
        serviceName: selectedService.name,
        servicePrice: String(selectedService.price),
        serviceDuration: String(selectedService.duration_minutes),
      },
    });
  }

  function handleCall() {
    if (!barbershop?.phone) return;
    Linking.openURL(`tel:${barbershop.phone}`);
  }

  function getInitials(name: string) {
    return name.split(' ').map(n => n[0]).join('').slice(0, 2).toUpperCase();
  }

  if (loadingShop) {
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
      <ScrollView
        showsVerticalScrollIndicator={false}
        className="flex-1"
        bounces={false}
        contentContainerStyle={{ paddingBottom: 140 }}
      >
        {/* ── Hero Image ── */}
        <View className="relative w-full h-80">
          <Image
            source={{ uri: barbershop.photo_url }}
            className="w-full h-full"
            resizeMode="cover"
          />
          <View className="absolute inset-0 bg-black/40" />
          <SafeAreaView className="absolute top-0 w-full px-5 flex-row">
            <TouchableOpacity
              onPress={() => router.back()}
              className={`w-12 h-12 bg-black/50 rounded-full items-center justify-center border border-white/20 ${
                Platform.OS === 'android' ? 'mt-4' : ''
              }`}
            >
              <Ionicons name="arrow-back" size={24} color="#FFFFFF" />
            </TouchableOpacity>
          </SafeAreaView>
        </View>

        {/* ── Content Card ── */}
        <View className="bg-uc-bg rounded-t-[40px] px-6 pt-8 -mt-10">

          {/* Nombre + Rating */}
          <View className="flex-row justify-between items-end mb-4">
            <Text className="text-white text-4xl font-black flex-1 mr-4 tracking-tight">
              {barbershop.name}
            </Text>
            <View className="bg-[#1A1A1A] px-4 py-2 rounded-full flex-row items-center border border-[#2A2A2A]">
              <Ionicons name="star" size={16} color="#C5A880" />
              <Text className="text-white font-bold ml-1.5">4.9</Text>
            </View>
          </View>

          {/* Dirección + Teléfono */}
          <View className="flex-row items-center mb-3">
            <View className="bg-[#1A1A1A] w-10 h-10 rounded-full items-center justify-center mr-3 border border-[#2A2A2A]">
              <Ionicons name="location" size={18} color="#C5A880" />
            </View>
            <Text className="text-[#A0A0A0] text-base flex-1">{barbershop.address}</Text>
          </View>

          {barbershop.phone && (
            <TouchableOpacity onPress={handleCall} className="flex-row items-center mb-3" activeOpacity={0.7}>
              <View className="bg-[#1A1A1A] w-10 h-10 rounded-full items-center justify-center mr-3 border border-[#2A2A2A]">
                <Ionicons name="call" size={18} color="#C5A880" />
              </View>
              <Text className="text-uc-gold text-base underline">{barbershop.phone}</Text>
            </TouchableOpacity>
          )}

          {/* Divider */}
          <View className="w-full h-[1px] bg-[#2A2A2A] my-6" />

          {/* Descripción */}
          <Text className="text-white text-xl font-bold mb-3">Sobre nosotros</Text>
          <Text className="text-[#888888] text-base leading-7 mb-8">{barbershop.description}</Text>

          {/* ── Barberos ── */}
          {barbers.length > 0 && (
            <>
              <Text className="text-white text-xl font-bold mb-4">Nuestro equipo</Text>
              <FlatList
                horizontal
                showsHorizontalScrollIndicator={false}
                data={barbers}
                keyExtractor={item => item.id}
                contentContainerStyle={{ paddingBottom: 8 }}
                style={{ marginBottom: 24 }}
                renderItem={({ item }) => (
                  <View className="items-center mr-5">
                    {item.photo_url ? (
                      <Image
                        source={{ uri: item.photo_url }}
                        className="w-16 h-16 rounded-full border-2 border-uc-gold/40 mb-2"
                        resizeMode="cover"
                      />
                    ) : (
                      <View className="w-16 h-16 rounded-full bg-[#1A1A1A] border-2 border-uc-gold/40 items-center justify-center mb-2">
                        <Text className="text-uc-gold text-xl font-black">{getInitials(item.name)}</Text>
                      </View>
                    )}
                    <Text className="text-white text-sm font-semibold text-center" numberOfLines={1}>
                      {item.name.split(' ')[0]}
                    </Text>
                    {item.bio && (
                      <Text className="text-[#555555] text-xs text-center" numberOfLines={1}>
                        {item.bio}
                      </Text>
                    )}
                  </View>
                )}
              />

              <View className="w-full h-[1px] bg-[#2A2A2A] mb-6" />
            </>
          )}

          {/* ── Servicios ── */}
          <View className="flex-row justify-between items-center mb-4">
            <Text className="text-white text-xl font-bold">Servicios</Text>
            {!loadingServices && services.length > 0 && (
              <Text className="text-[#555555] text-sm">{services.length} disponibles</Text>
            )}
          </View>

          {loadingServices ? (
            <View className="py-10 items-center">
              <ActivityIndicator size="small" color="#C5A880" />
              <Text className="text-[#555555] mt-3 text-sm">Cargando catálogo...</Text>
            </View>
          ) : services.length === 0 ? (
            <View className="bg-[#1A1A1A] p-8 rounded-3xl border border-dashed border-[#2A2A2A] items-center">
              <Ionicons name="cut-outline" size={36} color="#444444" />
              <Text className="text-[#555555] font-medium mt-3 text-center">
                Esta barbería aún no publicó su catálogo.
              </Text>
            </View>
          ) : (
            services.map((service) => (
              <ServiceCard
                key={service.id}
                service={service}
                isSelected={selectedService?.id === service.id}
                onSelect={handleSelectService}
              />
            ))
          )}
        </View>
      </ScrollView>

      {/* ── Sticky CTA ── */}
      {!loadingServices && services.length > 0 && (
        <View className="absolute bottom-0 left-0 right-0 px-6 pb-8 pt-4 bg-uc-bg border-t border-[#1E1E1E]">
          {selectedService && (
            <View className="flex-row justify-between items-center mb-3 px-1">
              <Text className="text-[#888888] text-sm flex-1 mr-4" numberOfLines={1}>
                {selectedService.name}
              </Text>
              <Text className="text-uc-gold font-bold text-sm">
                {selectedService.price.toFixed(2)}€ · {selectedService.duration_minutes} min
              </Text>
            </View>
          )}

          <TouchableOpacity
            onPress={handleBook}
            disabled={!selectedService}
            activeOpacity={0.85}
            className={`w-full py-5 rounded-[20px] items-center justify-center flex-row ${
              selectedService ? 'bg-uc-gold' : 'bg-[#1A1A1A] border border-[#2A2A2A]'
            }`}
          >
            <Ionicons
              name={selectedService ? 'calendar' : 'calendar-outline'}
              size={20}
              color={selectedService ? '#111111' : '#444444'}
            />
            <Text
              className={`text-base font-black ml-2 tracking-wide ${
                selectedService ? 'text-[#111111]' : 'text-[#444444]'
              }`}
            >
              {selectedService ? 'Reservar Ahora' : 'Selecciona un servicio'}
            </Text>
          </TouchableOpacity>
        </View>
      )}
    </View>
  );
}
