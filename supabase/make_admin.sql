-- ============================================================
-- Ultra Cita — Crear barbería de prueba + admin + servicios
-- Ejecutar en: Supabase Dashboard → SQL Editor
-- ============================================================

DO $$
DECLARE
  v_user_id       UUID;
  v_barbershop_id UUID;
BEGIN
  -- 1. Obtener tu UUID
  SELECT id INTO v_user_id
  FROM auth.users
  WHERE email = 'mfrancescharles@gmail.com';

  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Usuario no encontrado. Asegurate de estar registrado en la app primero.';
  END IF;

  -- 2. Crear o reutilizar barbería
  SELECT id INTO v_barbershop_id
  FROM barbershops
  WHERE owner_id = v_user_id
  LIMIT 1;

  IF v_barbershop_id IS NULL THEN
    INSERT INTO barbershops (
      owner_id, name, description, address,
      phone, owner_email, photo_url,
      is_active, subscription_status
    ) VALUES (
      v_user_id,
      'Barbería Ultra',
      'La barbería premium de prueba para Ultra Cita.',
      'Calle Gran Vía 1, Madrid',
      '+34 600 000 000',
      'mfrancescharles@gmail.com',
      'https://images.unsplash.com/photo-1585747860715-2ba37e788b70?w=800',
      true,
      'active'
    )
    RETURNING id INTO v_barbershop_id;
  ELSE
    -- Activar si existía pero estaba inactiva
    UPDATE barbershops
    SET is_active = true, subscription_status = 'active'
    WHERE id = v_barbershop_id;
  END IF;

  -- 3. Asignar rol admin
  INSERT INTO barbershop_roles (barbershop_id, user_id, role)
  VALUES (v_barbershop_id, v_user_id, 'admin')
  ON CONFLICT (barbershop_id, user_id) DO UPDATE SET role = 'admin';

  -- 4. Crear servicios de ejemplo (solo si no tiene ninguno)
  IF NOT EXISTS (SELECT 1 FROM services WHERE barbershop_id = v_barbershop_id) THEN
    INSERT INTO services (barbershop_id, name, description, price, duration_minutes, is_active) VALUES
      (v_barbershop_id, 'Corte de cabello',      'Corte clásico con acabado profesional',       15, 30, true),
      (v_barbershop_id, 'Corte + Barba',         'Corte completo con perfilado de barba',        22, 45, true),
      (v_barbershop_id, 'Arreglo de barba',      'Perfilado y definicion de barba',              10, 20, true),
      (v_barbershop_id, 'Afeitado clasico',      'Afeitado tradicional con navaja y toalla',     18, 30, true),
      (v_barbershop_id, 'Corte + Barba + Ceja',  'Servicio completo premium',                    28, 60, true);
  END IF;

  RAISE NOTICE 'Listo! Barberia: % | Admin: %', v_barbershop_id, v_user_id;
END $$;
