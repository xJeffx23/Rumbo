-- ============================================================
-- Rumbo — Migración v2
-- Correr en: Supabase Studio → SQL Editor
-- Requiere que supabase-migration.sql ya esté aplicado
-- ============================================================

-- ── Perfiles de usuario (vincula auth.users con roles) ──────
CREATE TABLE IF NOT EXISTS profiles (
    id          UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
    full_name   TEXT,
    role        TEXT CHECK (role IN ('passenger', 'driver', 'operator')) DEFAULT 'passenger',
    created_at  TIMESTAMPTZ DEFAULT NOW()
);

ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
CREATE POLICY "public read profiles"       ON profiles FOR SELECT USING (true);
CREATE POLICY "users insert own profile"   ON profiles FOR INSERT WITH CHECK (auth.uid() = id);
CREATE POLICY "users update own profile"   ON profiles FOR UPDATE USING (auth.uid() = id);

-- ── Conductor en viajes ──────────────────────────────────────
ALTER TABLE trips ADD COLUMN IF NOT EXISTS driver_id UUID REFERENCES auth.users(id);

-- ── RLS actualizada: reemplaza las permisivas por auth ───────
DROP POLICY IF EXISTS "service insert gps"   ON gps_positions;
DROP POLICY IF EXISTS "service insert trips" ON trips;
DROP POLICY IF EXISTS "service update trips" ON trips;

-- Solo usuarios autenticados (conductores) o service_role pueden insertar
CREATE POLICY "auth insert gps"
  ON gps_positions FOR INSERT
  WITH CHECK (auth.role() IN ('authenticated', 'service_role'));

CREATE POLICY "auth insert trips"
  ON trips FOR INSERT
  WITH CHECK (auth.role() IN ('authenticated', 'service_role'));

-- Conductor puede cerrar su propio viaje; service_role puede todo
CREATE POLICY "auth update trips"
  ON trips FOR UPDATE
  USING (driver_id = auth.uid() OR auth.role() = 'service_role');

-- ── Realtime también en trips (operador dashboard) ───────────
ALTER PUBLICATION supabase_realtime ADD TABLE trips;

-- ── Trigger: crea perfil automáticamente al registrarse ─────
CREATE OR REPLACE FUNCTION handle_new_user()
RETURNS TRIGGER LANGUAGE plpgsql SECURITY DEFINER AS $$
BEGIN
  INSERT INTO profiles (id, full_name, role)
  VALUES (
    NEW.id,
    NEW.raw_user_meta_data->>'full_name',
    COALESCE(NEW.raw_user_meta_data->>'role', 'passenger')
  )
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION handle_new_user();
