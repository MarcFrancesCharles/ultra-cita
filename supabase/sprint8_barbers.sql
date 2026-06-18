-- ============================================================
-- Ultra Cita — Sprint 8: Sistema de Barberos
-- Ejecutar en: Supabase Dashboard → SQL Editor
-- ============================================================

-- ── 1. Tabla de barberos ──────────────────────────────────────
CREATE TABLE IF NOT EXISTS barbers (
  id            UUID        DEFAULT gen_random_uuid() PRIMARY KEY,
  barbershop_id UUID        REFERENCES barbershops(id) ON DELETE CASCADE NOT NULL,
  user_id       UUID        REFERENCES auth.users ON DELETE SET NULL,  -- nullable: puede no tener cuenta aún
  name          TEXT        NOT NULL,
  photo_url     TEXT,
  bio           TEXT,
  is_active     BOOLEAN     DEFAULT true,
  created_at    TIMESTAMPTZ DEFAULT now()
);

-- ── 2. Horario semanal por barbero ───────────────────────────
-- day_of_week: 0=Domingo, 1=Lunes, ..., 6=Sábado
CREATE TABLE IF NOT EXISTS barber_schedules (
  id          UUID    DEFAULT gen_random_uuid() PRIMARY KEY,
  barber_id   UUID    REFERENCES barbers(id) ON DELETE CASCADE NOT NULL,
  day_of_week INT     NOT NULL CHECK (day_of_week BETWEEN 0 AND 6),
  is_working  BOOLEAN DEFAULT true,
  start_time  TIME    DEFAULT '09:00',
  end_time    TIME    DEFAULT '19:00',
  UNIQUE (barber_id, day_of_week)
);

-- ── 3. Roles por barbería ─────────────────────────────────────
CREATE TABLE IF NOT EXISTS barbershop_roles (
  id            UUID        DEFAULT gen_random_uuid() PRIMARY KEY,
  barbershop_id UUID        REFERENCES barbershops(id) ON DELETE CASCADE NOT NULL,
  user_id       UUID        REFERENCES auth.users ON DELETE CASCADE NOT NULL,
  role          TEXT        NOT NULL CHECK (role IN ('admin', 'barber')),
  barber_id     UUID        REFERENCES barbers(id) ON DELETE SET NULL,
  created_at    TIMESTAMPTZ DEFAULT now(),
  UNIQUE (barbershop_id, user_id)
);

-- ── 4. Extender tabla bookings ────────────────────────────────
ALTER TABLE bookings
  ADD COLUMN IF NOT EXISTS barber_id   UUID REFERENCES barbers(id) ON DELETE SET NULL,
  ADD COLUMN IF NOT EXISTS client_name TEXT;  -- para reservas manuales por teléfono

-- ── 5. RLS — barbers ─────────────────────────────────────────
ALTER TABLE barbers ENABLE ROW LEVEL SECURITY;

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

-- ── 6. RLS — barber_schedules ─────────────────────────────────
ALTER TABLE barber_schedules ENABLE ROW LEVEL SECURITY;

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

-- ── 7. RLS — barbershop_roles ─────────────────────────────────
ALTER TABLE barbershop_roles ENABLE ROW LEVEL SECURITY;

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

-- ── 8. RLS — bookings (añadir políticas de barbero) ──────────
-- Los barberos pueden ver las citas asignadas a ellos
CREATE POLICY "bookings: barbero ve las suyas"
  ON bookings FOR SELECT
  USING (
    barber_id IN (
      SELECT id FROM barbers WHERE user_id = auth.uid()
    )
  );

-- Los barberos pueden insertar citas manuales (llamadas telefónicas)
CREATE POLICY "bookings: barbero inserta manual"
  ON bookings FOR INSERT
  WITH CHECK (
    barber_id IN (
      SELECT id FROM barbers WHERE user_id = auth.uid()
    )
  );

-- Los admin pueden ver TODAS las citas de su barbería
CREATE POLICY "bookings: admin ve todas las de su barbería"
  ON bookings FOR SELECT
  USING (
    barbershop_id IN (
      SELECT barbershop_id FROM barbershop_roles
      WHERE user_id = auth.uid() AND role = 'admin'
    )
  );

-- ── 9. Índice de barbero en bookings ─────────────────────────
CREATE INDEX IF NOT EXISTS idx_bookings_barber_date
  ON bookings (barber_id, booking_date)
  WHERE status = 'confirmed';

-- ── INSTRUCCIONES POST-EJECUCIÓN ──────────────────────────────
-- Para asignarte como admin de Barber King:
-- 1. Ve a Authentication → Users en Supabase y copia tu user UUID
-- 2. Ejecuta:
--
-- INSERT INTO barbershop_roles (barbershop_id, user_id, role)
-- VALUES (
--   (SELECT id FROM barbershops WHERE name = 'Barber King'),
--   'TU_USER_UUID_AQUI',
--   'admin'
-- );
