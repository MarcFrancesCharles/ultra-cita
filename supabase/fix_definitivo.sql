-- ============================================================
-- Ultra Cita — FIX DEFINITIVO
-- Ejecutar completo en: Supabase Dashboard → SQL Editor
-- ============================================================

-- ── 1. CONSTRAINTS ÚNICOS QUE FALTABAN ───────────────────────────────────────

-- Sin esto, ON CONFLICT en barbershop_roles no funciona
ALTER TABLE barbershop_roles
  DROP CONSTRAINT IF EXISTS barbershop_roles_barbershop_id_user_id_key;
ALTER TABLE barbershop_roles
  ADD CONSTRAINT barbershop_roles_barbershop_id_user_id_key
  UNIQUE (barbershop_id, user_id);

-- Sin esto, ON CONFLICT en barber_schedules no funciona
ALTER TABLE barber_schedules
  DROP CONSTRAINT IF EXISTS barber_schedules_barber_id_day_of_week_key;
ALTER TABLE barber_schedules
  ADD CONSTRAINT barber_schedules_barber_id_day_of_week_key
  UNIQUE (barber_id, day_of_week);

-- ── 2. COLUMNAS QUE FALTABAN ─────────────────────────────────────────────────

-- bookings.user_id no debe ser NOT NULL (reservas manuales del barbero no tienen user)
ALTER TABLE bookings ALTER COLUMN user_id DROP NOT NULL;

-- services no tiene description
ALTER TABLE services ADD COLUMN IF NOT EXISTS description TEXT;

-- ── 3. RLS — BARBERSHOPS ─────────────────────────────────────────────────────

ALTER TABLE barbershops ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "barbershops: lectura pública activos"   ON barbershops;
DROP POLICY IF EXISTS "barbershops: usuario crea la suya"      ON barbershops;
DROP POLICY IF EXISTS "barbershops: admin actualiza la suya"   ON barbershops;

-- Cualquiera puede ver las barberías activas
CREATE POLICY "barbershops: lectura pública activos"
  ON barbershops FOR SELECT
  USING (is_active = true);

-- Usuario autenticado puede crear su propia barbería
CREATE POLICY "barbershops: usuario crea la suya"
  ON barbershops FOR INSERT
  WITH CHECK (auth.uid() = owner_id);

-- Admin puede actualizar su barbería
CREATE POLICY "barbershops: admin actualiza la suya"
  ON barbershops FOR UPDATE
  USING (
    id IN (
      SELECT barbershop_id FROM barbershop_roles
      WHERE user_id = auth.uid() AND role = 'admin'
    )
  );

-- ── 4. RLS — BARBERSHOP_ROLES ─────────────────────────────────────────────────

ALTER TABLE barbershop_roles ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "roles: usuario lee los suyos"              ON barbershop_roles;
DROP POLICY IF EXISTS "roles: usuario inserta el suyo"            ON barbershop_roles;
DROP POLICY IF EXISTS "roles: admin gestiona todos en su barbería" ON barbershop_roles;

-- Cada usuario solo ve sus propios roles
CREATE POLICY "roles: usuario lee los suyos"
  ON barbershop_roles FOR SELECT
  USING (auth.uid() = user_id);

-- Un usuario puede insertar su propio rol (necesario para crear el primer admin)
CREATE POLICY "roles: usuario inserta el suyo"
  ON barbershop_roles FOR INSERT
  WITH CHECK (auth.uid() = user_id);

-- El admin puede gestionar todos los roles de su barbería (para añadir barberos)
CREATE POLICY "roles: admin gestiona todos en su barbería"
  ON barbershop_roles FOR ALL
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

-- ── 5. RLS — BARBERS ─────────────────────────────────────────────────────────

ALTER TABLE barbers ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "barbers: lectura pública activos" ON barbers;
DROP POLICY IF EXISTS "barbers: admin gestiona"          ON barbers;

CREATE POLICY "barbers: lectura pública activos"
  ON barbers FOR SELECT
  USING (is_active = true);

CREATE POLICY "barbers: admin gestiona"
  ON barbers FOR ALL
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

-- ── 6. RLS — BARBER_SCHEDULES ────────────────────────────────────────────────

ALTER TABLE barber_schedules ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "barber_schedules: lectura pública" ON barber_schedules;
DROP POLICY IF EXISTS "barber_schedules: admin gestiona"  ON barber_schedules;

CREATE POLICY "barber_schedules: lectura pública"
  ON barber_schedules FOR SELECT
  USING (true);

CREATE POLICY "barber_schedules: admin gestiona"
  ON barber_schedules FOR ALL
  USING (
    barber_id IN (
      SELECT b.id FROM barbers b
      JOIN barbershop_roles r ON r.barbershop_id = b.barbershop_id
      WHERE r.user_id = auth.uid() AND r.role = 'admin'
    )
  )
  WITH CHECK (
    barber_id IN (
      SELECT b.id FROM barbers b
      JOIN barbershop_roles r ON r.barbershop_id = b.barbershop_id
      WHERE r.user_id = auth.uid() AND r.role = 'admin'
    )
  );

-- ── 7. RLS — SERVICES ────────────────────────────────────────────────────────

ALTER TABLE services ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "services: lectura pública activos" ON services;
DROP POLICY IF EXISTS "services: admin gestiona"          ON services;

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

-- ── 8. RLS — BOOKINGS ────────────────────────────────────────────────────────

ALTER TABLE bookings ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "bookings: usuario ve las suyas"            ON bookings;
DROP POLICY IF EXISTS "bookings: usuario inserta"                 ON bookings;
DROP POLICY IF EXISTS "bookings: usuario cancela las suyas"       ON bookings;
DROP POLICY IF EXISTS "bookings: barbero ve las suyas"            ON bookings;
DROP POLICY IF EXISTS "bookings: barbero inserta manual"          ON bookings;
DROP POLICY IF EXISTS "bookings: barbero confirma las suyas"      ON bookings;
DROP POLICY IF EXISTS "bookings: admin ve todas las de su barbería" ON bookings;

-- Cliente ve sus propias citas
CREATE POLICY "bookings: usuario ve las suyas"
  ON bookings FOR SELECT
  USING (auth.uid() = user_id);

-- Cliente puede reservar
CREATE POLICY "bookings: usuario inserta"
  ON bookings FOR INSERT
  WITH CHECK (auth.uid() = user_id OR user_id IS NULL);

-- Cliente puede cancelar las suyas
CREATE POLICY "bookings: usuario cancela las suyas"
  ON bookings FOR UPDATE
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- Barbero ve las citas asignadas a él
CREATE POLICY "bookings: barbero ve las suyas"
  ON bookings FOR SELECT
  USING (
    barber_id IN (SELECT id FROM barbers WHERE user_id = auth.uid())
  );

-- Barbero puede crear citas manuales (sin user_id)
CREATE POLICY "bookings: barbero inserta manual"
  ON bookings FOR INSERT
  WITH CHECK (
    barbershop_id IN (
      SELECT barbershop_id FROM barbershop_roles WHERE user_id = auth.uid()
    )
  );

-- Barbero puede confirmar/actualizar citas de su barbería
CREATE POLICY "bookings: barbero actualiza"
  ON bookings FOR UPDATE
  USING (
    barbershop_id IN (
      SELECT barbershop_id FROM barbershop_roles WHERE user_id = auth.uid()
    )
  );

-- Admin ve todas las citas de su barbería
CREATE POLICY "bookings: admin ve todas"
  ON bookings FOR SELECT
  USING (
    barbershop_id IN (
      SELECT barbershop_id FROM barbershop_roles
      WHERE user_id = auth.uid() AND role = 'admin'
    )
  );

-- ── 9. RLS — PUSH_TOKENS ─────────────────────────────────────────────────────

ALTER TABLE push_tokens ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "push_tokens: usuario gestiona los suyos" ON push_tokens;

CREATE POLICY "push_tokens: usuario gestiona los suyos"
  ON push_tokens FOR ALL
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- ── 10. CREAR BARBERÍA DE PRUEBA + ADMIN ─────────────────────────────────────

DO $$
DECLARE
  v_user_id       UUID;
  v_barbershop_id UUID;
BEGIN
  SELECT id INTO v_user_id
  FROM auth.users
  WHERE email = 'mfrancescharles@gmail.com';

  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Usuario no encontrado. Registrate en la app primero.';
  END IF;

  -- Crear o reutilizar barbería
  SELECT id INTO v_barbershop_id
  FROM barbershops WHERE owner_id = v_user_id LIMIT 1;

  IF v_barbershop_id IS NULL THEN
    INSERT INTO barbershops (
      owner_id, name, description, address,
      phone, owner_email, photo_url,
      is_active, subscription_status
    ) VALUES (
      v_user_id,
      'Barbería Ultra',
      'La barbería premium de Ultra Cita.',
      'Calle Gran Vía 1, Madrid',
      '+34 600 000 000',
      'mfrancescharles@gmail.com',
      'https://images.unsplash.com/photo-1585747860715-2ba37e788b70?w=800',
      true,
      'active'
    )
    RETURNING id INTO v_barbershop_id;
  ELSE
    UPDATE barbershops
    SET is_active = true, subscription_status = 'active'
    WHERE id = v_barbershop_id;
  END IF;

  -- Asignar admin (ahora sí funciona porque existe el UNIQUE constraint)
  INSERT INTO barbershop_roles (barbershop_id, user_id, role)
  VALUES (v_barbershop_id, v_user_id, 'admin')
  ON CONFLICT (barbershop_id, user_id) DO UPDATE SET role = 'admin';

  -- Servicios de ejemplo
  IF NOT EXISTS (SELECT 1 FROM services WHERE barbershop_id = v_barbershop_id) THEN
    INSERT INTO services (barbershop_id, name, description, price, duration_minutes, is_active) VALUES
      (v_barbershop_id, 'Corte de cabello',     'Corte clasico con acabado profesional',   15, 30, true),
      (v_barbershop_id, 'Corte + Barba',        'Corte completo con perfilado de barba',   22, 45, true),
      (v_barbershop_id, 'Arreglo de barba',     'Perfilado y definicion de barba',         10, 20, true),
      (v_barbershop_id, 'Afeitado clasico',     'Afeitado tradicional con navaja',         18, 30, true),
      (v_barbershop_id, 'Pack Premium',         'Corte + Barba + Ceja completo',           28, 60, true);
  END IF;

  RAISE NOTICE '✅ Listo! Barberia ID: % | Admin user ID: %', v_barbershop_id, v_user_id;
END $$;
