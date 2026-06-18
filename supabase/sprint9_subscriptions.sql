-- ============================================================
-- Ultra Cita — Sprint 9: Sistema de Suscripciones Stripe
-- Ejecutar en: Supabase Dashboard → SQL Editor
-- ============================================================

-- 1. Columnas extra en barbershops para gestión de pagos
ALTER TABLE barbershops
  ADD COLUMN IF NOT EXISTS owner_email       TEXT,
  ADD COLUMN IF NOT EXISTS phone             TEXT,
  ADD COLUMN IF NOT EXISTS payment_failed_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS trial_ends_at     TIMESTAMPTZ;

-- subscription_status posibles valores:
-- 'pending'   → recién creada, pendiente de pago
-- 'trialing'  → en prueba gratuita (30 días)
-- 'active'    → suscripción activa y pagada
-- 'past_due'  → pago fallido, en grace period (5 días)
-- 'canceled'  → cancelada
-- 'unpaid'    → grace period expirado, oculta

-- 2. Tabla de eventos de suscripción (auditoría)
CREATE TABLE IF NOT EXISTS subscription_events (
  id              UUID        DEFAULT gen_random_uuid() PRIMARY KEY,
  barbershop_id   UUID        REFERENCES barbershops(id) ON DELETE CASCADE NOT NULL,
  event_type      TEXT        NOT NULL,  -- stripe event type
  stripe_event_id TEXT,
  payload         JSONB,
  created_at      TIMESTAMPTZ DEFAULT now()
);

-- 3. RLS en subscription_events
ALTER TABLE subscription_events ENABLE ROW LEVEL SECURITY;

CREATE POLICY "subscription_events: admin lee los suyos"
  ON subscription_events FOR SELECT
  USING (
    barbershop_id IN (
      SELECT barbershop_id FROM barbershop_roles
      WHERE user_id = auth.uid() AND role = 'admin'
    )
  );

-- Service role puede insertar (para el webhook)
CREATE POLICY "subscription_events: service inserta"
  ON subscription_events FOR INSERT
  WITH CHECK (true);

-- 4. Función que oculta barberías con grace period expirado (>5 días sin pagar)
CREATE OR REPLACE FUNCTION hide_unpaid_barbershops()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  UPDATE barbershops
  SET
    is_active          = false,
    subscription_status = 'unpaid'
  WHERE
    subscription_status = 'past_due'
    AND payment_failed_at IS NOT NULL
    AND payment_failed_at < now() - INTERVAL '5 days';
END;
$$;

-- 5. Activar pg_cron (si no está activado)
-- Ve a Supabase Dashboard → Database → Extensions → busca "pg_cron" y actívalo
-- Luego ejecuta este cron (comprueba cada hora si hay barberías que ocultar):
-- SELECT cron.schedule('hide-unpaid-barbershops', '0 * * * *', 'SELECT hide_unpaid_barbershops()');

-- 6. RLS extra en barbershops: admin de la barbería puede actualizar la suya
DROP POLICY IF EXISTS "barbershops: admin actualiza la suya" ON barbershops;
CREATE POLICY "barbershops: admin actualiza la suya"
  ON barbershops FOR UPDATE
  USING (
    id IN (
      SELECT barbershop_id FROM barbershop_roles
      WHERE user_id = auth.uid() AND role = 'admin'
    )
  );

-- 7. Permitir a usuarios autenticados insertar barbershops (para el registro)
DROP POLICY IF EXISTS "barbershops: usuario crea nueva" ON barbershops;
CREATE POLICY "barbershops: usuario crea nueva"
  ON barbershops FOR INSERT
  WITH CHECK (auth.uid() IS NOT NULL);

-- ================================================================
-- ÍNDICES
-- ================================================================
CREATE INDEX IF NOT EXISTS idx_barbershops_subscription_status
  ON barbershops (subscription_status)
  WHERE is_active = false;

CREATE INDEX IF NOT EXISTS idx_subscription_events_barbershop
  ON subscription_events (barbershop_id, created_at DESC);
