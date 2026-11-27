"use server"

import { createAdminClient } from "@/lib/supabase/server"
import { requireUser } from "@/lib/auth"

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

// ─── Cálculo de puntos a partir de las visitas reales ─────────────────────────
// Mismas reglas que cerrarVisita: +100 por cierre, -50 si el check-out quedó lejos
// de la agencia, +50 por notas completas (sin alerta), +150 si la agencia está en
// otra ciudad, y +200 una vez por día al cumplir la meta diaria (por defecto 8).

type VisitaPuntos = {
  comercial_id: string
  es_actividad: boolean | null
  hora_checkout: string | null
  created_at: string
  alerta_fraude_checkout: boolean | null
  observaciones: string | null
  proximo_paso: string | null
  agencias: { ciudad: string | null } | { ciudad: string | null }[] | null
}

const fmtDiaEC = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Guayaquil', year: 'numeric', month: '2-digit', day: '2-digit' })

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

function calcularPuntos(visitas: VisitaPuntos[], ciudadDe: Map<string, string>, metaDe: Map<string, number>) {
  const res = new Map<string, { puntos: number, visitas: number, actividades: number, diasConMeta: Set<string> }>()
  const porDia = new Map<string, number>() // `${comercial}|${dia}` -> cierres ese día

  for (const v of visitas) {
    const r = res.get(v.comercial_id) || { puntos: 0, visitas: 0, actividades: 0, diasConMeta: new Set<string>() }
    if (v.es_actividad) r.actividades++
    else r.visitas++

    const alerta = !!v.alerta_fraude_checkout
    let pts = 100
    if (alerta) pts -= 50
    const notas = (v.observaciones || '').trim().length > 10
    const paso = !!v.proximo_paso && v.proximo_paso !== 'none'
    if (notas && paso && !alerta) pts += 50

    const agencia = Array.isArray(v.agencias) ? v.agencias[0] : v.agencias
    const ciudadAgencia = (agencia?.ciudad || '').trim().toLowerCase()
    const ciudadComercial = (ciudadDe.get(v.comercial_id) || '').trim().toLowerCase()
    if (ciudadAgencia && ciudadComercial && ciudadAgencia !== ciudadComercial) pts += 150

    r.puntos += pts

    // Meta diaria: el bono se da una vez, en el cierre que alcanza la meta.
    // Igual que cerrarVisita, solo cuentan cierres con hora de salida.
    if (!v.hora_checkout) {
      res.set(v.comercial_id, r)
      continue
    }
    const dia = fmtDiaEC.format(new Date(v.hora_checkout))
    const clave = `${v.comercial_id}|${dia}`
    const n = (porDia.get(clave) || 0) + 1
    porDia.set(clave, n)
    const meta = metaDe.has(v.comercial_id) ? metaDe.get(v.comercial_id)! : 8
    if (meta > 0 && n === meta) {
      r.puntos += 200
      r.diasConMeta.add(dia)
    }

    res.set(v.comercial_id, r)
  }
  return res
}

/** Días laborables seguidos (lun-vie) con la meta cumplida, contando hacia atrás desde hoy o ayer. */
function rachaActual(diasConMeta: Set<string>, hoy: string): number {
  const d = new Date(`${hoy}T12:00:00Z`)
  const iso = () => d.toISOString().slice(0, 10)
  const retroceder = () => {
    do { d.setUTCDate(d.getUTCDate() - 1) } while (d.getUTCDay() === 0 || d.getUTCDay() === 6)
  }
  // Si hoy es fin de semana o hoy aún no cumple la meta, la racha se cuenta desde el día laborable anterior
  if (d.getUTCDay() === 0 || d.getUTCDay() === 6 || !diasConMeta.has(iso())) retroceder()
  let racha = 0
  while (diasConMeta.has(iso())) {
    racha++
    retroceder()
  }
  return racha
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
