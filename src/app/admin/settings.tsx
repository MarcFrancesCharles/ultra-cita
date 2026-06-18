import { useEffect, useState } from 'react';
import {
  View, Text, TextInput, TouchableOpacity, ScrollView,
  ActivityIndicator, Alert, Platform,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { supabase } from '@/lib/supabase';
import { getUserRoles } from '@/lib/roles';

export default function AdminSettingsScreen() {
  const router = useRouter();

  const [barbershopId, setBarbershopId] = useState<string | null>(null);
  const [name,         setName]         = useState('');
  const [description,  setDescription]  = useState('');
  const [address,      setAddress]      = useState('');
  const [phone,        setPhone]        = useState('');
  const [photoUrl,     setPhotoUrl]     = useState('');
  const [latitude,     setLatitude]     = useState('');
  const [longitude,    setLongitude]    = useState('');
  const [loading,      setLoading]      = useState(true);
  const [saving,       setSaving]       = useState(false);

  useEffect(() => {
    (async () => {
      const roles = await getUserRoles();
      const adminRole = roles.find(r => r.role === 'admin');
      if (!adminRole) { router.replace('/hub'); return; }
      const bsId = adminRole.barbershop_id;
      setBarbershopId(bsId);

      const { data } = await supabase
        .from('barbershops')
        .select('name, description, address, phone, photo_url, latitude, longitude')
        .eq('id', bsId)
        .single();

      if (data) {
        setName(data.name ?? '');
        setDescription(data.description ?? '');
        setAddress(data.address ?? '');
        setPhone(data.phone ?? '');
        setPhotoUrl(data.photo_url ?? '');
        setLatitude(data.latitude != null ? String(data.latitude) : '');
        setLongitude(data.longitude != null ? String(data.longitude) : '');
      }
      setLoading(false);
    })();
  }, []);

  async function handleSave() {
    if (!name.trim())    { Alert.alert('Aviso', 'El nombre es obligatorio.'); return; }
    if (!address.trim()) { Alert.alert('Aviso', 'La dirección es obligatoria.'); return; }
    if (!barbershopId) return;

    setSaving(true);

    const lat = latitude.trim() ? parseFloat(latitude.trim()) : null;
    const lon = longitude.trim() ? parseFloat(longitude.trim()) : null;

    const { error } = await supabase
      .from('barbershops')
      .update({
        name:        name.trim(),
        description: description.trim() || null,
        address:     address.trim(),
        phone:       phone.trim() || null,
        photo_url:   photoUrl.trim() || null,
        latitude:    lat,
        longitude:   lon,
      })
      .eq('id', barbershopId);

    setSaving(false);

    if (error) {
      Alert.alert('Error', error.message);
      return;
    }

    Alert.alert('¡Guardado!', 'Los datos de tu barbería han sido actualizados.', [
      { text: 'OK', onPress: () => router.back() },
    ]);
  }

  if (loading) {
    return <View className="flex-1 bg-uc-bg items-center justify-center"><ActivityIndicator size="large" color="#C5A880" /></View>;
  }

  const fields = [
    { label: 'Nombre *',       value: name,        set: setName,        placeholder: 'Nombre de la barbería',    multi: false, keyboard: 'default' as const },
    { label: 'Descripción',    value: description,  set: setDescription, placeholder: 'Especialidad, estilo...', multi: true,  keyboard: 'default' as const },
    { label: 'Dirección *',    value: address,      set: setAddress,     placeholder: 'Calle, número, ciudad',    multi: false, keyboard: 'default' as const },
    { label: 'Teléfono',       value: phone,        set: setPhone,       placeholder: '+51 999 999 999',         multi: false, keyboard: 'phone-pad' as const },
    { label: 'URL de la foto', value: photoUrl,     set: setPhotoUrl,    placeholder: 'https://...',             multi: false, keyboard: 'url' as const },
    { label: 'Latitud GPS',    value: latitude,     set: setLatitude,    placeholder: 'Ej: -12.0464',           multi: false, keyboard: 'numbers-and-punctuation' as const },
    { label: 'Longitud GPS',   value: longitude,    set: setLongitude,   placeholder: 'Ej: -77.0428',           multi: false, keyboard: 'numbers-and-punctuation' as const },
  ];

  return (
    <SafeAreaView className="flex-1 bg-uc-bg">
      <ScrollView contentContainerStyle={{ paddingBottom: 60 }}>
        <View className={`px-6 ${Platform.OS === 'android' ? 'pt-6' : 'pt-2'}`}>

          {/* Header */}
          <View className="flex-row items-center mb-8 mt-2">
            <TouchableOpacity onPress={() => router.back()} className="w-12 h-12 bg-[#1A1A1A] rounded-full items-center justify-center border border-[#2A2A2A] mr-4">
              <Ionicons name="arrow-back" size={22} color="#FFFFFF" />
            </TouchableOpacity>
            <View className="flex-1">
              <Text className="text-[#888888] text-xs tracking-widest uppercase">Admin</Text>
              <Text className="text-white text-2xl font-black">Mi Barbería</Text>
            </View>
            <View className="w-12 h-12 bg-uc-gold/10 rounded-full items-center justify-center border border-uc-gold/20">
              <Ionicons name="storefront-outline" size={22} color="#C5A880" />
            </View>
          </View>

          {fields.map(f => (
            <View key={f.label} className="mb-5">
              <Text className="text-[#888888] text-sm font-medium mb-1.5 ml-1">{f.label}</Text>
              <TextInput
                value={f.value}
                onChangeText={f.set}
                placeholder={f.placeholder}
                placeholderTextColor="#444444"
                keyboardType={f.keyboard}
                autoCapitalize={f.keyboard === 'url' || f.keyboard === 'phone-pad' ? 'none' : 'sentences'}
                multiline={f.multi}
                numberOfLines={f.multi ? 3 : 1}
                className={`bg-[#1A1A1A] text-white px-5 py-4 rounded-2xl border border-[#2A2A2A] ${f.multi ? 'h-24' : ''}`}
                style={f.multi ? { textAlignVertical: 'top' } : {}}
              />
            </View>
          ))}

          <View className="bg-[#1A1A1A] rounded-2xl p-4 border border-[#2A2A2A] flex-row items-start mb-8 mt-2">
            <Ionicons name="information-circle-outline" size={18} color="#666666" />
            <Text className="text-[#666666] text-xs ml-2 flex-1 leading-5">
              Para gestionar tu suscripción (cancelar, cambiar tarjeta), contacta con soporte o accede al portal de Stripe.
            </Text>
          </View>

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
                  <Text className="text-[#111111] font-black text-base ml-2">Guardar cambios</Text>
                </>
            }
          </TouchableOpacity>

        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
