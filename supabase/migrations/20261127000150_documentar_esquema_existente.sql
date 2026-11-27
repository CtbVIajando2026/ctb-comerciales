-- ============================================================================
-- Documenta tablas y columnas que existen en producción pero que se crearon a
-- mano en Supabase (no estaban en ninguna migración). Tomado del esquema real
-- el 2026-11-27.
-- En producción NO cambia nada (todo es IF NOT EXISTS); sirve para poder
-- reconstruir la base desde cero en otro entorno.
-- ============================================================================

-- Perfil extendido de usuario (la app lo lee primero; `usuarios` es el respaldo)
CREATE TABLE IF NOT EXISTS public.usuarios_perfil (
  id              UUID PRIMARY KEY,                -- = auth.users.id
  rol             TEXT NOT NULL DEFAULT 'comercial',
  nombre_completo TEXT NOT NULL,
  telefono        TEXT,
  ciudad_zona     TEXT,
  activo          BOOLEAN DEFAULT true,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);
ALTER TABLE public.usuarios_perfil ENABLE ROW LEVEL SECURITY;

-- Catálogo de regalos/souvenirs que se pueden entregar en visitas
CREATE TABLE IF NOT EXISTS public.catalogo_regalos (
  id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  nombre     TEXT NOT NULL,
  categoria  TEXT,
  estado     BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT now()
);
ALTER TABLE public.catalogo_regalos ENABLE ROW LEVEL SECURITY;

-- Tabla antigua de entregas (la app actual usa registro_regalos; no se usa en código)
CREATE TABLE IF NOT EXISTS public.visita_entregas (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  visita_id   UUID REFERENCES public.visitas(id),
  regalo_id   UUID REFERENCES public.catalogo_regalos(id),
  cantidad    INTEGER DEFAULT 1,
  entregado_a TEXT,
  created_at  TIMESTAMPTZ DEFAULT now()
);
ALTER TABLE public.visita_entregas ENABLE ROW LEVEL SECURITY;

-- Columnas agregadas a mano después de la migración inicial
ALTER TABLE public.agencias
  ADD COLUMN IF NOT EXISTS temperatura       TEXT DEFAULT 'activa',
  ADD COLUMN IF NOT EXISTS fecha_aniversario DATE;

ALTER TABLE public.agencia_contactos
  ADD COLUMN IF NOT EXISTS fecha_cumpleanos DATE;

ALTER TABLE public.visitas
  ADD COLUMN IF NOT EXISTS es_actividad              BOOLEAN DEFAULT false,
  ADD COLUMN IF NOT EXISTS titulo_actividad          TEXT,
  ADD COLUMN IF NOT EXISTS solicitante_actividad     TEXT,
  ADD COLUMN IF NOT EXISTS distancia_checkin_metros  NUMERIC,
  ADD COLUMN IF NOT EXISTS alerta_fraude_checkin     BOOLEAN DEFAULT false,
  ADD COLUMN IF NOT EXISTS distancia_checkout_metros NUMERIC,
  ADD COLUMN IF NOT EXISTS alerta_fraude_checkout    BOOLEAN DEFAULT false;

-- En producción visitas.agencia_id admite NULL (las actividades internas no tienen agencia)
ALTER TABLE public.visitas ALTER COLUMN agencia_id DROP NOT NULL;

-- Notas sobre diferencias con 00000000000000_init.sql:
-- * El trigger tr_verificacion_gps / calcular_verificacion_gps NO existe en
--   producción. Las alertas GPS las calcula la app (alerta_fraude_*), y el
--   aprendizaje de coordenadas de agencia se hace en iniciarVisita.
-- * La política de `usuarios` en producción es "todos_ven_usuarios"
--   (SELECT para authenticated), no las de init.sql.
-- * registro_regalos en producción tenía otra estructura; ver 20261127000200.
