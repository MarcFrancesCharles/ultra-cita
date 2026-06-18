import { useState } from 'react';
import {
  View, Text, TextInput, TouchableOpacity, ScrollView,
  ActivityIndicator, Alert, Platform, KeyboardAvoidingView,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { supabase } from '@/lib/supabase';

type Step = 1 | 2 | 3 | 4;

const STEPS = [
  { label: 'Tu barbería',  icon: 'cut-outline'      as const },
  { label: 'Contacto',     icon: 'call-outline'     as const },
  { label: 'Foto',         icon: 'image-outline'    as const },
  { label: 'Suscripción',  icon: 'card-outline'     as const },
];

export default function BecomeBarbershopScreen() {
  const router = useRouter();

  const [step, setStep]             = useState<Step>(1);
  const [saving, setSaving]         = useState(false);

  // Campos del formulario
  const [name,        setName]        = useState('');
  const [description, setDescription] = useState('');
  const [address,     setAddress]     = useState('');
  const [phone,       setPhone]       = useState('');
  const [email,       setEmail]       = useState('');
  const [photoUrl,    setPhotoUrl]    = useState('');

  function validateStep(): boolean {
    if (step === 1) {
      if (!name.trim())        { Alert.alert('Aviso', 'El nombre de la barbería es obligatorio.'); return false; }
      if (!description.trim()) { Alert.alert('Aviso', 'Añade una descripción breve.'); return false; }
      if (!address.trim())     { Alert.alert('Aviso', 'La dirección es obligatoria.'); return false; }
    }
    if (step === 2) {
      if (!phone.trim())       { Alert.alert('Aviso', 'El teléfono es obligatorio.'); return false; }
      if (!email.trim() || !email.includes('@')) { Alert.alert('Aviso', 'Introduce un email válido.'); return false; }
    }
    return true;
  }

  function nextStep() {
    if (!validateStep()) return;
    setStep(prev => (prev < 4 ? (prev + 1) as Step : prev));
  }

  function prevStep() {
    setStep(prev => (prev > 1 ? (prev - 1) as Step : prev));
  }

  async function handleSubscribe() {
    setSaving(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) { Alert.alert('Error', 'Sesión expirada.'); setSaving(false); return; }

      // 1. Crear la barbería en la BD (inactiva hasta que confirme pago)
      const { data: barbershop, error: bsError } = await supabase
        .from('barbershops')
        .insert({
          owner_id:            user.id,
          name:                name.trim(),
          description:         description.trim(),
          address:             address.trim(),
          phone:               phone.trim(),
          owner_email:         email.trim().toLowerCase(),
          photo_url:           photoUrl.trim() || null,
          is_active:           false,
          subscription_status: 'pending',
        })
        .select('id')
        .single();

      if (bsError || !barbershop) {
        Alert.alert('Error', 'No se pudo crear la barbería. ' + (bsError?.message ?? ''));
        setSaving(false);
        return;
      }

      // 2. Asignar al creador como admin de la barbería
      await supabase.from('barbershop_roles').insert({
        barbershop_id: barbershop.id,
        user_id:       user.id,
        role:          'admin',
      });

      // 3. Llamar a la Edge Function para crear la sesión de Stripe Checkout
      const { data: sessionData, error: sessionError } = await supabase.functions.invoke(
        'create-checkout-session',
        {
          body: {
            barbershop_id:   barbershop.id,
            barbershop_name: name.trim(),
            email:           email.trim().toLowerCase(),
          },
        }
      );

      if (sessionError || !sessionData?.url) {
        Alert.alert('Error', 'No se pudo iniciar el pago. Inténtalo de nuevo.');
        // Limpiar la barbería creada para no dejar datos huérfanos
        await supabase.from('barbershops').delete().eq('id', barbershop.id);
        setSaving(false);
        return;
      }

      // 4. Abrir Stripe Checkout en el navegador
      const result = await WebBrowser.openAuthSessionAsync(
        sessionData.url,
        'ultracita://subscription/result',
      );

      setSaving(false);

      if (result.type === 'success') {
        const url = result.url;
        if (url.includes('status=success')) {
          router.replace('/subscription/result?status=success' as any);
        } else {
          router.replace('/subscription/result?status=cancel' as any);
        }
      }

    } catch (err: any) {
      Alert.alert('Error inesperado', err.message ?? 'Algo salió mal.');
      setSaving(false);
    }
  }

  // ── Render steps ─────────────────────────────────────────────────────────────
  return (
    <SafeAreaView className="flex-1 bg-uc-bg">
      <KeyboardAvoidingView
        className="flex-1"
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      >
        <ScrollView contentContainerStyle={{ paddingBottom: 60 }} keyboardShouldPersistTaps="handled">
          <View className={`px-6 ${Platform.OS === 'android' ? 'pt-6' : 'pt-2'}`}>

            {/* Header */}
            <View className="flex-row items-center mb-8 mt-2">
              <TouchableOpacity
                onPress={() => step === 1 ? router.back() : prevStep()}
                className="w-12 h-12 bg-[#1A1A1A] rounded-full items-center justify-center border border-[#2A2A2A] mr-4"
              >
                <Ionicons name="arrow-back" size={22} color="#FFFFFF" />
              </TouchableOpacity>
              <View className="flex-1">
                <Text className="text-[#888888] text-xs tracking-widest uppercase">Paso {step} de 4</Text>
                <Text className="text-white text-2xl font-black">{STEPS[step - 1].label}</Text>
              </View>
              <View className="w-12 h-12 bg-uc-gold/10 rounded-full items-center justify-center border border-uc-gold/20">
                <Ionicons name={STEPS[step - 1].icon} size={22} color="#C5A880" />
              </View>
            </View>

            {/* Indicador de progreso */}
            <View className="flex-row mb-8">
              {STEPS.map((_, i) => (
                <View
                  key={i}
                  className={`h-1 flex-1 rounded-full mr-1 ${i < step ? 'bg-uc-gold' : 'bg-[#2A2A2A]'}`}
                />
              ))}
            </View>

            {/* ── PASO 1: Info barbería ── */}
            {step === 1 && (
              <View>
                <Text className="text-[#666666] text-xs font-medium tracking-widest uppercase mb-4">Información general</Text>

                {[
                  { label: 'Nombre de la barbería *', value: name, set: setName, placeholder: 'Ej. Barber King' },
                  { label: 'Descripción *', value: description, set: setDescription, placeholder: 'Especialidad, estilo, ambiente...' },
                  { label: 'Dirección *', value: address, set: setAddress, placeholder: 'Calle, número, ciudad' },
                ].map(f => (
                  <View key={f.label} className="mb-5">
                    <Text className="text-[#888888] text-sm font-medium mb-2 ml-1">{f.label}</Text>
                    <TextInput
                      value={f.value}
                      onChangeText={f.set}
                      placeholder={f.placeholder}
                      placeholderTextColor="#444444"
                      multiline={f.label.includes('Descripción')}
                      numberOfLines={f.label.includes('Descripción') ? 3 : 1}
                      className={`bg-[#1A1A1A] text-white px-5 py-4 rounded-2xl border border-[#2A2A2A] ${f.label.includes('Descripción') ? 'h-24' : ''}`}
                      style={f.label.includes('Descripción') ? { textAlignVertical: 'top' } : {}}
                    />
                  </View>
                ))}
              </View>
            )}

            {/* ── PASO 2: Contacto ── */}
            {step === 2 && (
              <View>
                <Text className="text-[#666666] text-xs font-medium tracking-widest uppercase mb-4">Datos de contacto</Text>

                {[
                  { label: 'Teléfono *',      value: phone, set: setPhone, placeholder: '+34 600 000 000', keyboard: 'phone-pad' as const, cap: 'none' as const },
                  { label: 'Email de contacto *', value: email, set: setEmail, placeholder: 'contacto@mibarberia.com', keyboard: 'email-address' as const, cap: 'none' as const },
                ].map(f => (
                  <View key={f.label} className="mb-5">
                    <Text className="text-[#888888] text-sm font-medium mb-2 ml-1">{f.label}</Text>
                    <TextInput
                      value={f.value}
                      onChangeText={f.set}
                      placeholder={f.placeholder}
                      placeholderTextColor="#444444"
                      keyboardType={f.keyboard}
                      autoCapitalize={f.cap}
                      className="bg-[#1A1A1A] text-white px-5 py-4 rounded-2xl border border-[#2A2A2A]"
                    />
                  </View>
                ))}

                <View className="bg-[#1A1A1A] rounded-2xl p-4 border border-[#2A2A2A] flex-row items-start mt-2">
                  <Ionicons name="information-circle-outline" size={18} color="#666666" />
                  <Text className="text-[#666666] text-xs ml-2 flex-1 leading-5">
                    Este email será el que vean los clientes y el que Stripe usará para las facturas de tu suscripción.
                  </Text>
                </View>
              </View>
            )}

            {/* ── PASO 3: Foto ── */}
            {step === 3 && (
              <View>
                <Text className="text-[#666666] text-xs font-medium tracking-widest uppercase mb-4">Foto de la barbería</Text>

                <View className="mb-5">
                  <Text className="text-[#888888] text-sm font-medium mb-2 ml-1">URL de la foto (opcional)</Text>
                  <TextInput
                    value={photoUrl}
                    onChangeText={setPhotoUrl}
                    placeholder="https://tuservidor.com/foto.jpg"
                    placeholderTextColor="#444444"
                    autoCapitalize="none"
                    keyboardType="url"
                    className="bg-[#1A1A1A] text-white px-5 py-4 rounded-2xl border border-[#2A2A2A]"
                  />
                </View>

                <View className="bg-[#1A1A1A] rounded-2xl p-4 border border-[#2A2A2A] flex-row items-start mb-4">
                  <Ionicons name="bulb-outline" size={18} color="#C5A880" />
                  <Text className="text-[#888888] text-xs ml-2 flex-1 leading-5">
                    Puedes subir la foto a un servicio gratuito como Imgur o Cloudinary y pegar aquí el enlace directo.
                    También puedes añadirla más adelante desde el panel de admin.
                  </Text>
                </View>

                {/* Preview */}
                {!!photoUrl && (
                  <View className="bg-[#1A1A1A] rounded-3xl h-48 border border-[#2A2A2A] overflow-hidden items-center justify-center">
                    <Ionicons name="image-outline" size={40} color="#333333" />
                    <Text className="text-[#444444] text-xs mt-2">Vista previa cuando guardes</Text>
                  </View>
                )}
              </View>
            )}

            {/* ── PASO 4: Plan y suscripción ── */}
            {step === 4 && (
              <View>
                {/* Resumen de la barbería */}
                <Text className="text-[#666666] text-xs font-medium tracking-widest uppercase mb-4">Resumen</Text>
                <View className="bg-[#1A1A1A] rounded-3xl p-5 border border-[#2A2A2A] mb-6">
                  {[
                    { label: 'Nombre',    value: name },
                    { label: 'Dirección', value: address },
                    { label: 'Teléfono', value: phone },
                    { label: 'Email',    value: email },
                  ].map(r => (
                    <View key={r.label} className="flex-row justify-between mb-3">
                      <Text className="text-[#666666] text-sm">{r.label}</Text>
                      <Text className="text-white text-sm font-medium flex-1 text-right ml-4" numberOfLines={1}>{r.value}</Text>
                    </View>
                  ))}
                </View>

                {/* Plan */}
                <Text className="text-[#666666] text-xs font-medium tracking-widest uppercase mb-4">Tu plan</Text>
                <View className="bg-[#1A1A1A] rounded-3xl p-6 border border-uc-gold/40 mb-6">
                  <View className="flex-row items-center justify-between mb-4">
                    <Text className="text-white text-lg font-black">Ultra Cita Pro</Text>
                    <View className="bg-uc-gold/10 px-3 py-1 rounded-full border border-uc-gold/30">
                      <Text className="text-uc-gold text-xs font-bold">30 DÍAS GRATIS</Text>
                    </View>
                  </View>

                  {[
                    '✓  Reservas ilimitadas',
                    '✓  Panel de administración completo',
                    '✓  Gestión de barberos y horarios',
                    '✓  Notificaciones push a clientes',
                    '✓  Estadísticas y reportes',
                    '✓  Soporte prioritario',
                  ].map(f => (
                    <Text key={f} className="text-[#AAAAAA] text-sm mb-2">{f}</Text>
                  ))}

                  <View className="w-full h-px bg-[#2A2A2A] my-4" />

                  <View className="flex-row items-end">
                    <Text className="text-white text-4xl font-black">30€</Text>
                    <Text className="text-[#888888] text-base ml-2 mb-1">/mes</Text>
                  </View>
                  <Text className="text-[#666666] text-xs mt-1">
                    Primer mes completamente gratis. Cancela cuando quieras.
                  </Text>
                </View>

                {/* Garantías */}
                <View className="flex-row mb-8">
                  {[
                    { icon: 'shield-checkmark-outline', text: 'Pago seguro\nvía Stripe' },
                    { icon: 'refresh-outline',          text: 'Cancela en\ncualquier momento' },
                    { icon: 'gift-outline',             text: '1 mes gratis\nsin cargo' },
                  ].map(g => (
                    <View key={g.text} className="flex-1 items-center px-1">
                      <View className="w-10 h-10 bg-[#1A1A1A] rounded-2xl items-center justify-center mb-2 border border-[#2A2A2A]">
                        <Ionicons name={g.icon as any} size={18} color="#C5A880" />
                      </View>
                      <Text className="text-[#666666] text-[10px] text-center leading-4">{g.text}</Text>
                    </View>
                  ))}
                </View>
              </View>
            )}

            {/* ── CTA ── */}
            {step < 4 ? (
              <TouchableOpacity
                onPress={nextStep}
                activeOpacity={0.85}
                className="w-full py-5 rounded-[20px] bg-uc-gold items-center flex-row justify-center mt-4"
              >
                <Text className="text-[#111111] font-black text-base">Continuar</Text>
                <Ionicons name="arrow-forward" size={20} color="#111111" style={{ marginLeft: 8 }} />
              </TouchableOpacity>
            ) : (
              <TouchableOpacity
                onPress={handleSubscribe}
                disabled={saving}
                activeOpacity={0.85}
                className={`w-full py-5 rounded-[20px] items-center flex-row justify-center ${saving ? 'bg-uc-gold/60' : 'bg-uc-gold'}`}
              >
                {saving ? (
                  <ActivityIndicator size="small" color="#111111" />
                ) : (
                  <>
                    <Ionicons name="card" size={20} color="#111111" />
                    <Text className="text-[#111111] font-black text-base ml-2">
                      Empezar 30 días gratis
                    </Text>
                  </>
                )}
              </TouchableOpacity>
            )}

          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
