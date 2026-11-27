'use server'

import { createAdminClient } from '@/lib/supabase/server'
import { requireAdmin } from '@/lib/auth'
import { calcularFicha, type VisitaFicha, type GastoFicha } from '@/lib/ficha360'

const fmtDia = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Guayaquil', year: 'numeric', month: '2-digit', day: '2-digit' })
const sumarDias = (dia: string, n: number) => {
  const d = new Date(`${dia}T12:00:00Z`)
  d.setUTCDate(d.getUTCDate() + n)
  return d.toISOString().slice(0, 10)
}
const inicioDia = (dia: string) => new Date(`${dia}T00:00:00-05:00`).toISOString()
const DIAS_HISTORIAL = 180

/** Normaliza el periodo pedido; por defecto, el mes actual en Ecuador. */
function normalizarPeriodo(desde?: string, hasta?: string) {
  const hoy = fmtDia.format(new Date())
  const ok = (s?: string) => !!s && /^\d{4}-\d{2}-\d{2}$/.test(s)
  let d = ok(desde) ? desde! : `${hoy.slice(0, 7)}-01`
  let h = ok(hasta) ? hasta! : (() => {
    const [y, m] = hoy.split('-').map(Number)
    return new Date(Date.UTC(y, m, 0)).toISOString().slice(0, 10) // último día del mes
  })()
  if (h < d) [d, h] = [h, d]
  const largo = Math.round((Date.parse(h) - Date.parse(d)) / 86_400_000) + 1
  return { hoy, desde: d, hasta: h, anteriorDesde: sumarDias(d, -largo), anteriorHasta: sumarDias(d, -1) }
}

async function leerVisitas(supabase: any, comercialId: string, desde: string, hastaExcl: string): Promise<VisitaFicha[]> {
  const filas: any[] = []
  for (let i = 0; ; i += 1000) {
    const { data, error } = await supabase
      .from('visitas')
      .select(`id, es_actividad, titulo_actividad, estado, hora_checkin, hora_checkout, gps_lat, gps_lng,
               alerta_fraude_checkin, alerta_fraude_checkout, temas, proximo_paso, proximo_paso_fecha,
               agencia:agencias(id, nombre, ciudad)`)
      .eq('comercial_id', comercialId)
      .gte('hora_checkin', inicioDia(desde))
      .lt('hora_checkin', inicioDia(hastaExcl))
      .order('hora_checkin', { ascending: true })
      .order('id', { ascending: true })
      .range(i, i + 999)
    if (error) throw new Error(`No se pudieron leer las visitas: ${error.message}`)
    filas.push(...(data || []))
    if (!data || data.length < 1000) break
  }
  return filas.map(f => ({ ...f, agencia: Array.isArray(f.agencia) ? f.agencia[0] || null : f.agencia }))
}

/** Datos de la Ficha 360 de un comercial para un periodo (solo admin). */
export async function obtenerFicha360(comercialId: string, desde?: string, hasta?: string) {
  await requireAdmin()
  const supabase = await createAdminClient()
  const p = normalizarPeriodo(desde, hasta)

  const [{ data: perfil }, { data: usuario }, { data: meta }, { data: comerciales }] = await Promise.all([
    supabase.from('usuarios_perfil').select('id, nombre_completo, ciudad_zona, telefono, rol, activo').eq('id', comercialId).maybeSingle(),
    supabase.from('usuarios').select('id, nombre, zona, rol').eq('id', comercialId).maybeSingle(),
    supabase.from('metas_comerciales').select('visitas_diarias, activa').eq('comercial_id', comercialId).maybeSingle(),
    supabase.from('usuarios_perfil').select('id, nombre_completo').eq('rol', 'comercial').order('nombre_completo'),
  ])
  if (!perfil && !usuario) return null

  const nombre = perfil?.nombre_completo || usuario?.nombre || 'Comercial'
  const ciudad = perfil?.ciudad_zona || usuario?.zona || null

  // Una sola lectura: historial (180 días o desde el periodo anterior) hasta el fin del periodo
  const historialDesde = [sumarDias(p.hoy, -DIAS_HISTORIAL), p.anteriorDesde].sort()[0]
  const todas = await leerVisitas(supabase, comercialId, historialDesde, sumarDias(p.hasta, 1))
  const enRango = (v: VisitaFicha, a: string, b: string) => { const d = fmtDia.format(new Date(v.hora_checkin)); return d >= a && d <= b }
  const visitas = todas.filter(v => enRango(v, p.desde, p.hasta))
  const visitasAnteriores = todas.filter(v => enRango(v, p.anteriorDesde, p.anteriorHasta))
  const historial = todas.filter(v => fmtDia.format(new Date(v.hora_checkin)) < p.desde)

  const [{ data: gastos }, { data: agenciasZona }] = await Promise.all([
    supabase.from('registro_regalos')
      .select('visita_id, agencia_id, tipo, costo, cantidad')
      .eq('comercial_id', comercialId)
      .gte('created_at', inicioDia(p.desde))
      .lt('created_at', inicioDia(sumarDias(p.hasta, 1))),
    ciudad
      ? supabase.from('agencias').select('id, nombre').eq('activa', true).ilike('ciudad', ciudad.trim())
      : Promise.resolve({ data: [] as { id: string, nombre: string }[] }),
  ])

  const ficha = calcularFicha({
    desde: p.desde, hasta: p.hasta, hoy: p.hoy,
    meta: meta && meta.activa !== false ? meta.visitas_diarias : 0,
    visitas, visitasAnteriores, historial,
    gastos: (gastos || []) as GastoFicha[],
    agenciasZona: agenciasZona || [],
  })

  return {
    comercial: { id: comercialId, nombre, ciudad, telefono: perfil?.telefono || null },
    meta: meta && meta.activa !== false ? meta.visitas_diarias : 0,
    periodo: p,
    comerciales: (comerciales || []).map(c => ({ id: c.id, nombre: c.nombre_completo })),
    ficha,
  }
}
