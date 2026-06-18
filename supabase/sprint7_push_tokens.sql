-- ============================================================
-- Ultra Cita — Sprint 7: Tabla de Push Tokens
-- Ejecutar en: Supabase Dashboard → SQL Editor
-- ============================================================

CREATE TABLE IF NOT EXISTS push_tokens (
  id         UUID        DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id    UUID        REFERENCES auth.users ON DELETE CASCADE NOT NULL,
  token      TEXT        NOT NULL,
  platform   TEXT        NOT NULL CHECK (platform IN ('ios', 'android', 'web')),
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now(),
  -- Un usuario tiene máximo un token por plataforma
  UNIQUE (user_id, platform)
);

-- Actualizar updated_at automáticamente en cada upsert
CREATE OR REPLACE FUNCTION update_push_token_timestamp()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER push_tokens_updated_at
  BEFORE UPDATE ON push_tokens
  FOR EACH ROW EXECUTE FUNCTION update_push_token_timestamp();

-- ── Row Level Security ────────────────────────────────────────
ALTER TABLE push_tokens ENABLE ROW LEVEL SECURITY;

-- El usuario solo gestiona sus propios tokens
CREATE POLICY "push_tokens: usuario gestiona los suyos"
  ON push_tokens FOR ALL
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- Los service roles (funciones edge) pueden leer todos los tokens
-- para enviar notificaciones server-side
CREATE POLICY "push_tokens: service role lee todo"
  ON push_tokens FOR SELECT
  USING (auth.role() = 'service_role');
