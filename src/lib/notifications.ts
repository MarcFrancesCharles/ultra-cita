/**
 * Ultra Cita — Push Notifications helper
 * Requiere: npx expo install expo-notifications expo-device expo-constants
 */
import * as Notifications from 'expo-notifications';
import * as Device from 'expo-device';
import Constants from 'expo-constants';
import { Platform } from 'react-native';
import { supabase } from './supabase';

// ── Comportamiento global de notificaciones ───────────────────────────────────
// Muestra la notificación incluso con la app en primer plano
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: true,
  }),
});

// ── Registro de token push ────────────────────────────────────────────────────
export async function registerPushToken(): Promise<string | null> {
  // Las notificaciones push solo funcionan en dispositivos físicos
  if (!Device.isDevice) return null;

  // Crear canal en Android (obligatorio desde Android 8+)
  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync('ultra-cita', {
      name: 'Ultra Cita',
      importance: Notifications.AndroidImportance.MAX,
      vibrationPattern: [0, 250, 250, 250],
      lightColor: '#C5A880',
      sound: 'default',
    });
  }

  // Solicitar permisos
  const { status: existingStatus } = await Notifications.getPermissionsAsync();
  let finalStatus = existingStatus;

  if (existingStatus !== 'granted') {
    const { status } = await Notifications.requestPermissionsAsync();
    finalStatus = status;
  }

  if (finalStatus !== 'granted') return null;

  // Obtener token push de Expo (necesita projectId del app.json/eas.json)
  const projectId =
    Constants.expoConfig?.extra?.eas?.projectId ??
    Constants.easConfig?.projectId;

  if (!projectId) {
    console.warn('[notifications] projectId no configurado en app.json extra.eas.projectId');
    return null;
  }

  const { data: token } = await Notifications.getExpoPushTokenAsync({ projectId });

  // Persistir el token en Supabase para poder enviar notificaciones server-side
  const { data: { user } } = await supabase.auth.getUser();
  if (user && token) {
    await supabase
      .from('push_tokens')
      .upsert(
        { user_id: user.id, token, platform: Platform.OS },
        { onConflict: 'user_id, platform' }
      );
  }

  return token;
}

// ── Notificación local: confirmación de cita ──────────────────────────────────
export async function scheduleBookingConfirmation(params: {
  serviceName: string;
  barbershopName: string;
  dateLabel: string;
  timeLabel: string;
}) {
  await Notifications.scheduleNotificationAsync({
    content: {
      title: '🗓 ¡Cita Confirmada! ✂️',
      body: `${params.serviceName} en ${params.barbershopName}\n${params.dateLabel} a las ${params.timeLabel}`,
      sound: 'default',
      data: { type: 'booking_confirmed' },
    },
    trigger: null, // Inmediata
  });
}

// ── Notificación local: recordatorio 24h antes ────────────────────────────────
export async function scheduleBookingReminder(params: {
  serviceName: string;
  barbershopName: string;
  dateLabel: string;
  timeLabel: string;
  bookingDate: string; // "2026-06-20"
  bookingTime: string; // "10:00"
}) {
  const [y, m, d] = params.bookingDate.split('-').map(Number);
  const [h, min]  = params.bookingTime.split(':').map(Number);

  const appointmentDate = new Date(y, m - 1, d, h, min, 0);
  const reminderDate    = new Date(appointmentDate.getTime() - 24 * 60 * 60 * 1000);

  // Solo programar si la fecha del recordatorio es en el futuro
  if (reminderDate <= new Date()) return;

  await Notifications.scheduleNotificationAsync({
    content: {
      title: '⏰ Tu cita es mañana',
      body: `Recuerda: ${params.serviceName} en ${params.barbershopName} a las ${params.timeLabel}`,
      sound: 'default',
      data: { type: 'booking_reminder' },
    },
    trigger: { type: Notifications.SchedulableTriggerInputTypes.DATE, date: reminderDate },
  });
}
