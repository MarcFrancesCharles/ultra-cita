import { Stack, useRouter, useSegments } from 'expo-router';
import { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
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
    </Stack>
  );
}