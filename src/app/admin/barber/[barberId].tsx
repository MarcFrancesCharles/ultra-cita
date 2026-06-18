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

const DAYS = ['Domingo','Lunes','Martes','Miércoles','Jueves','Viernes','Sábado'];
const HOURS = Array.from({ length: 24 }, (_, i) => `${String(i).padStart(2,'0')}:00`);

type Schedule = { day_of_week: number; is_working: boolean; start_time: string; end_time: string };

const DEFAULT_SCHEDULE: Schedule[] = DAYS.map((_, i) => ({
  day_of_week: i,
  is_working:  i >= 1 && i <= 6, // Lun-Sáb por defecto
  start_time:  '09:00',
  end_time:    '19:00',
}));

export default function BarberEditorScreen() {
  const { barberId } = useLocalSearchParams<{ barberId: string }>();
  const router = useRouter();
  const isNew = barberId === 'new';

  const [barbershopId, setBarbershopId] = useState<string | null>(null);
  const [name,     setName]     = useState('');
  const [photoUrl, setPhotoUrl] = useState('');
  const [bio,      setBio]      = useState('');
  const [userEmail, setUserEmail] = useState(''); // email para vincular cuenta del barbero
  const [schedule, setSchedule] = useState<Schedule[]>(DEFAULT_SCHEDULE);
  const [loading,  setLoading]  = useState(!isNew);
  const [saving,   setSaving]   = useState(false);
  const [activeDay, setActiveDay] = useState<number | null>(null); // día expandido en editor

  useEffect(() => {
    (async () => {
      const roles = await getUserRoles();
      const adminRole = roles.find(r => r.role === 'admin');
      if (!adminRole) return;
      setBarbershopId(adminRole.barbershop_id);

      if (!isNew) {
        const [barberRes, schedRes] = await Promise.all([
          supabase.from('barbers').select('*').eq('id', barberId).single(),
          supabase.from('barber_schedules').select('*').eq('barber_id', barberId),
        ]);
        if (barberRes.data) {
          setName(barberRes.data.name ?? '');
          setPhotoUrl(barberRes.data.photo_url ?? '');
          setBio(barberRes.data.bio ?? '');
        }
        if (schedRes.data && schedRes.data.length > 0) {
          setSchedule(DEFAULT_SCHEDULE.map(def => {
            const found = schedRes.data.find((s: Schedule) => s.day_of_week === def.day_of_week);
            return found
              ? { ...def, is_working: found.is_working, start_time: found.start_time.slice(0,5), end_time: found.end_time.slice(0,5) }
              : def;
          }));
        }
      }
      setLoading(false);
    })();
  }, []);

  function updateScheduleDay(dayOfWeek: number, patch: Partial<Schedule>) {
    setSchedule(prev => prev.map(s => s.day_of_week === dayOfWeek ? { ...s, ...patch } : s));
  }

  // Vincula una cuenta de usuario al barbero.
  // Retorna: 'ok' | 'not_found' | string (mensaje de error)
  async function linkBarberAccount(
    bId: string,
    bsId: string,
    email: string,
  ): Promise<'ok' | 'not_found' | string> {
    // 1. Buscar usuario por email
    const { data: userData, error: userErr } = await supabase
      .from('users')
      .select('id')
      .eq('email', email.trim().toLowerCase())
      .maybeSingle();

    if (userErr) return `Error buscando usuario: ${userErr.message}`;
    if (!userData) return 'not_found';

    // 2. Actualizar user_id en barbers
    const { error: barberErr } = await supabase
      .from('barbers')
      .update({ user_id: userData.id })
      .eq('id', bId);
    if (barberErr) return `Error actualizando barbero: ${barberErr.message}`;

    // 3. Asignar rol via función SECURITY DEFINER (bypass RLS de forma segura)
    const { error: roleErr } = await supabase.rpc('assign_barber_role', {
      p_barbershop_id: bsId,
      p_barber_user_id: userData.id,
      p_barber_id: bId,
    });

    if (roleErr) return `Error asignando rol: ${roleErr.message}`;

    return 'ok';
  }

  async function handleSave() {
    if (!name.trim()) { Alert.alert('Aviso', 'El nombre es obligatorio.'); return; }
    if (!barbershopId) return;
    setSaving(true);

    let targetBarberId = barberId;
    let linkResult: 'ok' | 'not_found' | string | null = null;

    if (isNew) {
      // Crear barbero
      const { data, error } = await supabase.from('barbers').insert({
        barbershop_id: barbershopId,
        name: name.trim(),
        photo_url: photoUrl.trim() || null,
        bio: bio.trim() || null,
      }).select('id').single();

      if (error || !data) {
        Alert.alert('Error', 'No se pudo crear el barbero.');
        setSaving(false);
        return;
      }
      targetBarberId = data.id;

      // Si se puso email, vincular cuenta del barbero via tabla users
      if (userEmail.trim()) {
        linkResult = await linkBarberAccount(targetBarberId, barbershopId, userEmail);
      }
    } else {
      // Actualizar barbero existente
      await supabase.from('barbers').update({
        name: name.trim(),
        photo_url: photoUrl.trim() || null,
        bio: bio.trim() || null,
      }).eq('id', targetBarberId);

      // Vincular o actualizar cuenta si se introdujo email
      if (userEmail.trim()) {
        linkResult = await linkBarberAccount(targetBarberId, barbershopId!, userEmail);
      }
    }

    // Guardar horarios (upsert por día)
    const scheduleRows = schedule.map(s => ({
      barber_id:   targetBarberId,
      day_of_week: s.day_of_week,
      is_working:  s.is_working,
      start_time:  s.start_time,
      end_time:    s.end_time,
    }));
    await supabase.from('barber_schedules').upsert(scheduleRows, { onConflict: 'barber_id, day_of_week' });

    setSaving(false);

    const alertTitle =
      linkResult === 'ok'        ? '¡Barbero guardado!' :
      linkResult === 'not_found' ? 'Barbero guardado (sin vincular)' :
      linkResult !== null        ? 'Barbero guardado (error de rol)' :
                                   '¡Barbero guardado!';

    const alertMsg =
      linkResult === 'ok'        ? `Cuenta vinculada con ${userEmail.trim()}.\nYa puede acceder al panel de citas.` :
      linkResult === 'not_found' ? `No se encontró ninguna cuenta con:\n${userEmail.trim()}\n\nEl barbero debe registrarse primero en la app.` :
      linkResult !== null        ? `${linkResult}` :
                                   'Barbero guardado correctamente.';

    Alert.alert(alertTitle, alertMsg, [{ text: 'OK', onPress: () => router.back() }]);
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
            <Text className="text-white text-2xl font-black">{isNew ? 'Nuevo Barbero' : 'Editar Barbero'}</Text>
          </View>

          {/* Datos personales */}
          <Text className="text-[#666666] text-xs font-medium tracking-widest uppercase mb-4">Datos personales</Text>

          {[
            { label: 'Nombre *',           value: name,      set: setName,      placeholder: 'Ej. Carlos López' },
            { label: 'URL de foto',        value: photoUrl,  set: setPhotoUrl,  placeholder: 'https://...' },
            { label: 'Bio (opcional)',      value: bio,       set: setBio,       placeholder: 'Especialidad, años de experiencia...' },
          ].map(field => (
            <View key={field.label} className="mb-4">
              <Text className="text-[#888888] text-sm font-medium mb-1.5 ml-1">{field.label}</Text>
              <TextInput
                value={field.value}
                onChangeText={field.set}
                placeholder={field.placeholder}
                placeholderTextColor="#444444"
                className="bg-[#1A1A1A] text-white px-5 py-4 rounded-2xl border border-[#2A2A2A]"
              />
            </View>
          ))}

          {/* Email para vincular cuenta */}
          <View className="mb-8">
            <Text className="text-[#888888] text-sm font-medium mb-1.5 ml-1">Email del barbero (para acceso al panel)</Text>
            <TextInput
              value={userEmail}
              onChangeText={setUserEmail}
              placeholder="correo@ejemplo.com"
              placeholderTextColor="#444444"
              autoCapitalize="none"
              keyboardType="email-address"
              className="bg-[#1A1A1A] text-white px-5 py-4 rounded-2xl border border-[#2A2A2A]"
            />
            <Text className="text-[#444444] text-xs mt-2 ml-1">
              {isNew
                ? 'El barbero debe estar registrado en la app. Si no, dejalo vacio y vincula despues.'
                : 'Introduce el email para vincular o cambiar la cuenta asociada.'}
            </Text>
          </View>

          {/* Horario semanal */}
          <Text className="text-[#666666] text-xs font-medium tracking-widest uppercase mb-4">Horario semanal</Text>

          {schedule.map(s => (
            <View key={s.day_of_week} className="bg-[#1A1A1A] rounded-2xl mb-3 border border-[#2A2A2A] overflow-hidden">
              {/* Fila del día */}
              <TouchableOpacity
                onPress={() => setActiveDay(activeDay === s.day_of_week ? null : s.day_of_week)}
                className="flex-row items-center px-5 py-4"
                activeOpacity={0.8}
              >
                <Text className={`flex-1 font-semibold ${s.is_working ? 'text-white' : 'text-[#555555]'}`}>
                  {DAYS[s.day_of_week]}
                </Text>
                {s.is_working && (
                  <Text className="text-[#888888] text-sm mr-3">
                    {s.start_time} – {s.end_time}
                  </Text>
                )}
                <Switch
                  value={s.is_working}
                  onValueChange={val => updateScheduleDay(s.day_of_week, { is_working: val })}
                  trackColor={{ false: '#2A2A2A', true: '#C5A880' }}
                  thumbColor="#FFFFFF"
                />
              </TouchableOpacity>

              {/* Editor de horas (expandible) */}
              {s.is_working && activeDay === s.day_of_week && (
                <View className="px-5 pb-4 border-t border-[#252525]">
                  <View className="flex-row mt-3">
                    {/* Hora inicio */}
                    <View className="flex-1 mr-3">
                      <Text className="text-[#666666] text-xs mb-2">Entrada</Text>
                      <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                        {HOURS.slice(6, 14).map(h => (
                          <TouchableOpacity
                            key={h}
                            onPress={() => updateScheduleDay(s.day_of_week, { start_time: h })}
                            className={`px-3 py-2 rounded-xl mr-2 ${s.start_time === h ? 'bg-uc-gold' : 'bg-[#222222]'}`}
                          >
                            <Text className={`text-xs font-bold ${s.start_time === h ? 'text-[#111111]' : 'text-[#888888]'}`}>{h}</Text>
                          </TouchableOpacity>
                        ))}
                      </ScrollView>
                    </View>
                  </View>
                  <View className="flex-row mt-3">
                    {/* Hora fin */}
                    <View className="flex-1">
                      <Text className="text-[#666666] text-xs mb-2">Salida</Text>
                      <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                        {HOURS.slice(14, 23).map(h => (
                          <TouchableOpacity
                            key={h}
                            onPress={() => updateScheduleDay(s.day_of_week, { end_time: h })}
                            className={`px-3 py-2 rounded-xl mr-2 ${s.end_time === h ? 'bg-uc-gold' : 'bg-[#222222]'}`}
                          >
                            <Text className={`text-xs font-bold ${s.end_time === h ? 'text-[#111111]' : 'text-[#888888]'}`}>{h}</Text>
                          </TouchableOpacity>
                        ))}
                      </ScrollView>
                    </View>
                  </View>
                </View>
              )}
            </View>
          ))}

          {/* Guardar */}
          <TouchableOpacity
            onPress={handleSave}
            disabled={saving}
            activeOpacity={0.85}
            className={`w-full py-5 rounded-[20px] items-center mt-6 flex-row justify-center ${saving ? 'bg-uc-gold/60' : 'bg-uc-gold'}`}
          >
            {saving
              ? <ActivityIndicator size="small" color="#111111" />
              : <>
                  <Ionicons name="checkmark-circle" size={20} color="#111111" />
                  <Text className="text-[#111111] font-black text-base ml-2">Guardar Barbero</Text>
                </>
            }
          </TouchableOpacity>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
