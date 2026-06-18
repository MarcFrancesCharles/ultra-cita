-- ============================================================
-- Ultra Cita — Sprint 5: Tabla de Reservas
-- Ejecutar en: Supabase Dashboard → SQL Editor
-- ============================================================

CREATE TABLE IF NOT EXISTS bookings (
  id              UUID        DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id         UUID        REFERENCES auth.users ON DELETE CASCADE NOT NULL,
  barbershop_id   UUID        REFERENCES barbershops(id) ON DELETE CASCADE NOT NULL,
  service_id      UUID        REFERENCES services(id) ON DELETE SET NULL,
  booking_date    DATE        NOT NULL,
  booking_time    TIME        NOT NULL,
  status          TEXT        NOT NULL DEFAULT 'confirmed'
                              CHECK (status IN ('pending', 'confirmed', 'cancelled')),
  created_at      TIMESTAMPTZ DEFAULT now()
);

-- ── Índices para queries frecuentes ──────────────────────────
-- Consulta de slots ocupados por barbería y fecha
CREATE INDEX IF NOT EXISTS idx_bookings_shop_date
  ON bookings (barbershop_id, booking_date)
  WHERE status = 'confirmed';

-- Consulta de citas del usuario (Sprint 6)
CREATE INDEX IF NOT EXISTS idx_bookings_user
  ON bookings (user_id, booking_date DESC);

-- ── Row Level Security ────────────────────────────────────────
ALTER TABLE bookings ENABLE ROW LEVEL SECURITY;

-- Un usuario sólo puede ver sus propias citas
CREATE POLICY "bookings: usuario ve las suyas"
  ON bookings FOR SELECT
  USING (auth.uid() = user_id);

-- Un usuario puede crear sus propias reservas
CREATE POLICY "bookings: usuario crea las suyas"
  ON bookings FOR INSERT
  WITH CHECK (auth.uid() = user_id);

-- Un usuario puede cancelar sólo sus propias citas
CREATE POLICY "bookings: usuario cancela las suyas"
  ON bookings FOR UPDATE
  USING (auth.uid() = user_id)
  WITH CHECK (status = 'cancelled');

-- Lectura pública de slots confirmados por barbería+fecha
-- (necesario para que el motor de disponibilidad funcione
--  sin importar cuál usuario está logueado)
CREATE POLICY "bookings: slots ocupados son públicos"
  ON bookings FOR SELECT
  USING (status = 'confirmed');
