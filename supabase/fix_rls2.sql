-- ============================================================
-- Ultra Cita — Fix Round 2: User sync + RLS improvements
-- Ejecutar en: Supabase Dashboard → SQL Editor
-- ============================================================

-- ── 1. TRIGGER: auth.users → public.users (sincronización automática) ───────
-- Soluciona: "no se encontró usuario con ese email" al vincular barberos

CREATE OR REPLACE FUNCTION public.sync_auth_user_to_public()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.users (id, email, created_at)
  VALUES (NEW.id, NEW.email, NEW.created_at)
  ON CONFLICT (id) DO UPDATE
    SET email = EXCLUDED.email;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT OR UPDATE ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.sync_auth_user_to_public();

-- ── 2. Sincronización única de usuarios existentes ────────────────────────────
INSERT INTO public.users (id, email, created_at)
SELECT id, email, created_at FROM auth.users
ON CONFLICT (id) DO UPDATE
  SET email = EXCLUDED.email;

-- ── 3. barbershops: owner ve su barbería aunque esté inactiva ────────────────
-- IMPORTANTE: no consultar barbershop_roles aquí (causaría recursión circular)
DROP POLICY IF EXISTS "barbershops: lectura pública activos" ON barbershops;
CREATE POLICY "barbershops: lectura pública activos"
  ON barbershops FOR SELECT
  USING (
    is_active = true
    OR owner_id = auth.uid()
  );

-- ── 4. barbers: barbero ve su propio perfil aunque esté inactivo ─────────────
DROP POLICY IF EXISTS "barbers: lectura pública activos" ON barbers;
CREATE POLICY "barbers: lectura pública"
  ON barbers FOR SELECT
  USING (
    is_active = true
    OR user_id = auth.uid()
    OR barbershop_id IN (
      SELECT barbershop_id FROM barbershop_roles
      WHERE user_id = auth.uid() AND role = 'admin'
    )
  );

-- ── 5. services: admin ve TODOS sus servicios (incluidos inactivos) ───────────
DROP POLICY IF EXISTS "services: lectura pública activos" ON services;
CREATE POLICY "services: lectura pública activos"
  ON services FOR SELECT
  USING (
    is_active = true
    OR barbershop_id IN (
      SELECT barbershop_id FROM barbershop_roles
      WHERE user_id = auth.uid() AND role = 'admin'
    )
  );

-- ── 6. Columna is_active por si fix_definitivo.sql no fue ejecutado ───────────
ALTER TABLE services ADD COLUMN IF NOT EXISTS is_active BOOLEAN DEFAULT true;

-- ── 7. Columna description en services (si falta) ────────────────────────────
ALTER TABLE services ADD COLUMN IF NOT EXISTS description TEXT;
