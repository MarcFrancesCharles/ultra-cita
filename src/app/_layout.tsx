import { Stack, useRouter, useSegments } from 'expo-router';
import { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import { registerPushToken } from '../lib/notifications';
import { Session } from '@supabase/supabase-js';
// @ts-ignore: side-effect import for global CSS
import '../../global.css';

export default function RootLayout() {
  const [session, setSession] = useState<Session | null>(null);
  const [initialized, setInitialized] = useState(false);
  const segments: string[] = useSegments() ?? [];
  const router = useRouter();

  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setSession(session);
      setInitialized(true);
    });

    const { data: authListener } = supabase.auth.onAuthStateChange((_event, session) => {
      setSession(session);
      // Registrar token push cada vez que el usuario inicia sesión
      if (session) registerPushToken().catch(() => null);
    });

    return () => {
      authListener.subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (!initialized) return;

    // Protegemos la validación por si segments aún no ha cargado
    const inAuthGroup = !segments || segments.length === 0 || segments[0] === 'register';

    if (session && inAuthGroup) {
      router.replace('/hub');
    } else if (!session && !inAuthGroup) {
      router.replace('/');
    }
  }, [session, initialized, segments]);

  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen name="index" />
      <Stack.Screen name="register" options={{ presentation: 'modal' }} />
      <Stack.Screen name="hub" />
      <Stack.Screen name="appointments" />
      <Stack.Screen name="booking" />
      <Stack.Screen name="barbershop/[id]" />
      <Stack.Screen name="admin" />
      <Stack.Screen name="barber" />
      <Stack.Screen name="auth/callback" />
      <Stack.Screen name="become-barbershop" />
      <Stack.Screen name="subscription/result" />
      <Stack.Screen name="profile" />
    </Stack>
  );
}