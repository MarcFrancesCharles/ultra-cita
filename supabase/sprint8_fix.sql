-- ============================================================
-- Ultra Cita — Sprint 8 FIX
-- Ejecuta este SQL en Supabase → SQL Editor
-- Soluciona: columna barber_id en bookings + admin role
-- ============================================================

-- 1. Añadir columnas que faltan en bookings (safe — no falla si ya existen)
ALTER TABLE bookings
  ADD COLUMN IF NOT EXISTS barber_id   UUID REFERENCES barbers(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS client_name TEXT;

-- 2. Crear tablas Sprint 8 si no existen aún
CREATE TABLE IF NOT EXISTS barbers (
  id            UUID        DEFAULT gen_random_uuid() PRIMARY KEY,
  barbershop_id UUID        REFERENCES barbershops(id) ON DELETE CASCADE NOT NULL,
  user_id       UUID        REFERENCES auth.users ON DELETE SET NULL,
  name          TEXT        NOT NULL,
  photo_url     TEXT,
  bio           TEXT,
  is_active     BOOLEAN     DEFAULT true,
  created_at    TIMESTAMPTZ DEFAULT now()
);

CREATE TABLE IF NOT EXISTS barber_schedules (
  id          UUID    DEFAULT gen_random_uuid() PRIMARY KEY,
  barber_id   UUID    REFERENCES barbers(id) ON DELETE CASCADE NOT NULL,
  day_of_week INT     NOT NULL CHECK (day_of_week BETWEEN 0 AND 6),
  is_working  BOOLEAN DEFAULT true,
  start_time  TIME    DEFAULT '09:00',
  end_time    TIME    DEFAULT '19:00',
  UNIQUE (barber_id, day_of_week)
);

CREATE TABLE IF NOT EXISTS barbershop_roles (
  id            UUID        DEFAULT gen_random_uuid() PRIMARY KEY,
  barbershop_id UUID        REFERENCES barbershops(id) ON DELETE CASCADE NOT NULL,
  user_id       UUID        REFERENCES auth.users ON DELETE CASCADE NOT NULL,
  role          TEXT        NOT NULL CHECK (role IN ('admin', 'barber')),
  barber_id     UUID        REFERENCES barbers(id) ON DELETE SET NULL,
  created_at    TIMESTAMPTZ DEFAULT now(),
  UNIQUE (barbershop_id, user_id)
);

-- 3. RLS barbers (DROP IF EXISTS para evitar conflictos)
ALTER TABLE barbers ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "barbers: lectura pública activos" ON barbers;
DROP POLICY IF EXISTS "barbers: admin gestiona" ON barbers;

CREATE POLICY "barbers: lectura pública activos"
  ON barbers FOR SELECT USING (is_active = true);

CREATE POLICY "barbers: admin gestiona"
  ON barbers FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM barbershop_roles r
      WHERE r.barbershop_id = barbers.barbershop_id
        AND r.user_id = auth.uid()
        AND r.role = 'admin'
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM barbershop_roles r
      WHERE r.barbershop_id = barbers.barbershop_id
        AND r.user_id = auth.uid()
        AND r.role = 'admin'
    )
  );

-- 4. RLS barber_schedules
ALTER TABLE barber_schedules ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "barber_schedules: lectura pública" ON barber_schedules;
DROP POLICY IF EXISTS "barber_schedules: admin gestiona" ON barber_schedules;

CREATE POLICY "barber_schedules: lectura pública"
  ON barber_schedules FOR SELECT USING (true);

CREATE POLICY "barber_schedules: admin gestiona"
  ON barber_schedules FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM barbers b
      JOIN barbershop_roles r ON r.barbershop_id = b.barbershop_id
      WHERE b.id = barber_schedules.barber_id
        AND r.user_id = auth.uid()
        AND r.role = 'admin'
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM barbers b
      JOIN barbershop_roles r ON r.barbershop_id = b.barbershop_id
      WHERE b.id = barber_schedules.barber_id
        AND r.user_id = auth.uid()
        AND r.role = 'admin'
    )
  );

-- 5. RLS barbershop_roles
ALTER TABLE barbershop_roles ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "roles: usuario lee los suyos" ON barbershop_roles;
DROP POLICY IF EXISTS "roles: admin gestiona todos en su barbería" ON barbershop_roles;

CREATE POLICY "roles: usuario lee los suyos"
  ON barbershop_roles FOR SELECT
  USING (auth.uid() = user_id);

CREATE POLICY "roles: admin gestiona todos en su barbería"
  ON barbershop_roles FOR ALL
  USING (
    EXISTS (
      SELECT 1 FROM barbershop_roles r2
      WHERE r2.barbershop_id = barbershop_roles.barbershop_id
        AND r2.user_id = auth.uid()
        AND r2.role = 'admin'
    )
  )
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM barbershop_roles r2
      WHERE r2.barbershop_id = barbershop_roles.barbershop_id
        AND r2.user_id = auth.uid()
        AND r2.role = 'admin'
    )
  );

-- 6. RLS bookings extra (para barberos y admins)
DROP POLICY IF EXISTS "bookings: barbero ve las suyas" ON bookings;
DROP POLICY IF EXISTS "bookings: barbero inserta manual" ON bookings;
DROP POLICY IF EXISTS "bookings: admin ve todas las de su barbería" ON bookings;

CREATE POLICY "bookings: barbero ve las suyas"
  ON bookings FOR SELECT
  USING (
    barber_id IN (SELECT id FROM barbers WHERE user_id = auth.uid())
  );

CREATE POLICY "bookings: barbero inserta manual"
  ON bookings FOR INSERT
  WITH CHECK (true);  -- simplificado: cualquier usuario autenticado puede insertar

CREATE POLICY "bookings: admin ve todas las de su barbería"
  ON bookings FOR SELECT
  USING (
    barbershop_id IN (
      SELECT barbershop_id FROM barbershop_roles
      WHERE user_id = auth.uid() AND role = 'admin'
    )
  );

-- 7. Índice de rendimiento
CREATE INDEX IF NOT EXISTS idx_bookings_barber_date
  ON bookings (barber_id, booking_date)
  WHERE status = 'confirmed';


-- ================================================================
-- PASO FINAL: Asignarte como ADMIN
-- Reemplaza 'TU_EMAIL@aqui.com' con tu email real y ejecuta:
-- ================================================================
/*
INSERT INTO barbershop_roles (barbershop_id, user_id, role)
SELECT
  b.id,
  p.id,
  'admin'
FROM barbershops b
CROSS JOIN profiles p
WHERE p.email = 'TU_EMAIL@aqui.com'
ON CONFLICT (barbershop_id, user_id) DO NOTHING;
*/
