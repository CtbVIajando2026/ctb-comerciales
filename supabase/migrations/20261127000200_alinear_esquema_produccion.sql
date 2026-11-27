-- ============================================================================
-- Alinea el esquema de producción con lo que usa la app (revisión 2026-11-27).
-- Todo es idempotente: se puede ejecutar más de una vez sin efectos extra.
-- ============================================================================

BEGIN;

-- 1. registro_regalos: en producción faltan comercial_id y agencia_id, que la app
--    envía en cada registro. Por eso ningún regalo/souvenir se guardaba.
ALTER TABLE public.registro_regalos
  ADD COLUMN IF NOT EXISTS comercial_id UUID REFERENCES public.usuarios(id),
  ADD COLUMN IF NOT EXISTS agencia_id   UUID REFERENCES public.agencias(id),
  ADD COLUMN IF NOT EXISTS updated_at   TIMESTAMPTZ DEFAULT now();

-- Completar filas antiguas (si las hubiera) a partir de su visita
UPDATE public.registro_regalos r
SET comercial_id = COALESCE(r.comercial_id, v.comercial_id),
    agencia_id   = COALESCE(r.agencia_id, v.agencia_id)
FROM public.visitas v
WHERE v.id = r.visita_id
  AND (r.comercial_id IS NULL OR r.agencia_id IS NULL);

CREATE INDEX IF NOT EXISTS idx_registro_regalos_comercial ON public.registro_regalos(comercial_id);
CREATE INDEX IF NOT EXISTS idx_registro_regalos_visita    ON public.registro_regalos(visita_id);

-- Un comercial solo registra regalos a su nombre (antes cualquier autenticado podía insertar cualquier cosa)
DROP POLICY IF EXISTS "Permitir insertar a comerciales" ON public.registro_regalos;
DROP POLICY IF EXISTS "comercial_crea_regalos" ON public.registro_regalos;
CREATE POLICY "comercial_crea_regalos" ON public.registro_regalos
  FOR INSERT TO authenticated
  WITH CHECK (comercial_id = auth.uid());

-- 2. comercial_ubicaciones_live: la migración 20260610 nunca se aplicó, así que
--    la ubicación en vivo del Radar GPS nunca funcionó.
CREATE TABLE IF NOT EXISTS public.comercial_ubicaciones_live (
  comercial_id UUID PRIMARY KEY REFERENCES public.usuarios(id) ON DELETE CASCADE,
  gps_lat      DECIMAL(10, 8) NOT NULL,
  gps_lng      DECIMAL(11, 8) NOT NULL,
  updated_at   TIMESTAMPTZ DEFAULT now()
);
ALTER TABLE public.comercial_ubicaciones_live ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "comerciales_upsert_propia_ubicacion" ON public.comercial_ubicaciones_live;
CREATE POLICY "comerciales_upsert_propia_ubicacion" ON public.comercial_ubicaciones_live
  FOR ALL TO authenticated
  USING (comercial_id = auth.uid())
  WITH CHECK (comercial_id = auth.uid());
-- (El admin la lee con el service role desde el servidor; no necesita política propia.)

-- 3. usuarios_perfil: era legible por CUALQUIERA en internet (rol "public",
--    incluido el anónimo), con nombres y teléfonos. Ahora solo usuarios con sesión.
DROP POLICY IF EXISTS "Public profiles are viewable by everyone." ON public.usuarios_perfil;
DROP POLICY IF EXISTS "perfiles_visibles_autenticados" ON public.usuarios_perfil;
CREATE POLICY "perfiles_visibles_autenticados" ON public.usuarios_perfil
  FOR SELECT TO authenticated
  USING (true);

COMMIT;

-- Verificación
SELECT
  (SELECT count(*) FROM information_schema.columns
    WHERE table_name = 'registro_regalos' AND column_name IN ('comercial_id', 'agencia_id')) AS regalos_columnas_ok, -- 2
  (SELECT count(*) FROM information_schema.tables
    WHERE table_name = 'comercial_ubicaciones_live') AS ubicacion_vivo_ok,                                      -- 1
  (SELECT count(*) FROM pg_policies
    WHERE tablename = 'usuarios_perfil' AND 'public' = ANY(roles)) AS perfiles_publicos;                         -- 0
