import { useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, Alert } from 'react-native';
import { supabase } from '../lib/supabase';

export default function LoginScreen() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);

  async function signInWithEmail() {
    setLoading(true);
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) Alert.alert('Error al iniciar sesión', error.message);
    setLoading(false);
  }

  async function signUpWithEmail() {
    setLoading(true);
    const { data, error } = await supabase.auth.signUp({ email, password });

    if (error) {
      Alert.alert('Error de registro', error.message);
    } else {
      // Por defecto registramos a todos como clientes. Más adelante haremos el flujo de barberos.
      if (data.user) {
        await supabase.from('users').insert([
          { id: data.user.id, email: data.user.email, role: 'client' }
        ]);
      }
      Alert.alert('¡Registro Exitoso!', 'Ya puedes iniciar sesión.');
    }
    setLoading(false);
  }

  return (
    <View className="flex-1 bg-uc-bg justify-center px-6">
      <View className="items-center mb-12">
        <Text className="text-4xl font-bold text-white tracking-widest">
          ULTRA <Text className="text-uc-gold">CITA</Text>
        </Text>
        <Text className="text-uc-muted mt-2 text-base">Tu estilo. Tu momento.</Text>
      </View>

      <View className="space-y-4">
        <View>
          <Text className="text-uc-muted mb-2 ml-1">Correo electrónico</Text>
          <TextInput
            className="bg-uc-card text-white px-4 py-4 rounded-xl border border-gray-800"
            placeholder="correo@ejemplo.com"
            placeholderTextColor="#555555"
            onChangeText={setEmail}
            value={email}
            autoCapitalize="none"
            keyboardType="email-address"
          />
        </View>
        
        <View className="mt-4">
          <Text className="text-uc-muted mb-2 ml-1">Contraseña</Text>
          <TextInput
            className="bg-uc-card text-white px-4 py-4 rounded-xl border border-gray-800"
            placeholder="••••••••"
            placeholderTextColor="#555555"
            secureTextEntry
            onChangeText={setPassword}
            value={password}
            autoCapitalize="none"
          />
        </View>

        <TouchableOpacity 
          className="bg-uc-gold py-4 rounded-xl items-center mt-8"
          disabled={loading}
          onPress={signInWithEmail}
        >
          <Text className="text-black font-bold text-lg">
            {loading ? 'Cargando...' : 'Iniciar Sesión'}
          </Text>
        </TouchableOpacity>

        <TouchableOpacity 
          className="py-4 items-center mt-2"
          disabled={loading}
          onPress={signUpWithEmail}
        >
          <Text className="text-white font-semibold">
            ¿No tienes cuenta? <Text className="text-uc-gold">Regístrate</Text>
          </Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}