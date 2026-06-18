import { useState } from 'react';
import {
  View, Text, TextInput, TouchableOpacity, Alert,
  KeyboardAvoidingView, Platform, ScrollView, ActivityIndicator,
} from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { supabase } from '../lib/supabase';
import { signInWithGoogle } from '../lib/auth';
import PhoneInput, { LATAM_COUNTRIES, Country } from '../components/PhoneInput';

export default function RegisterScreen() {
  const router = useRouter();
  const [name,            setName]            = useState('');
  const [email,           setEmail]           = useState('');
  const [phone,           setPhone]           = useState('');
  const [phoneCountry,    setPhoneCountry]    = useState<Country>(LATAM_COUNTRIES[0]);
  const [password,        setPassword]        = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading,         setLoading]         = useState(false);
  const [googleLoading,   setGoogleLoading]   = useState(false);
  const [showVerification, setShowVerification] = useState(false);

  async function handleRegister() {
    if (!name || !email || !password || !confirmPassword) {
      Alert.alert('Faltan datos', 'Por favor completa todos los campos obligatorios.');
      return;
    }
    if (password !== confirmPassword) {
      Alert.alert('Error', 'Las contraseñas no coinciden.');
      return;
    }
    if (password.length < 6) {
      Alert.alert('Contraseña corta', 'La contraseña debe tener al menos 6 caracteres.');
      return;
    }

    setLoading(true);

    const { data: authData, error: authError } = await supabase.auth.signUp({ email, password });

    if (authError) {
      setLoading(false);
      const msg = authError.message.toLowerCase();
      if (msg.includes('already registered') || msg.includes('already been registered')) {
        Alert.alert(
          'Email ya registrado',
          'Este correo ya tiene una cuenta activa.',
          [
            { text: 'Cancelar', style: 'cancel' },
            { text: 'Iniciar sesión', onPress: () => router.back() },
          ]
        );
      } else if (msg.includes('invalid email')) {
        Alert.alert('Email inválido', 'Introduce un correo electrónico válido.');
      } else {
        Alert.alert('Error al registrarse', authError.message);
      }
      return;
    }

    // Guardar perfil en public.users
    if (authData.user) {
      const fullPhone = phone.trim() ? `${phoneCountry.code}${phone.trim()}` : null;
      await supabase.from('users').upsert([
        {
          id:        authData.user.id,
          email:     email.toLowerCase().trim(),
          full_name: name.trim(),
          ...(fullPhone && { phone: fullPhone }),
        },
      ]);
    }

    setLoading(false);

    // Sin sesión = Supabase requiere confirmación de email
    if (!authData.session) {
      setShowVerification(true);
      return;
    }

    // Con sesión = acceso automático (confirmación desactivada)
    // El listener de auth en _layout.tsx redirigirá al hub
  }

  async function handleGoogle() {
    setGoogleLoading(true);
    const { error } = await signInWithGoogle();
    if (error) Alert.alert('Error', error);
    setGoogleLoading(false);
  }

  // ── Pantalla de verificación de email ──────────────────────────────────────
  if (showVerification) {
    return (
      <View className="flex-1 bg-uc-bg items-center justify-center px-8">
        <View className="w-24 h-24 bg-uc-gold/10 rounded-full items-center justify-center mb-8 border border-uc-gold/20">
          <Ionicons name="mail-outline" size={42} color="#C5A880" />
        </View>
        <Text className="text-white text-3xl font-black mb-3 text-center">Revisa tu email</Text>
        <Text className="text-[#888888] text-base text-center leading-7 mb-2">
          Hemos enviado un enlace de activación a
        </Text>
        <Text className="text-uc-gold font-bold text-base text-center mb-8">{email}</Text>
        <Text className="text-[#666666] text-sm text-center leading-6 mb-10">
          Haz clic en el enlace del email para confirmar tu cuenta.{'\n'}
          Luego vuelve aquí para iniciar sesión.
        </Text>
        <TouchableOpacity
          onPress={() => router.replace('/')}
          className="bg-uc-gold py-4 rounded-2xl w-full items-center mb-4"
          activeOpacity={0.85}
        >
          <Text className="text-[#111111] font-black text-base">Ir a iniciar sesión</Text>
        </TouchableOpacity>
        <Text className="text-[#444444] text-xs text-center">
          ¿No lo ves? Revisa la carpeta de spam o correo no deseado.
        </Text>
      </View>
    );
  }

  // ── Formulario de registro ─────────────────────────────────────────────────
  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      className="flex-1 bg-uc-bg"
    >
      <ScrollView
        contentContainerStyle={{ flexGrow: 1, justifyContent: 'center', paddingHorizontal: 32, paddingVertical: 40 }}
        keyboardShouldPersistTaps="handled"
      >
        <TouchableOpacity onPress={() => router.back()} className="mb-8">
          <Text className="text-uc-gold font-medium">← Volver</Text>
        </TouchableOpacity>

        <View className="mb-10">
          <Text className="text-4xl font-bold text-white mb-2">Crear Cuenta</Text>
          <Text className="text-uc-muted text-base">Únete a la mejor red de barberías.</Text>
        </View>

        <View className="space-y-4">
          {/* Nombre */}
          <View className="mb-4">
            <Text className="text-uc-muted font-medium mb-1.5 ml-1">Nombre completo *</Text>
            <TextInput
              className="bg-uc-card text-uc-text px-5 py-4 rounded-2xl border border-[#2A2A2A]"
              placeholder="Ej. Juan Pérez"
              placeholderTextColor="#555555"
              value={name}
              onChangeText={setName}
            />
          </View>

          {/* Email */}
          <View className="mb-4">
            <Text className="text-uc-muted font-medium mb-1.5 ml-1">Correo electrónico *</Text>
            <TextInput
              className="bg-uc-card text-uc-text px-5 py-4 rounded-2xl border border-[#2A2A2A]"
              placeholder="ejemplo@correo.com"
              placeholderTextColor="#555555"
              autoCapitalize="none"
              keyboardType="email-address"
              value={email}
              onChangeText={setEmail}
            />
          </View>

          {/* Teléfono */}
          <View className="mb-4">
            <Text className="text-uc-muted font-medium mb-1.5 ml-1">Teléfono (opcional)</Text>
            <PhoneInput
              value={phone}
              onChangeText={setPhone}
              onChangeCountry={setPhoneCountry}
              placeholder="999 999 999"
            />
          </View>

          {/* Contraseña */}
          <View className="mb-4">
            <Text className="text-uc-muted font-medium mb-1.5 ml-1">Contraseña *</Text>
            <TextInput
              className="bg-uc-card text-uc-text px-5 py-4 rounded-2xl border border-[#2A2A2A]"
              placeholder="Mínimo 6 caracteres"
              placeholderTextColor="#555555"
              secureTextEntry
              value={password}
              onChangeText={setPassword}
            />
          </View>

          {/* Confirmar contraseña */}
          <View className="mb-4">
            <Text className="text-uc-muted font-medium mb-1.5 ml-1">Repite la contraseña *</Text>
            <TextInput
              className="bg-uc-card text-uc-text px-5 py-4 rounded-2xl border border-[#2A2A2A]"
              placeholder="••••••••"
              placeholderTextColor="#555555"
              secureTextEntry
              value={confirmPassword}
              onChangeText={setConfirmPassword}
            />
          </View>

          {/* Botón registrar */}
          <TouchableOpacity
            className={`bg-uc-gold py-4 rounded-2xl items-center mt-4 ${loading ? 'opacity-70' : ''}`}
            onPress={handleRegister}
            disabled={loading}
            activeOpacity={0.85}
          >
            {loading
              ? <ActivityIndicator size="small" color="#111111" />
              : <Text className="text-uc-bg font-black text-base">Registrarme</Text>
            }
          </TouchableOpacity>

          {/* Separador */}
          <View className="flex-row items-center my-6">
            <View className="flex-1 h-[1px] bg-[#2A2A2A]" />
            <Text className="text-[#444444] mx-4 text-sm font-medium">o continúa con</Text>
            <View className="flex-1 h-[1px] bg-[#2A2A2A]" />
          </View>

          {/* Google */}
          <TouchableOpacity
            onPress={handleGoogle}
            disabled={googleLoading}
            activeOpacity={0.85}
            className={`flex-row items-center justify-center bg-[#1A1A1A] border border-[#2A2A2A] py-4 rounded-2xl ${googleLoading ? 'opacity-60' : ''}`}
          >
            {googleLoading ? (
              <ActivityIndicator size="small" color="#C5A880" />
            ) : (
              <>
                <Ionicons name="logo-google" size={20} color="#EA4335" />
                <Text className="text-white font-bold text-base ml-3">Registrarse con Google</Text>
              </>
            )}
          </TouchableOpacity>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
