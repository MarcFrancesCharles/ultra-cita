import { useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, Alert, KeyboardAvoidingView, Platform } from 'react-native';
import { Link } from 'expo-router';
import { supabase } from '../lib/supabase';

export default function LoginScreen() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);

  async function handleLogin() {
    if (!email || !password) {
      Alert.alert('Aviso', 'Por favor, rellena todos los campos.');
      return;
    }

    setLoading(true);
    const { error } = await supabase.auth.signInWithPassword({ email, password });

    if (error) {
      Alert.alert('Error de acceso', 'El correo o la contraseña son incorrectos.');
    }
    setLoading(false);
  }

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} className="flex-1 bg-uc-bg px-8 justify-center">
      <View className="mb-12">
        <Text className="text-4xl font-black text-uc-gold text-center tracking-widest mb-2">ULTRA CITA</Text>
        <Text className="text-uc-muted text-center text-lg">Tu estilo. Tu momento.</Text>
      </View>

      <View className="space-y-5">
        <View>
          <Text className="text-uc-muted font-medium mb-1.5 ml-1">Correo electrónico</Text>
          <TextInput
            className="bg-uc-card text-uc-text px-5 py-4 rounded-2xl border border-[#2A2A2A] focus:border-uc-gold"
            placeholder="ejemplo@correo.com"
            placeholderTextColor="#555555"
            autoCapitalize="none"
            keyboardType="email-address"
            value={email}
            onChangeText={setEmail}
          />
        </View>

        <View>
          <Text className="text-uc-muted font-medium mb-1.5 ml-1">Contraseña</Text>
          <TextInput
            className="bg-uc-card text-uc-text px-5 py-4 rounded-2xl border border-[#2A2A2A] focus:border-uc-gold"
            placeholder="••••••••"
            placeholderTextColor="#555555"
            secureTextEntry
            value={password}
            onChangeText={setPassword}
          />
        </View>

        <TouchableOpacity 
          className={`bg-uc-gold py-4 rounded-2xl items-center shadow-lg mt-4 ${loading ? 'opacity-70' : ''}`}
          onPress={handleLogin}
          disabled={loading}
        >
          <Text className="text-uc-bg font-bold text-lg">{loading ? 'Verificando...' : 'Iniciar Sesión'}</Text>
        </TouchableOpacity>
      </View>

      <View className="mt-10 flex-row justify-center">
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