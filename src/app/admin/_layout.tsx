import { Stack, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { View, ActivityIndicator } from 'react-native';
import { getUserRoles } from '@/lib/roles';

export default function AdminLayout() {
  const router = useRouter();
  const [checking, setChecking] = useState(true);

  useEffect(() => {
    getUserRoles().then(roles => {
      const isAdmin = roles.some(r => r.role === 'admin');
      if (!isAdmin) router.replace('/hub');
      setChecking(false);
    });
  }, []);

  if (checking) {
    return (
      <View className="flex-1 bg-uc-bg items-center justify-center">
        <ActivityIndicator size="large" color="#C5A880" />
      </View>
    );
  }

  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Screen name="index" />
      <Stack.Screen name="barbers" />
      <Stack.Screen name="barber/[barberId]" />
      <Stack.Screen name="services" />
      <Stack.Screen name="service/[serviceId]" />
      <Stack.Screen name="settings" />
    </Stack>
  );
}
