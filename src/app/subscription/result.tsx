import { useEffect } from 'react';
import { View, Text, TouchableOpacity } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';

export default function SubscriptionResultScreen() {
  const { status } = useLocalSearchParams<{ status: string }>();
  const router = useRouter();
  const isSuccess = status === 'success';

  return (
    <SafeAreaView className="flex-1 bg-uc-bg items-center justify-center px-8">

      {isSuccess ? (
        <>
          <View className="w-28 h-28 bg-uc-gold/15 rounded-full items-center justify-center mb-6 border border-uc-gold/30">
            <Ionicons name="checkmark-circle" size={60} color="#C5A880" />
          </View>
          <Text className="text-white text-3xl font-black text-center mb-3 tracking-tight">
            ¡Bienvenido a Ultra Cita!
          </Text>
          <Text className="text-[#888888] text-base text-center leading-7 mb-2">
            Tu barbería ha sido creada correctamente.
          </Text>
          <Text className="text-uc-gold font-bold text-base text-center mb-10">
            Tienes 30 días de prueba gratuita 🎉
          </Text>
          <View className="w-full bg-[#1A1A1A] rounded-3xl p-5 border border-[#2A2A2A] mb-8">
            {[
              { icon: 'people-outline',   text: 'Añade tus barberos desde el panel admin' },
              { icon: 'cut-outline',      text: 'Configura tus servicios y precios' },
              { icon: 'calendar-outline', text: 'Empieza a recibir reservas' },
            ].map(item => (
              <View key={item.text} className="flex-row items-center mb-3">
                <View className="w-8 h-8 bg-uc-gold/10 rounded-xl items-center justify-center mr-3">
                  <Ionicons name={item.icon as any} size={16} color="#C5A880" />
                </View>
                <Text className="text-[#AAAAAA] text-sm flex-1">{item.text}</Text>
              </View>
            ))}
          </View>
          <TouchableOpacity
            onPress={() => router.replace('/admin' as any)}
            className="w-full bg-uc-gold py-5 rounded-[20px] items-center mb-4"
            activeOpacity={0.85}
          >
            <Text className="text-[#111111] font-black text-base">Ir al panel de admin</Text>
          </TouchableOpacity>
          <TouchableOpacity
            onPress={() => router.replace('/hub')}
            className="w-full bg-[#1A1A1A] py-5 rounded-[20px] items-center border border-[#2A2A2A]"
            activeOpacity={0.85}
          >
            <Text className="text-[#888888] font-semibold text-base">Volver al hub</Text>
          </TouchableOpacity>
        </>
      ) : (
        <>
          <View className="w-28 h-28 bg-[#1A1A1A] rounded-full items-center justify-center mb-6 border border-[#2A2A2A]">
            <Ionicons name="close-circle-outline" size={60} color="#555555" />
          </View>
          <Text className="text-white text-3xl font-black text-center mb-3">
            Pago cancelado
          </Text>
          <Text className="text-[#888888] text-base text-center leading-7 mb-10">
            No se ha realizado ningún cargo.{'\n'}Puedes intentarlo de nuevo cuando quieras.
          </Text>
          <TouchableOpacity
            onPress={() => router.replace('/become-barbershop' as any)}
            className="w-full bg-uc-gold py-5 rounded-[20px] items-center mb-4"
            activeOpacity={0.85}
          >
            <Text className="text-[#111111] font-black text-base">Intentar de nuevo</Text>
          </TouchableOpacity>
          <TouchableOpacity
            onPress={() => router.replace('/hub')}
            className="w-full bg-[#1A1A1A] py-5 rounded-[20px] items-center border border-[#2A2A2A]"
            activeOpacity={0.85}
          >
            <Text className="text-[#888888] font-semibold text-base">Volver al hub</Text>
          </TouchableOpacity>
        </>
      )}
    </SafeAreaView>
  );
}
