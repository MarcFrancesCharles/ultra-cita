import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const supabase = createClient(
  Deno.env.get('SUPABASE_URL')!,
  Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
);

Deno.serve(async () => {
  try {
    // Hora actual en Lima (UTC-5)
    const now = new Date();
    const limaOffset = -5 * 60; // minutos
    const limaMs = now.getTime() + (limaOffset - now.getTimezoneOffset()) * 60000;
    const lima = new Date(limaMs);

    // Buscamos citas que sean en 55–65 minutos desde ahora
    const from = new Date(lima.getTime() + 55 * 60000);
    const to   = new Date(lima.getTime() + 65 * 60000);

    const todayISO = lima.toISOString().split('T')[0];

    // HH:MM del rango
    function hhmm(d: Date) {
      return `${String(d.getHours()).padStart(2,'0')}:${String(d.getMinutes()).padStart(2,'0')}`;
    }

    const { data: bookings, error: bErr } = await supabase
      .from('bookings')
      .select(`
        id, booking_time, client_name, user_id,
        barbershops ( name ),
        services ( name )
      `)
      .eq('booking_date', todayISO)
      .eq('status', 'confirmed')
      .eq('reminder_sent', false)
      .gte('booking_time', hhmm(from))
      .lte('booking_time', hhmm(to));

    if (bErr) throw bErr;
    if (!bookings || bookings.length === 0) {
      return new Response(JSON.stringify({ sent: 0 }), { status: 200 });
    }

    const userIds = [...new Set(bookings.map((b: any) => b.user_id).filter(Boolean))];

    // Obtener push tokens
    const { data: tokens } = await supabase
      .from('push_tokens')
      .select('user_id, token')
      .in('user_id', userIds);

    const tokenMap: Record<string, string[]> = {};
    (tokens ?? []).forEach((t: any) => {
      if (!tokenMap[t.user_id]) tokenMap[t.user_id] = [];
      tokenMap[t.user_id].push(t.token);
    });

    // Construir mensajes para Expo Push API
    const messages: object[] = [];
    const bookingIds: string[] = [];

    for (const booking of bookings as any[]) {
      const userTokens = tokenMap[booking.user_id] ?? [];
      if (userTokens.length === 0) continue;

      const shopName    = booking.barbershops?.name ?? 'la barbería';
      const serviceName = booking.services?.name ?? 'tu servicio';
      const timeStr     = booking.booking_time.slice(0, 5);

      for (const token of userTokens) {
        messages.push({
          to:    token,
          title: '✂️ Tu cita es en 1 hora',
          body:  `${serviceName} en ${shopName} a las ${timeStr}. ¡Te esperamos!`,
          data:  { bookingId: booking.id, screen: 'appointments' },
          sound: 'default',
        });
      }
      bookingIds.push(booking.id);
    }

    // Enviar al push gateway de Expo
    if (messages.length > 0) {
      await fetch('https://exp.host/--/api/v2/push/send', {
        method:  'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body:    JSON.stringify(messages),
      });
    }

    // Marcar como enviado para no repetir
    if (bookingIds.length > 0) {
      await supabase
        .from('bookings')
        .update({ reminder_sent: true })
        .in('id', bookingIds);
    }

    return new Response(JSON.stringify({ sent: messages.length }), { status: 200 });
  } catch (err: any) {
    console.error('booking-reminder error:', err.message);
    return new Response(JSON.stringify({ error: err.message }), { status: 500 });
  }
});
