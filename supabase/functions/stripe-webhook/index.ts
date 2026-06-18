import { serve } from 'https://deno.land/std@0.177.0/http/server.ts'
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'
import Stripe from 'https://esm.sh/stripe@14.0.0?target=deno'

const stripe = new Stripe(Deno.env.get('STRIPE_SECRET_KEY') ?? '', {
  apiVersion: '2024-04-10',
  httpClient: Stripe.createFetchHttpClient(),
})

const supabase = createClient(
  Deno.env.get('SUPABASE_URL') ?? '',
  Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '',
)

const webhookSecret = Deno.env.get('STRIPE_WEBHOOK_SECRET') ?? ''

serve(async (req) => {
  const signature = req.headers.get('stripe-signature')
  const body = await req.text()

  let event: Stripe.Event

  try {
    event = await stripe.webhooks.constructEventAsync(body, signature!, webhookSecret)
  } catch (err) {
    console.error('Webhook signature error:', err.message)
    return new Response(`Webhook Error: ${err.message}`, { status: 400 })
  }

  try {
    switch (event.type) {

      // ── Pago inicial completado (inicio de trial o suscripción directa) ──────
      case 'checkout.session.completed': {
        const session = event.data.object as Stripe.Checkout.Session
        const barbershop_id = session.metadata?.barbershop_id
        if (!barbershop_id) break

        const sub = session.subscription
          ? await stripe.subscriptions.retrieve(session.subscription as string)
          : null

        const isTrialing = sub?.status === 'trialing'

        await supabase.from('barbershops').update({
          is_active:           true,
          subscription_status: isTrialing ? 'trialing' : 'active',
          stripe_subscription_id: sub?.id ?? null,
          trial_ends_at:       isTrialing && sub?.trial_end
            ? new Date(sub.trial_end * 1000).toISOString()
            : null,
          payment_failed_at: null,
        }).eq('id', barbershop_id)

        await logEvent(barbershop_id, event.type, event.id, { session_id: session.id })
        break
      }

      // ── Suscripción actualizada (ej: trial → active, o cambio de plan) ───────
      case 'customer.subscription.updated': {
        const sub = event.data.object as Stripe.Subscription
        const barbershop_id = sub.metadata?.barbershop_id
        if (!barbershop_id) break

        const statusMap: Record<string, string> = {
          active:   'active',
          trialing: 'trialing',
          past_due: 'past_due',
          canceled: 'canceled',
          unpaid:   'unpaid',
        }

        await supabase.from('barbershops').update({
          subscription_status:   statusMap[sub.status] ?? sub.status,
          stripe_subscription_id: sub.id,
          is_active: sub.status === 'active' || sub.status === 'trialing',
        }).eq('id', barbershop_id)

        await logEvent(barbershop_id, event.type, event.id, { status: sub.status })
        break
      }

      // ── Pago de factura exitoso ──────────────────────────────────────────────
      case 'invoice.payment_succeeded': {
        const invoice = event.data.object as Stripe.Invoice
        const sub_id  = invoice.subscription as string
        if (!sub_id) break

        const sub = await stripe.subscriptions.retrieve(sub_id)
        const barbershop_id = sub.metadata?.barbershop_id
        if (!barbershop_id) break

        await supabase.from('barbershops').update({
          is_active:           true,
          subscription_status: 'active',
          payment_failed_at:   null,
        }).eq('id', barbershop_id)

        await logEvent(barbershop_id, event.type, event.id, { invoice_id: invoice.id })
        break
      }

      // ── Pago fallido → grace period de 5 días + notificación ────────────────
      case 'invoice.payment_failed': {
        const invoice = event.data.object as Stripe.Invoice
        const sub_id  = invoice.subscription as string
        if (!sub_id) break

        const sub = await stripe.subscriptions.retrieve(sub_id)
        const barbershop_id = sub.metadata?.barbershop_id
        if (!barbershop_id) break

        // Marcar como past_due pero MANTENER activa 5 días (grace period)
        await supabase.from('barbershops').update({
          subscription_status: 'past_due',
          payment_failed_at:   new Date().toISOString(),
          // is_active sigue true durante el grace period
        }).eq('id', barbershop_id)

        // Notificar al admin con push notification
        await sendAdminPushNotification(barbershop_id, {
          title: '⚠️ Pago fallido — Ultra Cita',
          body:  'Tienes 5 días para actualizar tu método de pago antes de que tu barbería quede oculta.',
        })

        await logEvent(barbershop_id, event.type, event.id, {
          invoice_id:      invoice.id,
          next_payment_attempt: invoice.next_payment_attempt,
        })
        break
      }

      // ── Suscripción cancelada ────────────────────────────────────────────────
      case 'customer.subscription.deleted': {
        const sub = event.data.object as Stripe.Subscription
        const barbershop_id = sub.metadata?.barbershop_id
        if (!barbershop_id) break

        await supabase.from('barbershops').update({
          is_active:           false,
          subscription_status: 'canceled',
          stripe_subscription_id: null,
        }).eq('id', barbershop_id)

        await sendAdminPushNotification(barbershop_id, {
          title: 'Suscripción cancelada — Ultra Cita',
          body:  'Tu suscripción ha sido cancelada. Tu barbería está oculta. Reactiva en cualquier momento.',
        })

        await logEvent(barbershop_id, event.type, event.id, {})
        break
      }
    }

    return new Response(JSON.stringify({ received: true }), {
      headers: { 'Content-Type': 'application/json' },
    })

  } catch (err) {
    console.error('Webhook handler error:', err)
    return new Response(`Handler Error: ${err.message}`, { status: 500 })
  }
})

// ── Helpers ────────────────────────────────────────────────────────────────────

async function logEvent(
  barbershop_id: string,
  event_type: string,
  stripe_event_id: string,
  payload: Record<string, unknown>,
) {
  await supabase.from('subscription_events').insert({
    barbershop_id,
    event_type,
    stripe_event_id,
    payload,
  })
}

async function sendAdminPushNotification(
  barbershop_id: string,
  notification: { title: string; body: string },
) {
  // Buscar todos los admins de la barbería
  const { data: roles } = await supabase
    .from('barbershop_roles')
    .select('user_id')
    .eq('barbershop_id', barbershop_id)
    .eq('role', 'admin')

  if (!roles?.length) return

  const userIds = roles.map(r => r.user_id)

  // Buscar sus push tokens
  const { data: tokens } = await supabase
    .from('push_tokens')
    .select('token')
    .in('user_id', userIds)

  if (!tokens?.length) return

  // Enviar notificaciones via Expo Push API
  const messages = tokens.map(t => ({
    to:    t.token,
    title: notification.title,
    body:  notification.body,
    sound: 'default',
    priority: 'high',
  }))

  await fetch('https://exp.host/--/api/v2/push/send', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(messages),
  })
}
