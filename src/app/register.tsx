import { useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, Alert, KeyboardAvoidingView, Platform, ScrollView } from 'react-native';
import { useRouter } from 'expo-router';
import { supabase } from '../lib/supabase';

export default function RegisterScreen() {
  const router = useRouter();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading, setLoading] = useState(false);

  async function handleRegister() {
    if (!name || !email || !password || !confirmPassword) {
      Alert.alert('Faltan datos', 'Por favor completa todos los campos.');
      return;
    }

    if (password !== confirmPassword) {
      Alert.alert('Error', 'Las contraseñas no coinciden.');
      return;
    }

    if (password.length < 6) {
      Alert.alert('Error', 'La contraseña debe tener al menos 6 caracteres.');
      return;
    }

    setLoading(true);

    // 1. Crear autenticación
    const { data: authData, error: authError } = await supabase.auth.signUp({ email, password });

    if (authError) {
      Alert.alert('Error al registrarse', authError.message);
      setLoading(false);
      return;
    }

    // 2. Guardar el nombre en nuestra base de datos (public.users)
    if (authData.user) {
      await supabase.from('users').insert([
        { id: authData.user.id, email: email, full_name: name }
      ]);
    }

    setLoading(false);
    // Como el inicio de sesión es automático, el router nos mandará al Hub instantáneamente
  }

  return (
    <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} className="flex-1 bg-uc-bg">
      <ScrollView contentContainerStyle={{ flexGrow: 1, justifyContent: 'center', paddingHorizontal: 32, paddingVertical: 40 }}>
        
        <TouchableOpacity onPress={() => router.back()} className="mb-8">
          <Text className="text-uc-gold font-medium">← Volver</Text>
        </TouchableOpacity>

        <View className="mb-10">
          <Text className="text-4xl font-bold text-white mb-2">Crear Cuenta</Text>
          <Text className="text-uc-muted text-base">Únete a la mejor red de barberías.</Text>
        </View>

        <View className="space-y-4">
          <View>
            <Text className="text-uc-muted font-medium mb-1.5 ml-1">Nombre completo</Text>
            <TextInput
              className="bg-uc-card text-uc-text px-5 py-4 rounded-2xl border border-[#2A2A2A] focus:border-uc-gold"
              placeholder="Ej. Juan Pérez"
              placeholderTextColor="#555555"
              value={name}
              onChangeText={setName}
            />
          </View>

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

          <View>
            <Text className="text-uc-muted font-medium mb-1.5 ml-1">Repite la contraseña</Text>
            <TextInput
              className="bg-uc-card text-uc-text px-5 py-4 rounded-2xl border border-[#2A2A2A] focus:border-uc-gold"
              placeholder="••••••••"
              placeholderTextColor="#555555"
              secureTextEntry
              value={confirmPassword}
              onChangeText={setConfirmPassword}
            />
          </View>

          <TouchableOpacity 
            className={`bg-uc-gold py-4 rounded-2xl items-center shadow-lg mt-8 ${loading ? 'opacity-70' : ''}`}
            onPress={handleRegister}
            disabled={loading}
          >
            <Text className="text-uc-bg font-bold text-lg">{loading ? 'Procesando...' : 'Registrarme'}</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}