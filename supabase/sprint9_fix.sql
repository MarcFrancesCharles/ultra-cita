-- ============================================================
-- Ultra Cita — Sprint 9 FIX
-- Ejecutar en: Supabase Dashboard → SQL Editor
-- ============================================================

-- 1. Columna stripe_customer_id en barbershops (la Edge Function la necesita)
ALTER TABLE barbershops
  ADD COLUMN IF NOT EXISTS stripe_customer_id  TEXT,
  ADD COLUMN IF NOT EXISTS stripe_subscription_id TEXT,
  ADD COLUMN IF NOT EXISTS subscription_status TEXT DEFAULT 'pending',
  ADD COLUMN IF NOT EXISTS owner_email          TEXT,
  ADD COLUMN IF NOT EXISTS phone                TEXT,
  ADD COLUMN IF NOT EXISTS payment_failed_at    TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS trial_ends_at        TIMESTAMPTZ;

-- 2. FK de owner_id → auth.users (si no se hizo en sesión anterior)
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.table_constraints
    WHERE constraint_name = 'barbershops_owner_id_fkey'
    AND table_name = 'barbershops'
  ) THEN
    ALTER TABLE barbershops DROP CONSTRAINT barbershops_owner_id_fkey;
  END IF;

  ALTER TABLE barbershops
    ADD CONSTRAINT barbershops_owner_id_fkey
    FOREIGN KEY (owner_id) REFERENCES auth.users(id) ON DELETE CASCADE;
END $$;

-- 3. Política INSERT en barbershops: cualquier usuario autenticado puede crear la suya
DROP POLICY IF EXISTS "barbershops: usuario crea la suya" ON barbershops;
CREATE POLICY "barbershops: usuario crea la suya"
  ON barbershops FOR INSERT
  WITH CHECK (auth.uid() = owner_id);

-- 4. Política INSERT en barbershop_roles: usuario inserta su propio rol
--    (necesario para que el primer admin pueda crear su propio registro)
DROP POLICY IF EXISTS "roles: usuario inserta el suyo" ON barbershop_roles;
CREATE POLICY "roles: usuario inserta el suyo"
  ON barbershop_roles FOR INSERT
  WITH CHECK (auth.uid() = user_id);

-- 5. Tabla de eventos de suscripción (idempotente)
CREATE TABLE IF NOT EXISTS subscription_events (
  id              UUID        DEFAULT gen_random_uuid() PRIMARY KEY,
  barbershop_id   UUID        REFERENCES barbershops(id) ON DELETE CASCADE NOT NULL,
  event_type      TEXT        NOT NULL,
  stripe_event_id TEXT,
  payload         JSONB,
  created_at      TIMESTAMPTZ DEFAULT now()
);

ALTER TABLE subscription_events ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "subscription_events: admin lee los suyos" ON subscription_events;
CREATE POLICY "subscription_events: admin lee los suyos"
  ON subscription_events FOR SELECT
  USING (
    barbershop_id IN (
      SELECT barbershop_id FROM barbershop_roles
      WHERE user_id = auth.uid() AND role = 'admin'
    )
  );

DROP POLICY IF EXISTS "subscription_events: service inserta" ON subscription_events;
CREATE POLICY "subscription_events: service inserta"
  ON subscription_events FOR INSERT
  WITH CHECK (true);

-- 6. Función que oculta barberías con grace period expirado (>5 días sin pagar)
CREATE OR REPLACE FUNCTION hide_unpaid_barbershops()
RETURNS void LANGUAGE plpgsql SECURITY DEFINER AS $$
BEGIN
  UPDATE barbershops
  SET is_active = false, subscription_status = 'unpaid'
  WHERE subscription_status = 'past_due'
    AND payment_failed_at IS NOT NULL
    AND payment_failed_at < now() - INTERVAL '5 days';
END;
$$;

-- 7. (Opcional) Activar pg_cron para la función anterior
--    Ve a: Dashboard → Database → Extensions → pg_cron → Enable
--    Luego ejecuta esta línea (comentada por seguridad):
-- SELECT cron.schedule('hide-unpaid', '0 * * * *', 'SELECT hide_unpaid_barbershops()');

-- 8. Añadir is_active a services si no existe
ALTER TABLE services ADD COLUMN IF NOT EXISTS is_active BOOLEAN DEFAULT true;

-- RLS servicios: admin puede crear/editar/borrar los suyos
ALTER TABLE services ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "services: lectura pública activos" ON services;
DROP POLICY IF EXISTS "services: admin gestiona" ON services;

CREATE POLICY "services: lectura pública activos"
  ON services FOR SELECT
  USING (is_active = true);

CREATE POLICY "services: admin gestiona"
  ON services FOR ALL
  USING (
    barbershop_id IN (
      SELECT barbershop_id FROM barbershop_roles
      WHERE user_id = auth.uid() AND role = 'admin'
    )
  )
  WITH CHECK (
    barbershop_id IN (
      SELECT barbershop_id FROM barbershop_roles
      WHERE user_id = auth.uid() AND role = 'admin'
    )
  );

-- ============================================================
-- ASIGNARTE COMO ADMIN (si aún no lo eres)
-- Cambia 'TU_EMAIL' y ejecuta SOLO el INSERT de abajo:
-- ============================================================
/*
INSERT INTO barbershop_roles (barbershop_id, user_id, role)
SELECT b.id, u.id, 'admin'
FROM barbershops b
CROSS JOIN auth.users u
WHERE u.email = 'mfrancescharles@gmail.com'
ON CONFLICT (barbershop_id, user_id) DO NOTHING;
*/
