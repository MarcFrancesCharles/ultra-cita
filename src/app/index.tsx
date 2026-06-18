import { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  Alert,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
} from 'react-native';
import { Link } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { supabase } from '../lib/supabase';
import { signInWithGoogle } from '../lib/auth';

export default function LoginScreen() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);

  async function handleLogin() {
    if (!email || !password) {
      Alert.alert('Aviso', 'Por favor, rellena todos los campos.');
      return;
    }
    setLoading(true);
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) Alert.alert('Error de acceso', 'El correo o la contraseña son incorrectos.');
    setLoading(false);
  }

  async function handleGoogle() {
    setGoogleLoading(true);
    const { error } = await signInWithGoogle();
    if (error) Alert.alert('Error', error);
    setGoogleLoading(false);
  }

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      className="flex-1 bg-uc-bg px-8 justify-center"
    >
      {/* Logo */}
      <View className="mb-12">
        <Text className="text-4xl font-black text-uc-gold text-center tracking-widest mb-2">
          ULTRA CITA
        </Text>
        <Text className="text-uc-muted text-center text-lg">Tu estilo. Tu momento.</Text>
      </View>

      {/* Formulario email/password */}
      <View className="mb-6">
        <View className="mb-5">
          <Text className="text-uc-muted font-medium mb-1.5 ml-1">Correo electrónico</Text>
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

        <View className="mb-6">
          <Text className="text-uc-muted font-medium mb-1.5 ml-1">Contraseña</Text>
          <TextInput
            className="bg-uc-card text-uc-text px-5 py-4 rounded-2xl border border-[#2A2A2A]"
            placeholder="••••••••"
            placeholderTextColor="#555555"
            secureTextEntry
            value={password}
            onChangeText={setPassword}
          />
        </View>

        <TouchableOpacity
          className={`bg-uc-gold py-4 rounded-2xl items-center ${loading ? 'opacity-70' : ''}`}
          onPress={handleLogin}
          disabled={loading}
          activeOpacity={0.85}
        >
          {loading
            ? <ActivityIndicator size="small" color="#111111" />
            : <Text className="text-uc-bg font-black text-base">Iniciar Sesión</Text>
          }
        </TouchableOpacity>
      </View>

      {/* Separador */}
      <View className="flex-row items-center mb-6">
        <View className="flex-1 h-[1px] bg-[#2A2A2A]" />
        <Text className="text-[#444444] mx-4 text-sm font-medium">o continúa con</Text>
        <View className="flex-1 h-[1px] bg-[#2A2A2A]" />
      </View>

      {/* Botón Google */}
      <TouchableOpacity
        onPress={handleGoogle}
        disabled={googleLoading}
        activeOpacity={0.85}
        className={`flex-row items-center justify-center bg-[#1A1A1A] border border-[#2A2A2A] py-4 rounded-2xl mb-8 ${googleLoading ? 'opacity-60' : ''}`}
      >
        {googleLoading ? (
          <ActivityIndicator size="small" color="#C5A880" />
        ) : (
          <>
            {/* Google "G" usando Ionicons logo-google */}
            <Ionicons name="logo-google" size={20} color="#EA4335" />
            <Text className="text-white font-bold text-base ml-3">
              Continuar con Google
            </Text>
          </>
        )}
      </TouchableOpacity>

      {/* Link a registro */}
      <View className="flex-row justify-center">
        <Text className="text-uc-muted text-base">¿No tienes cuenta? </Text>
        <Link href="/register" asChild>
          <TouchableOpacity>
            <Text className="text-uc-gold font-bold text-base">Regístrate</Text>
          </TouchableOpacity>
        </Link>
      </View>
    </KeyboardAvoidingView>
  );
}
