-- ============================================================
-- Ultra Cita — FIX recursión infinita en barbershop_roles RLS
-- Ejecutar en: Supabase Dashboard → SQL Editor
-- ============================================================

-- 1. Función SECURITY DEFINER que obtiene los barbershop_ids del usuario
--    Al ser SECURITY DEFINER, bypasea RLS y rompe la recursión
CREATE OR REPLACE FUNCTION get_my_barbershop_ids(p_role TEXT DEFAULT NULL)
RETURNS SETOF UUID
LANGUAGE sql
SECURITY DEFINER
STABLE
AS $$
  SELECT barbershop_id
  FROM barbershop_roles
  WHERE user_id = auth.uid()
    AND (p_role IS NULL OR role = p_role);
$$;

-- 2. Eliminar la política recursiva
DROP POLICY IF EXISTS "roles: admin gestiona todos en su barbería" ON barbershop_roles;

-- 3. Recrearla usando la función (sin recursión)
CREATE POLICY "roles: admin gestiona todos en su barbería"
  ON barbershop_roles FOR ALL
  USING (barbershop_id IN (SELECT get_my_barbershop_ids('admin')))
  WITH CHECK (barbershop_id IN (SELECT get_my_barbershop_ids('admin')));

-- 4. Corregir también otras políticas que usan el mismo patrón recursivo

-- BARBERS
DROP POLICY IF EXISTS "barbers: admin gestiona" ON barbers;
CREATE POLICY "barbers: admin gestiona"
  ON barbers FOR ALL
  USING (barbershop_id IN (SELECT get_my_barbershop_ids('admin')))
  WITH CHECK (barbershop_id IN (SELECT get_my_barbershop_ids('admin')));

-- BARBER_SCHEDULES
DROP POLICY IF EXISTS "barber_schedules: admin gestiona" ON barber_schedules;
CREATE POLICY "barber_schedules: admin gestiona"
  ON barber_schedules FOR ALL
  USING (
    barber_id IN (
      SELECT id FROM barbers
      WHERE barbershop_id IN (SELECT get_my_barbershop_ids('admin'))
    )
  )
  WITH CHECK (
    barber_id IN (
      SELECT id FROM barbers
      WHERE barbershop_id IN (SELECT get_my_barbershop_ids('admin'))
    )
  );

-- SERVICES
DROP POLICY IF EXISTS "services: admin gestiona" ON services;
CREATE POLICY "services: admin gestiona"
  ON services FOR ALL
  USING (barbershop_id IN (SELECT get_my_barbershop_ids('admin')))
  WITH CHECK (barbershop_id IN (SELECT get_my_barbershop_ids('admin')));

-- BARBERSHOPS (update)
DROP POLICY IF EXISTS "barbershops: admin actualiza la suya" ON barbershops;
CREATE POLICY "barbershops: admin actualiza la suya"
  ON barbershops FOR UPDATE
  USING (id IN (SELECT get_my_barbershop_ids('admin')));

-- BOOKINGS
DROP POLICY IF EXISTS "bookings: admin ve todas"    ON bookings;
DROP POLICY IF EXISTS "bookings: barbero actualiza" ON bookings;
DROP POLICY IF EXISTS "bookings: barbero inserta manual" ON bookings;

CREATE POLICY "bookings: admin ve todas"
  ON bookings FOR SELECT
  USING (barbershop_id IN (SELECT get_my_barbershop_ids('admin')));

CREATE POLICY "bookings: barbero inserta manual"
  ON bookings FOR INSERT
  WITH CHECK (barbershop_id IN (SELECT get_my_barbershop_ids()));

CREATE POLICY "bookings: barbero actualiza"
  ON bookings FOR UPDATE
  USING (barbershop_id IN (SELECT get_my_barbershop_ids()));

-- SUBSCRIPTION_EVENTS
DROP POLICY IF EXISTS "subscription_events: admin lee los suyos" ON subscription_events;
CREATE POLICY "subscription_events: admin lee los suyos"
  ON subscription_events FOR SELECT
  USING (barbershop_id IN (SELECT get_my_barbershop_ids('admin')));
