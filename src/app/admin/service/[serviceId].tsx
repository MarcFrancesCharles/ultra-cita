import { useEffect, useState } from 'react';
import {
  View, Text, TextInput, TouchableOpacity, ScrollView,
  ActivityIndicator, Alert, Platform, Switch,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { supabase } from '@/lib/supabase';
import { getUserRoles } from '@/lib/roles';

const DURATIONS = [15, 20, 30, 45, 60, 75, 90, 120];

export default function ServiceEditorScreen() {
  const { serviceId } = useLocalSearchParams<{ serviceId: string }>();
  const router = useRouter();
  const isNew = serviceId === 'new';

  const [barbershopId, setBarbershopId] = useState<string | null>(null);
  const [name,         setName]         = useState('');
  const [description,  setDescription]  = useState('');
  const [price,        setPrice]        = useState('');
  const [duration,     setDuration]     = useState(30);
  const [isActive,     setIsActive]     = useState(true);
  const [loading,      setLoading]      = useState(!isNew);
  const [saving,       setSaving]       = useState(false);

  useEffect(() => {
    (async () => {
      const roles = await getUserRoles();
      const adminRole = roles.find(r => r.role === 'admin');
      if (!adminRole) return;
      setBarbershopId(adminRole.barbershop_id);

      if (!isNew) {
        const { data } = await supabase
          .from('services')
          .select('*')
          .eq('id', serviceId)
          .single();
        if (data) {
          setName(data.name ?? '');
          setDescription(data.description ?? '');
          setPrice(String(data.price ?? ''));
          setDuration(data.duration_minutes ?? 30);
          setIsActive(data.is_active ?? true);
        }
      }
      setLoading(false);
    })();
  }, []);

  async function handleSave() {
    if (!name.trim())  { Alert.alert('Aviso', 'El nombre es obligatorio.'); return; }
    const priceNum = parseFloat(price.replace(',', '.'));
    if (isNaN(priceNum) || priceNum < 0) { Alert.alert('Aviso', 'Introduce un precio válido.'); return; }
    if (!barbershopId) return;

    setSaving(true);

    const payload = {
      barbershop_id:    barbershopId,
      name:             name.trim(),
      description:      description.trim() || null,
      price:            priceNum,
      duration_minutes: duration,
      is_active:        isActive,
    };

    const { error } = isNew
      ? await supabase.from('services').insert(payload)
      : await supabase.from('services').update(payload).eq('id', serviceId);

    setSaving(false);

    if (error) {
      Alert.alert('Error', error.message);
      return;
    }

    router.back(); // vuelve inmediatamente; services.tsx recargará con useFocusEffect
  }

  if (loading) {
    return <View className="flex-1 bg-uc-bg items-center justify-center"><ActivityIndicator size="large" color="#C5A880" /></View>;
  }

  return (
    <SafeAreaView className="flex-1 bg-uc-bg">
      <ScrollView contentContainerStyle={{ paddingBottom: 60 }}>
        <View className={`px-6 ${Platform.OS === 'android' ? 'pt-6' : 'pt-2'}`}>

          {/* Header */}
          <View className="flex-row items-center mb-8 mt-2">
            <TouchableOpacity onPress={() => router.back()} className="w-12 h-12 bg-[#1A1A1A] rounded-full items-center justify-center border border-[#2A2A2A] mr-4">
              <Ionicons name="arrow-back" size={22} color="#FFFFFF" />
            </TouchableOpacity>
            <Text className="text-white text-2xl font-black">{isNew ? 'Nuevo Servicio' : 'Editar Servicio'}</Text>
          </View>

          {/* Nombre */}
          <Text className="text-[#666666] text-xs font-medium tracking-widest uppercase mb-3">Nombre del servicio *</Text>
          <TextInput
            value={name}
            onChangeText={setName}
            placeholder="Ej. Corte de cabello"
            placeholderTextColor="#444444"
            className="bg-[#1A1A1A] text-white px-5 py-4 rounded-2xl border border-[#2A2A2A] mb-6"
          />

          {/* Descripción */}
          <Text className="text-[#666666] text-xs font-medium tracking-widest uppercase mb-3">Descripción (opcional)</Text>
          <TextInput
            value={description}
            onChangeText={setDescription}
            placeholder="Detalles del servicio..."
            placeholderTextColor="#444444"
            multiline
            numberOfLines={3}
            className="bg-[#1A1A1A] text-white px-5 py-4 rounded-2xl border border-[#2A2A2A] mb-6 h-24"
            style={{ textAlignVertical: 'top' }}
          />

          {/* Precio */}
          <Text className="text-[#666666] text-xs font-medium tracking-widest uppercase mb-3">Precio (€) *</Text>
          <TextInput
            value={price}
            onChangeText={setPrice}
            placeholder="Ej. 15"
            placeholderTextColor="#444444"
            keyboardType="decimal-pad"
            className="bg-[#1A1A1A] text-white px-5 py-4 rounded-2xl border border-[#2A2A2A] mb-6"
          />

          {/* Duración */}
          <Text className="text-[#666666] text-xs font-medium tracking-widest uppercase mb-3">Duración</Text>
          <View className="flex-row flex-wrap mb-6">
            {DURATIONS.map(d => (
              <TouchableOpacity
                key={d}
                onPress={() => setDuration(d)}
                className={`m-1.5 px-4 py-3 rounded-2xl border ${duration === d ? 'bg-uc-gold/10 border-uc-gold' : 'bg-[#1A1A1A] border-[#2A2A2A]'}`}
              >
                <Text className={`font-bold text-sm ${duration === d ? 'text-uc-gold' : 'text-[#888888]'}`}>
                  {d < 60 ? `${d} min` : `${d / 60}h${d % 60 > 0 ? ` ${d % 60}m` : ''}`}
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          {/* Activo */}
          {!isNew && (
            <View className="bg-[#1A1A1A] rounded-2xl px-5 py-4 border border-[#2A2A2A] flex-row items-center justify-between mb-8">
              <View>
                <Text className="text-white font-semibold">Servicio activo</Text>
                <Text className="text-[#666666] text-xs mt-0.5">Visible para reservas</Text>
              </View>
              <Switch
                value={isActive}
                onValueChange={setIsActive}
                trackColor={{ false: '#2A2A2A', true: '#C5A880' }}
                thumbColor="#FFFFFF"
              />
            </View>
          )}

          {/* Guardar */}
          <TouchableOpacity
            onPress={handleSave}
            disabled={saving}
            activeOpacity={0.85}
            className={`w-full py-5 rounded-[20px] items-center flex-row justify-center ${saving ? 'bg-uc-gold/60' : 'bg-uc-gold'}`}
          >
            {saving
              ? <ActivityIndicator size="small" color="#111111" />
              : <>
                  <Ionicons name="checkmark-circle" size={20} color="#111111" />
                  <Text className="text-[#111111] font-black text-base ml-2">Guardar Servicio</Text>
                </>
            }
          </TouchableOpacity>

        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
