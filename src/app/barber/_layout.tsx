import { Stack, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';
import { View, ActivityIndicator } from 'react-native';
import { getUserRoles } from '@/lib/roles';

export default function BarberLayout() {
  const router = useRouter();
  const [checking, setChecking] = useState(true);

  useEffect(() => {
    getUserRoles().then(roles => {
      const hasAccess = roles.some(r => r.role === 'barber' || r.role === 'admin');
      if (!hasAccess) router.replace('/hub');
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
      <Stack.Screen name="dashboard" />
      <Stack.Screen name="new-booking" />
    </Stack>
  );
}
