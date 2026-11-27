"use server"

import { createAdminClient } from "@/lib/supabase/server"
import { requireUser } from "@/lib/auth"
import { calcularPuntos, rachaActual, type VisitaPuntos } from "@/lib/puntos"

export async function obtenerRankingAgregado(timeFilter: string, filtroZona: string) {
  await requireUser()
  const supabase = await createAdminClient()
  
  const now = new Date()
  const formatter = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Guayaquil', year: 'numeric', month: '2-digit', day: '2-digit' })
  const parts = formatter.formatToParts(now)
  const y = parts.find(p => p.type === 'year')?.value || '2026'
  const m = parts.find(p => p.type === 'month')?.value || '01'
  const d = parts.find(p => p.type === 'day')?.value || '01'
  const ecNowDateStr = `${y}-${m}-${d}`

  let gteStr = ""
  let lteStr = ""

  if (timeFilter.length === 7) { // YYYY-MM
    const [year, month] = timeFilter.split('-')
    gteStr = `${year}-${month}-01T00:00:00-05:00`
    
    // Calcular siguiente mes manualmente para evitar bugs de timezone UTC
    let nextY = parseInt(year)
    let nextM = parseInt(month) + 1
    if (nextM > 12) {
      nextM = 1
      nextY++
    }
    lteStr = `${nextY}-${nextM.toString().padStart(2, '0')}-01T00:00:00-05:00`
  } else if (timeFilter.length === 4) { // YYYY
    gteStr = `${timeFilter}-01-01T00:00:00-05:00`
    const nextYear = parseInt(timeFilter) + 1
    lteStr = `${nextYear}-01-01T00:00:00-05:00` 
  }

  // Visitas completadas del periodo, leídas por páginas (Supabase corta en 1000 filas)
  const periodo = await leerVisitasCompletadas(supabase, gteStr, lteStr)
  // Todas las completadas (para la experiencia/nivel acumulado y la racha)
  const historico = await leerVisitasCompletadas(supabase, '', '')

  const { data: perfiles } = await supabase.from('usuarios_perfil').select('id, ciudad_zona')
  const { data: usuarios } = await supabase.from('usuarios').select('id, zona')
  const { data: metas } = await supabase.from('metas_comerciales').select('comercial_id, visitas_diarias, activa')

  const ciudadDe = new Map<string, string>()
  for (const u of usuarios || []) if (u.zona) ciudadDe.set(u.id, u.zona)
  for (const p of perfiles || []) if (p.ciudad_zona) ciudadDe.set(p.id, p.ciudad_zona)
  const metaDe = new Map<string, number>()
  for (const m of metas || []) if (m.activa !== false) metaDe.set(m.comercial_id, m.visitas_diarias)

  const filtrarZona = (v: VisitaPuntos) =>
    filtroZona === 'Global' || (ciudadDe.get(v.comercial_id) || '') === filtroZona

  const ptsPeriodo = calcularPuntos(periodo.filter(filtrarZona), ciudadDe, metaDe)
  const ptsHistorico = calcularPuntos(historico, ciudadDe, metaDe)

  const ids = new Set<string>([...ptsPeriodo.keys(), ...ptsHistorico.keys()])
  return Array.from(ids).map(id => {
    const p = ptsPeriodo.get(id)
    const h = ptsHistorico.get(id)
    return {
      comercial_id: id,
      visitas: p?.visitas || 0,
      actividades: p?.actividades || 0,
      puntos_mes_actual: p?.puntos || 0,   // puntos del periodo elegido
      xp_total: h?.puntos || 0,            // experiencia acumulada (nivel)
      racha_dias: h ? rachaActual(h.diasConMeta, ecNowDateStr) : 0,
    }
  })
}


async function leerVisitasCompletadas(supabase: any, gteStr: string, ltStr: string): Promise<VisitaPuntos[]> {
  const filas: VisitaPuntos[] = []
  const TAM = 1000
  for (let desde = 0; ; desde += TAM) {
    let q = supabase
      .from('visitas')
      .select('comercial_id, es_actividad, hora_checkout, created_at, alerta_fraude_checkout, observaciones, proximo_paso, agencias(ciudad)')
      .eq('estado', 'completada')
    if (gteStr) q = q.gte('created_at', gteStr)
    if (ltStr) q = q.lt('created_at', ltStr)
    const { data, error } = await q.order('created_at', { ascending: true }).order('id', { ascending: true }).range(desde, desde + TAM - 1)
    if (error) {
      console.error('Error leyendo visitas para el ranking:', error)
      break
    }
    filas.push(...(data || []))
    if (!data || data.length < TAM) break
  }
  return filas
}

/**
 * Lista mínima de comerciales activos para el ranking (lo ven comerciales y admin).
 * No incluye visitas, alertas ni datos de contacto.
 */
export async function obtenerComercialesRanking() {
  await requireUser()
  const supabase = await createAdminClient()
  const { data } = await supabase
    .from("usuarios_perfil")
    .select("id, nombre_completo, ciudad_zona, activo")
    .eq("rol", "comercial")
  return { comerciales: data || [] }
}
