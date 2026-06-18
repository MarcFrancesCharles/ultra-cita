import { serve } from 'https://deno.land/std@0.177.0/http/server.ts'
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'
import Stripe from 'npm:stripe@14'

const stripe = new Stripe(Deno.env.get('STRIPE_SECRET_KEY') ?? '', {
  apiVersion: '2023-10-16',
})

const supabase = createClient(
  Deno.env.get('SUPABASE_URL') ?? '',
  Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '',
)

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  try {
    // Verificar autenticación
    const authHeader = req.headers.get('Authorization')
    if (!authHeader) {
      return new Response(JSON.stringify({ error: 'No autorizado' }), {
        status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      })
    }

    const token = authHeader.replace('Bearer ', '')
    const { data: { user }, error: authError } = await supabase.auth.getUser(token)
    if (authError || !user) {
      console.error('Auth error:', authError)
      return new Response(JSON.stringify({ error: 'Token inválido' }), {
        status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      })
    }

    const body = await req.json()
    const { barbershop_id, barbershop_name, email } = body

    console.log('Creating checkout for barbershop:', barbershop_id, 'email:', email)

    if (!barbershop_id || !email) {
      return new Response(JSON.stringify({ error: 'Faltan parámetros: barbershop_id y email son obligatorios' }), {
        status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      })
    }

    // Buscar o crear cliente Stripe
    const { data: barbershop } = await supabase
      .from('barbershops')
      .select('stripe_customer_id')
      .eq('id', barbershop_id)
      .single()

    let customerId = barbershop?.stripe_customer_id

    if (!customerId) {
      console.log('Creating Stripe customer...')
      const customer = await stripe.customers.create({
        email,
        name: barbershop_name,
        metadata: { barbershop_id, user_id: user.id },
      })
      customerId = customer.id
      console.log('Stripe customer created:', customerId)

      await supabase
        .from('barbershops')
        .update({ stripe_customer_id: customerId })
        .eq('id', barbershop_id)
    }

    const priceId = Deno.env.get('STRIPE_PRICE_ID') ?? ''
    console.log('Using price ID:', priceId)

    if (!priceId) {
      return new Response(JSON.stringify({ error: 'STRIPE_PRICE_ID no configurado en secrets' }), {
        status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      })
    }

    const baseUrl = Deno.env.get('SUPABASE_URL') ?? ''

    // Crear sesión de Stripe Checkout con 30 días de prueba gratuita
    console.log('Creating checkout session...')
    const session = await stripe.checkout.sessions.create({
      mode: 'subscription',
      customer: customerId,
      line_items: [{ price: priceId, quantity: 1 }],
      subscription_data: {
        trial_period_days: 30,
        metadata: { barbershop_id, user_id: user.id },
      },
      success_url: `${baseUrl}/functions/v1/stripe-redirect?status=success&barbershop_id=${barbershop_id}`,
      cancel_url:  `${baseUrl}/functions/v1/stripe-redirect?status=cancel&barbershop_id=${barbershop_id}`,
      metadata: { barbershop_id, user_id: user.id },
      allow_promotion_codes: true,
    })

    console.log('Checkout session created:', session.id)

    return new Response(JSON.stringify({ url: session.url, session_id: session.id }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    })

  } catch (err) {
    console.error('create-checkout-session ERROR:', err.message, err.stack)
    return new Response(JSON.stringify({ error: err.message }), {
      status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    })
  }
})
