/**
 * Ultra Cita — OAuth Callback Handler
 * Ruta: ultracita://auth/callback
 *
 * expo-web-browser captura el redirect antes de que esta pantalla
 * llegue a renderizarse en la mayoría de los casos. Esta pantalla
 * actúa como fallback visual mientras onAuthStateChange en _layout.tsx
 * detecta la sesión y redirige al Hub.
 */
import { useEffect } from 'react';
import { View, ActivityIndicator, Text } from 'react-native';
import { useRouter } from 'expo-router';
import { supabase } from '@/lib/supabase';

export default function AuthCallbackScreen() {
  const router = useRouter();

  useEffect(() => {
    // Verificar si ya hay sesión activa (caso: Supabase ya la procesó)
    supabase.auth.getSession().then(({ data: { session } }) => {
      if (session) {
        router.replace('/hub');
      }
    });
  }, []);

  return (
    <View className="flex-1 bg-uc-bg items-center justify-center">
      <ActivityIndicator size="large" color="#C5A880" />
      <Text className="text-[#666666] mt-4 text-sm">Verificando acceso...</Text>
    </View>
  );
}
