-- Ejecutada manualmente en producción el 2026-11-27 (resultado: 34 cerradas, índice creado).
-- Puede volver a ejecutarse: solo cierra visitas abiertas duplicadas o con más de 24 h.
-- Estado nuevo: 'cerrada_sistema' = visita que quedó abierta sin check-out y se cerró administrativamente
-- (no cuenta como completada; hora_checkout = hora_checkin).

BEGIN;

WITH ranked AS (
  SELECT id, hora_checkin,
         row_number() OVER (PARTITION BY comercial_id ORDER BY hora_checkin DESC) AS rn
  FROM visitas
  WHERE estado = 'abierta'
)
UPDATE visitas v
SET estado = 'cerrada_sistema',
    hora_checkout = v.hora_checkin,
    observaciones = COALESCE(v.observaciones || ' ', '') || '[Cerrada por el sistema: quedó abierta sin check-out]',
    updated_at = now()
FROM ranked r
WHERE v.id = r.id
  AND (r.rn > 1 OR r.hora_checkin < now() - interval '24 hours');

CREATE UNIQUE INDEX IF NOT EXISTS uq_visitas_una_abierta_por_comercial
  ON public.visitas (comercial_id)
  WHERE estado = 'abierta';

COMMIT;

-- Resumen
SELECT
  (SELECT count(*) FROM visitas WHERE estado = 'cerrada_sistema') AS visitas_cerradas_por_sistema,
  (SELECT count(*) FROM visitas WHERE estado = 'abierta') AS visitas_abiertas_ahora,
  (SELECT count(*) FROM pg_indexes WHERE indexname = 'uq_visitas_una_abierta_por_comercial') AS bloqueo_visitas_dobles;
