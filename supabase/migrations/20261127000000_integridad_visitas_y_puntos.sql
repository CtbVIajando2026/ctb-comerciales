-- ============================================================================
-- Integridad de visitas y gamificación
-- Aplicar en Supabase (SQL Editor) ANTES o DESPUÉS del deploy: el código tiene
-- un fallback si la función todavía no existe.
-- ============================================================================

-- 1. Una sola visita/actividad abierta por comercial ---------------------------
--    Si ya hubiera duplicados abiertos, el índice no se crea y se avisa (NOTICE)
--    para limpiarlos primero sin romper la migración.
DO $$
BEGIN
  IF EXISTS (
    SELECT comercial_id FROM public.visitas
    WHERE estado = 'abierta'
    GROUP BY comercial_id HAVING count(*) > 1
  ) THEN
    RAISE NOTICE 'Hay comerciales con más de una visita abierta. Ciérralas y vuelve a ejecutar esta migración para crear el índice.';
  ELSE
    CREATE UNIQUE INDEX IF NOT EXISTS uq_visitas_una_abierta_por_comercial
      ON public.visitas (comercial_id)
      WHERE estado = 'abierta';
  END IF;
END $$;

-- 2. Un comercial solo puede actualizar sus visitas y no puede reasignarlas ---
--    (antes la política UPDATE no tenía WITH CHECK).
--    Revisa en Supabase > Authentication > Policies que no exista otra política
--    UPDATE sobre visitas con otro nombre que la deje más abierta.
DROP POLICY IF EXISTS "comercial_edita_visita" ON public.visitas;
CREATE POLICY "comercial_edita_visita" ON public.visitas
  FOR UPDATE
  USING (comercial_id = auth.uid())
  WITH CHECK (comercial_id = auth.uid());

-- 3. Gamificación atómica + reinicio mensual ---------------------------------
ALTER TABLE public.comercial_gamificacion
  ADD COLUMN IF NOT EXISTS mes_puntos TEXT; -- 'YYYY-MM' (hora Ecuador) al que pertenecen puntos_mes_actual

CREATE OR REPLACE FUNCTION public.sumar_puntos_gamificacion(
  p_comercial_id UUID,
  p_puntos       INTEGER,
  p_fecha        DATE,     -- fecha de hoy en Ecuador
  p_meta_hoy     BOOLEAN   -- true si este cierre alcanzó la meta diaria
)
RETURNS public.comercial_gamificacion
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_mes TEXT := to_char(p_fecha, 'YYYY-MM');
  v_row public.comercial_gamificacion;
BEGIN
  INSERT INTO public.comercial_gamificacion (comercial_id, mes_puntos)
  VALUES (p_comercial_id, v_mes)
  ON CONFLICT (comercial_id) DO NOTHING;

  -- Bloquea la fila: dos cierres simultáneos se suman en orden, sin perder puntos
  SELECT * INTO v_row FROM public.comercial_gamificacion
  WHERE comercial_id = p_comercial_id
  FOR UPDATE;

  UPDATE public.comercial_gamificacion SET
    puntos_mes_actual = CASE WHEN v_row.mes_puntos IS DISTINCT FROM v_mes
                             THEN p_puntos
                             ELSE puntos_mes_actual + p_puntos END,
    mes_puntos        = v_mes,
    xp_total          = xp_total + p_puntos,
    racha_dias        = CASE WHEN p_meta_hoy AND ultima_visita_fecha IS DISTINCT FROM p_fecha
                             THEN racha_dias + 1 ELSE racha_dias END,
    ultima_visita_fecha = CASE WHEN p_meta_hoy THEN p_fecha ELSE ultima_visita_fecha END,
    updated_at        = now()
  WHERE comercial_id = p_comercial_id
  RETURNING * INTO v_row;

  RETURN v_row;
END;
$$;

-- Solo el servidor (service_role) puede sumar puntos; un comercial no puede
-- llamarla desde el navegador para regalarse puntos.
REVOKE ALL ON FUNCTION public.sumar_puntos_gamificacion(UUID, INTEGER, DATE, BOOLEAN) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.sumar_puntos_gamificacion(UUID, INTEGER, DATE, BOOLEAN) TO service_role;
