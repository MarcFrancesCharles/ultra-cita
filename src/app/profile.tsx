import { useEffect, useState } from 'react';
import {
  View, Text, TextInput, TouchableOpacity, ScrollView,
  ActivityIndicator, Alert, KeyboardAvoidingView, Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { supabase } from '../lib/supabase';
import PhoneInput, { LATAM_COUNTRIES, Country } from '../components/PhoneInput';

export default function ProfileScreen() {
  const router = useRouter();

  const [loading,  setLoading]  = useState(true);
  const [saving,   setSaving]   = useState(false);
  const [email,    setEmail]    = useState('');
  const [name,     setName]     = useState('');
  const [photoUrl, setPhotoUrl] = useState('');
  const [phone,    setPhone]    = useState('');
  const [country,  setCountry]  = useState<Country>(LATAM_COUNTRIES[0]);

  useEffect(() => {
    (async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) { router.replace('/'); return; }

      setEmail(user.email ?? '');

      const { data } = await supabase
        .from('users')
        .select('full_name, phone, avatar_url')
        .eq('id', user.id)
        .maybeSingle();

      if (data) {
        setName(data.full_name ?? '');
        setPhotoUrl(data.avatar_url ?? '');

        // Separar prefijo del número si existe
        if (data.phone) {
          const matched = LATAM_COUNTRIES.find(c => data.phone.startsWith(c.code));
          if (matched) {
            setCountry(matched);
            setPhone(data.phone.slice(matched.code.length).trim());
          } else {
            setPhone(data.phone);
          }
        }
      }
      setLoading(false);
    })();
  }, []);

  async function handleSave() {
    if (!name.trim()) { Alert.alert('Aviso', 'El nombre no puede estar vacío.'); return; }
    setSaving(true);

    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;

    const fullPhone = phone.trim() ? `${country.code}${phone.trim()}` : null;

    const { error } = await supabase.from('users').upsert({
      id: user.id,
      email: user.email,
      full_name: name.trim(),
      avatar_url: photoUrl.trim() || null,
      phone: fullPhone,
    });

    setSaving(false);
    if (error) { Alert.alert('Error', error.message); return; }
    Alert.alert('¡Guardado!', 'Tu perfil se ha actualizado.', [
      { text: 'OK', onPress: () => router.back() },
    ]);
  }

  async function handleLogout() {
    Alert.alert('Cerrar sesión', '¿Seguro que quieres salir?', [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Salir',
        style: 'destructive',
        onPress: async () => { await supabase.auth.signOut(); },
      },
    ]);
  }

  if (loading) {
    return (
      <View className="flex-1 bg-uc-bg items-center justify-center">
        <ActivityIndicator size="large" color="#C5A880" />
      </View>
    );
  }

  return (
    <SafeAreaView className="flex-1 bg-uc-bg">
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        className="flex-1"
      >
        <ScrollView
          contentContainerStyle={{ paddingBottom: 60 }}
          keyboardShouldPersistTaps="handled"
        >
          <View className={`px-6 ${Platform.OS === 'android' ? 'pt-6' : 'pt-2'}`}>

            {/* Header */}
            <View className="flex-row items-center mb-8 mt-2">
              <TouchableOpacity
                onPress={() => router.back()}
                className="w-12 h-12 bg-[#1A1A1A] rounded-full items-center justify-center border border-[#2A2A2A] mr-4"
              >
                <Ionicons name="arrow-back" size={22} color="#FFFFFF" />
              </TouchableOpacity>
              <View className="flex-1">
                <Text className="text-[#888888] text-xs tracking-widest uppercase">Cuenta</Text>
                <Text className="text-white text-2xl font-black">Mi Perfil</Text>
              </View>
            </View>

            {/* Avatar */}
            <View className="items-center mb-8">
              <View className="w-24 h-24 rounded-full bg-[#1A1A1A] border-2 border-uc-gold/40 items-center justify-center mb-2 overflow-hidden">
                {photoUrl ? (
                  // eslint-disable-next-line @typescript-eslint/no-require-imports
                  <View className="w-full h-full bg-[#222]">
                    <Text className="text-uc-gold text-4xl font-black text-center mt-6">
                      {name.charAt(0).toUpperCase()}
                    </Text>
                  </View>
                ) : (
                  <Text className="text-uc-gold text-4xl font-black">
                    {name.charAt(0)?.toUpperCase() ?? '?'}
                  </Text>
                )}
              </View>
              <Text className="text-[#555555] text-xs">{email}</Text>
            </View>

            {/* Nombre */}
            <View className="mb-5">
              <Text className="text-[#888888] text-sm font-medium mb-1.5 ml-1">Nombre completo</Text>
              <TextInput
                value={name}
                onChangeText={setName}
                placeholder="Tu nombre"
                placeholderTextColor="#444444"
                className="bg-[#1A1A1A] text-white px-5 py-4 rounded-2xl border border-[#2A2A2A]"
              />
            </View>

            {/* Email (sólo lectura) */}
            <View className="mb-5">
              <Text className="text-[#888888] text-sm font-medium mb-1.5 ml-1">Correo electrónico</Text>
              <View className="bg-[#111111] px-5 py-4 rounded-2xl border border-[#222222] flex-row items-center">
                <Ionicons name="lock-closed-outline" size={14} color="#444444" style={{ marginRight: 8 }} />
                <Text className="text-[#555555] text-base">{email}</Text>
              </View>
            </View>

            {/* Teléfono */}
            <View className="mb-5">
              <Text className="text-[#888888] text-sm font-medium mb-1.5 ml-1">Teléfono</Text>
              <PhoneInput
                value={phone}
                onChangeText={setPhone}
                onChangeCountry={setCountry}
                defaultCountry={country}
              />
            </View>

            {/* URL foto */}
            <View className="mb-8">
              <Text className="text-[#888888] text-sm font-medium mb-1.5 ml-1">URL de foto (opcional)</Text>
              <TextInput
                value={photoUrl}
                onChangeText={setPhotoUrl}
                placeholder="https://..."
                placeholderTextColor="#444444"
                autoCapitalize="none"
                className="bg-[#1A1A1A] text-white px-5 py-4 rounded-2xl border border-[#2A2A2A]"
              />
            </View>

            {/* Guardar */}
            <TouchableOpacity
              onPress={handleSave}
              disabled={saving}
              activeOpacity={0.85}
              className={`w-full py-5 rounded-[20px] items-center flex-row justify-center mb-4 ${saving ? 'bg-uc-gold/60' : 'bg-uc-gold'}`}
            >
              {saving
                ? <ActivityIndicator size="small" color="#111111" />
                : <>
                    <Ionicons name="checkmark-circle" size={20} color="#111111" />
                    <Text className="text-[#111111] font-black text-base ml-2">Guardar cambios</Text>
                  </>
              }
            </TouchableOpacity>

            {/* Cerrar sesión */}
            <TouchableOpacity
              onPress={handleLogout}
              activeOpacity={0.85}
              className="w-full py-4 rounded-[20px] items-center flex-row justify-center border border-red-500/30 bg-red-500/5"
            >
              <Ionicons name="log-out-outline" size={18} color="#EF4444" />
              <Text className="text-red-400 font-bold text-base ml-2">Cerrar sesión</Text>
            </TouchableOpacity>

          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
