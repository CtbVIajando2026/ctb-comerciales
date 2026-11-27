/**
 * Ficha 360 del comercial: indicadores, comparación con el periodo anterior y
 * "tarjetas inteligentes" (hallazgos) a partir de sus visitas.
 *
 * Es lógica pura (sin base de datos) para poder probarla: lib/ficha360.test.ts.
 * Todas las fechas se interpretan en hora de Ecuador.
 */
import { calcularDistanciaMetros } from './geolocation'
import { calcularHorasMuertas } from './timeTracking'

export interface VisitaFicha {
  id: string
  es_actividad: boolean | null
  titulo_actividad: string | null
  estado: string
  hora_checkin: string
  hora_checkout: string | null
  gps_lat: number | string | null
  gps_lng: number | string | null
  alerta_fraude_checkin: boolean | null
  alerta_fraude_checkout: boolean | null
  temas: string[] | null
  proximo_paso: string | null
  proximo_paso_fecha: string | null
  agencia: { id: string, nombre: string, ciudad: string | null } | null
}

export interface GastoFicha { visita_id: string | null, agencia_id: string | null, tipo: string, costo: number | string | null, cantidad: number | null }
export interface AgenciaZona { id: string, nombre: string }

export interface EntradaFicha {
  desde: string            // YYYY-MM-DD (incluido)
  hasta: string            // YYYY-MM-DD (incluido)
  hoy: string              // YYYY-MM-DD en Ecuador
  meta: number             // visitas diarias (0 = sin meta)
  visitas: VisitaFicha[]           // visitas del periodo
  visitasAnteriores: VisitaFicha[] // mismo largo, inmediatamente antes
  historial: VisitaFicha[]         // últimos meses (para "agencias sin visitar")
  gastos: GastoFicha[]             // gastos y entregas del periodo
  agenciasZona: AgenciaZona[]      // agencias activas de su ciudad
}

export type TonoHallazgo = 'positivo' | 'atencion' | 'alerta' | 'info'
export interface Hallazgo { id: string, tono: TonoHallazgo, titulo: string, detalle: string }

const fmtDia = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Guayaquil', year: 'numeric', month: '2-digit', day: '2-digit' })
export const diaEC = (iso: string) => fmtDia.format(new Date(iso))

const UMBRAL_LARGA_MIN = 60
const UMBRAL_CORTA_MIN = 5
const UMBRAL_RUTA_KM = 25
const DIAS_SIN_VISITAR = 30
const UMBRAL_REPETIDA = 4

const minutos = (v: VisitaFicha) =>
  v.hora_checkout ? Math.max(0, Math.round((Date.parse(v.hora_checkout) - Date.parse(v.hora_checkin)) / 60000)) : null

const valida = (v: VisitaFicha) => v.estado === 'completada' || v.estado === 'abierta'

/** Días lunes-viernes entre dos fechas YYYY-MM-DD (incluidas). */
export function diasLaborables(desde: string, hasta: string): string[] {
  const dias: string[] = []
  const d = new Date(`${desde}T12:00:00Z`)
  const fin = new Date(`${hasta}T12:00:00Z`)
  while (d <= fin) {
    const dow = d.getUTCDay()
    if (dow !== 0 && dow !== 6) dias.push(d.toISOString().slice(0, 10))
    d.setUTCDate(d.getUTCDate() + 1)
  }
  return dias
}

/** Variación porcentual (null si no hay base para comparar). */
export const variacion = (actual: number, anterior: number) =>
  anterior > 0 ? Math.round(((actual - anterior) / anterior) * 100) : null

function resumen(visitas: VisitaFicha[]) {
  const v = visitas.filter(valida)
  const ag = v.filter(x => !x.es_actividad)
  const act = v.filter(x => !!x.es_actividad)
  const durAg = ag.map(minutos).filter((m): m is number => m !== null)
  const minAg = durAg.reduce((a, b) => a + b, 0)
  return {
    visitas: ag.length,
    actividades: act.length,
    agencias: new Set(ag.map(x => x.agencia?.id).filter(Boolean)).size,
    minutosAgencias: minAg,
    minutosActividades: act.map(minutos).filter((m): m is number => m !== null).reduce((a, b) => a + b, 0),
    promedioVisita: durAg.length ? Math.round(minAg / durAg.length) : 0,
  }
}

export function calcularFicha(e: EntradaFicha) {
  const validas = e.visitas.filter(valida)
  const ag = validas.filter(v => !v.es_actividad)
  const act = validas.filter(v => !!v.es_actividad)
  const actual = resumen(e.visitas)
  const anterior = resumen(e.visitasAnteriores)

  // ── Días ────────────────────────────────────────────────────────────────
  const finEval = e.hasta < e.hoy ? e.hasta : e.hoy
  const laborables = e.desde <= finEval ? diasLaborables(e.desde, finEval) : []
  const porDia = new Map<string, VisitaFicha[]>()
  for (const v of validas) {
    const d = diaEC(v.hora_checkin)
    porDia.set(d, [...(porDia.get(d) || []), v])
  }
  const diasTrabajados = porDia.size
  const visitasCompletadasPorDia = new Map<string, number>()
  for (const v of ag) if (v.estado === 'completada' && v.hora_checkout) {
    const d = diaEC(v.hora_checkout)
    visitasCompletadasPorDia.set(d, (visitasCompletadasPorDia.get(d) || 0) + 1)
  }
  const diasMeta = e.meta > 0 ? laborables.filter(d => (visitasCompletadasPorDia.get(d) || 0) >= e.meta).length : 0
  const diasSinVisitas = laborables.filter(d => !(visitasCompletadasPorDia.get(d) || 0)).length

  // Serie diaria para el gráfico
  const serie = (e.desde <= finEval ? diasLaborables(e.desde, finEval) : []).map(d => ({
    dia: d,
    visitas: (porDia.get(d) || []).filter(v => !v.es_actividad).length,
    actividades: (porDia.get(d) || []).filter(v => !!v.es_actividad).length,
  }))

  // ── Agencias ────────────────────────────────────────────────────────────
  const gastoPorVisita = new Map<string, number>()
  let gastoTotal = 0
  let souvenirs = 0
  for (const g of e.gastos) {
    if (g.tipo === 'souvenir') { souvenirs += Number(g.cantidad) || 0; continue }
    const c = Number(g.costo) || 0
    gastoTotal += c
    if (g.visita_id) gastoPorVisita.set(g.visita_id, (gastoPorVisita.get(g.visita_id) || 0) + c)
  }

  type FilaAgencia = { id: string, nombre: string, ciudad: string | null, visitas: number, minutos: number, ultima: string, gastos: number, alertas: number }
  const agencias = new Map<string, FilaAgencia>()
  for (const v of ag) {
    if (!v.agencia) continue
    const f = agencias.get(v.agencia.id) || { id: v.agencia.id, nombre: v.agencia.nombre, ciudad: v.agencia.ciudad, visitas: 0, minutos: 0, ultima: v.hora_checkin, gastos: 0, alertas: 0 }
    f.visitas++
    f.minutos += minutos(v) || 0
    if (v.hora_checkin > f.ultima) f.ultima = v.hora_checkin
    f.gastos += gastoPorVisita.get(v.id) || 0
    if (v.alerta_fraude_checkin || v.alerta_fraude_checkout) f.alertas++
    agencias.set(v.agencia.id, f)
  }
  const tablaAgencias = [...agencias.values()].sort((a, b) => b.visitas - a.visitas || b.minutos - a.minutos)

  // ── Calidad del tiempo ──────────────────────────────────────────────────
  const largas = ag.filter(v => (minutos(v) ?? 0) > UMBRAL_LARGA_MIN)
  const cortas = ag.filter(v => { const m = minutos(v); return m !== null && m < UMBRAL_CORTA_MIN })
  const alertasGps = ag.filter(v => v.alerta_fraude_checkin || v.alerta_fraude_checkout)

  // Kilómetros por día: distancia entre check-ins consecutivos con GPS
  const kmPorDia: { dia: string, km: number }[] = []
  for (const [dia, lista] of porDia) {
    const puntos = lista
      .filter(v => v.gps_lat != null && v.gps_lng != null)
      .sort((a, b) => a.hora_checkin.localeCompare(b.hora_checkin))
    let m = 0
    for (let i = 1; i < puntos.length; i++) {
      m += calcularDistanciaMetros(Number(puntos[i - 1].gps_lat), Number(puntos[i - 1].gps_lng), Number(puntos[i].gps_lat), Number(puntos[i].gps_lng))
    }
    kmPorDia.push({ dia, km: Math.round(m / 100) / 10 })
  }
  kmPorDia.sort((a, b) => a.dia.localeCompare(b.dia))
  const rutasLargas = kmPorDia.filter(d => d.km > UMBRAL_RUTA_KM)
  const kmTotal = Math.round(kmPorDia.reduce((a, d) => a + d.km, 0) * 10) / 10

  // Tiempo sin registrar (jornada 09:00-18:00) en días laborables con algún registro
  const horasMuertas = laborables.filter(d => porDia.has(d)).map(d => ({
    dia: d,
    minutos: calcularHorasMuertas(
      (porDia.get(d) || []).map(v => ({ hora_checkin: v.hora_checkin, hora_checkout: v.hora_checkout })), d
    ),
  }))
  const promedioMuerto = horasMuertas.length ? Math.round(horasMuertas.reduce((a, h) => a + h.minutos, 0) / horasMuertas.length) : 0

  // ── Actividades internas y motivos ──────────────────────────────────────
  const porActividad = new Map<string, number>()
  for (const v of act) {
    const k = (v.titulo_actividad || 'Otra').trim()
    porActividad.set(k, (porActividad.get(k) || 0) + (minutos(v) || 0))
  }
  const tiempoActividades = [...porActividad.entries()].map(([nombre, min]) => ({ nombre, minutos: min })).sort((a, b) => b.minutos - a.minutos)

  const motivosMap = new Map<string, number>()
  for (const v of ag) {
    const m = (v.temas?.[0] || 'Sin motivo').trim()
    motivosMap.set(m, (motivosMap.get(m) || 0) + 1)
  }
  const motivos = [...motivosMap.entries()].map(([nombre, n]) => ({ nombre, visitas: n })).sort((a, b) => b.visitas - a.visitas)

  // ── Cartera: agencias de su zona sin visitar ─────────────────────────────
  const ultimaVisita = new Map<string, string>()
  for (const v of [...e.historial, ...e.visitas]) {
    if (v.es_actividad || !v.agencia || !valida(v)) continue
    const prev = ultimaVisita.get(v.agencia.id)
    if (!prev || v.hora_checkin > prev) ultimaVisita.set(v.agencia.id, v.hora_checkin)
  }
  const limite = Date.parse(`${e.hoy}T12:00:00Z`) - DIAS_SIN_VISITAR * 86_400_000
  const sinVisitar = e.agenciasZona
    .map(a => ({ ...a, ultima: ultimaVisita.get(a.id) || null }))
    .filter(a => !a.ultima || Date.parse(a.ultima) < limite)
    .sort((a, b) => (a.ultima || '').localeCompare(b.ultima || ''))

  // ── Seguimientos (próximos pasos) ────────────────────────────────────────
  const seguimientos = ag
    .filter(v => v.proximo_paso && v.proximo_paso !== 'none' && v.proximo_paso_fecha)
    .map(v => ({ agencia: v.agencia?.nombre || '—', paso: v.proximo_paso!, fecha: v.proximo_paso_fecha!.slice(0, 10), vencido: v.proximo_paso_fecha!.slice(0, 10) < e.hoy }))
    .sort((a, b) => a.fecha.localeCompare(b.fecha))

  // ── Hallazgos ────────────────────────────────────────────────────────────
  const hallazgos: Hallazgo[] = []
  const pct = (n: number, d: number) => (d ? Math.round((n / d) * 100) : 0)
  const fmtMin = (m: number) => m >= 60 ? `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} min` : ''}` : `${m} min`

  const top = tablaAgencias[0]
  if (top && actual.visitas >= 3) {
    const share = pct(top.visitas, actual.visitas)
    hallazgos.push({
      id: 'mas-visitada', tono: share >= 30 ? 'atencion' : 'info',
      titulo: `Más visitada: ${top.nombre}`,
      detalle: `${top.visitas} visitas (${share}% del total) y ${fmtMin(top.minutos)} en la agencia.${share >= 30 ? ' Mucha concentración en una sola agencia: revisar si el resultado lo justifica.' : ''}`,
    })
  }
  const topTiempo = [...tablaAgencias].sort((a, b) => b.minutos - a.minutos)[0]
  if (topTiempo && topTiempo.id !== top?.id && topTiempo.minutos >= 60) {
    hallazgos.push({ id: 'mas-tiempo', tono: 'info', titulo: `Más horas en: ${topTiempo.nombre}`, detalle: `${fmtMin(topTiempo.minutos)} en ${topTiempo.visitas} visita(s), ${pct(topTiempo.minutos, actual.minutosAgencias)}% de su tiempo en agencias.` })
  }
  const repetidas = tablaAgencias.filter(a => a.visitas >= UMBRAL_REPETIDA)
  if (repetidas.length) {
    hallazgos.push({ id: 'repetidas', tono: 'atencion', titulo: `${repetidas.length} agencia(s) visitadas ${UMBRAL_REPETIDA}+ veces`, detalle: `${repetidas.slice(0, 4).map(a => `${a.nombre} (${a.visitas})`).join(', ')}. Cruzar con ventas para saber si ese tiempo rinde.` })
  }
  if (largas.length) {
    hallazgos.push({ id: 'largas', tono: 'atencion', titulo: `${largas.length} visita(s) de más de 1 h`, detalle: `La más larga: ${fmtMin(Math.max(...largas.map(v => minutos(v) || 0)))}. Ver si fueron reuniones planificadas o se dejaron abiertas.` })
  }
  if (cortas.length) {
    hallazgos.push({ id: 'cortas', tono: 'atencion', titulo: `${cortas.length} visita(s) de menos de 5 min`, detalle: 'Pueden ser agencias cerradas o registros para cumplir la meta.' })
  }
  if (alertasGps.length) {
    hallazgos.push({ id: 'gps', tono: 'alerta', titulo: `${alertasGps.length} registro(s) lejos de la agencia`, detalle: `${pct(alertasGps.length, actual.visitas)}% de sus visitas tuvo el check-in o check-out a más de 500 m de la agencia.` })
  }
  if (rutasLargas.length) {
    hallazgos.push({ id: 'rutas', tono: 'atencion', titulo: `${rutasLargas.length} día(s) con rutas de más de ${UMBRAL_RUTA_KM} km`, detalle: `Máximo ${Math.max(...rutasLargas.map(r => r.km))} km en un día. Revisar si la ruta estaba bien planificada.` })
  }
  if (promedioMuerto >= 60) {
    hallazgos.push({ id: 'muertas', tono: promedioMuerto >= 120 ? 'alerta' : 'atencion', titulo: `${fmtMin(promedioMuerto)} diarios sin registrar`, detalle: 'Promedio de tiempo de la jornada (09:00–18:00) sin visitas ni actividades registradas.' })
  }
  if (sinVisitar.length) {
    hallazgos.push({ id: 'cartera', tono: 'atencion', titulo: `${sinVisitar.length} agencia(s) de su zona sin visitar en ${DIAS_SIN_VISITAR}+ días`, detalle: `${sinVisitar.slice(0, 4).map(a => a.nombre).join(', ')}${sinVisitar.length > 4 ? '…' : ''}` })
  }
  if (e.meta > 0 && laborables.length) {
    const p = pct(diasMeta, laborables.length)
    hallazgos.push({ id: 'meta', tono: p >= 80 ? 'positivo' : p >= 50 ? 'info' : 'alerta', titulo: `Meta cumplida ${diasMeta} de ${laborables.length} días laborables`, detalle: `${p}% de cumplimiento (meta: ${e.meta} visitas por día).${diasSinVisitas ? ` ${diasSinVisitas} día(s) sin ninguna visita.` : ''}` })
  }
  const vVis = variacion(actual.visitas, anterior.visitas)
  if (vVis !== null && Math.abs(vVis) >= 15) {
    hallazgos.push({ id: 'tendencia', tono: vVis > 0 ? 'positivo' : 'atencion', titulo: `${vVis > 0 ? 'Subió' : 'Bajó'} ${Math.abs(vVis)}% en visitas`, detalle: `${actual.visitas} visitas frente a ${anterior.visitas} en el periodo anterior.` })
  }
  const vencidos = seguimientos.filter(s => s.vencido)
  if (vencidos.length) {
    hallazgos.push({ id: 'seguimientos', tono: 'atencion', titulo: `${vencidos.length} seguimiento(s) con fecha vencida`, detalle: vencidos.slice(0, 3).map(s => `${s.agencia}: ${s.paso.replace(/_/g, ' ')}`).join(' · ') })
  }
  const ordenTono: Record<TonoHallazgo, number> = { alerta: 0, atencion: 1, info: 2, positivo: 3 }
  hallazgos.sort((a, b) => ordenTono[a.tono] - ordenTono[b.tono])

  // Puntos para la reunión
  const fortalezas: string[] = []
  const mejorar: string[] = []
  if (vVis !== null && vVis >= 10) fortalezas.push(`Más visitas que el periodo anterior (+${vVis}%).`)
  if (e.meta > 0 && laborables.length && diasMeta / laborables.length >= 0.8) fortalezas.push('Cumple la meta diaria de forma constante.')
  if (!alertasGps.length && actual.visitas >= 5) fortalezas.push('Sin alertas de ubicación: registros confiables.')
  if (actual.agencias >= 10) fortalezas.push(`Buena cobertura: ${actual.agencias} agencias distintas.`)
  if (alertasGps.length) mejorar.push('Registrar el check-in y check-out estando en la agencia.')
  if (promedioMuerto >= 60) mejorar.push('Reducir el tiempo sin registrar durante la jornada.')
  if (sinVisitar.length) mejorar.push(`Planificar visitas a las ${sinVisitar.length} agencias de su zona que no visita hace tiempo.`)
  if (repetidas.length) mejorar.push('Evaluar si las agencias que visita muchas veces generan ventas.')
  if (cortas.length >= 3) mejorar.push('Evitar visitas de pocos minutos sin resultado.')
  if (e.meta > 0 && laborables.length && diasMeta / laborables.length < 0.5) mejorar.push('Subir la cantidad de visitas diarias para acercarse a la meta.')

  return {
    actual, anterior,
    variaciones: {
      visitas: vVis,
      agencias: variacion(actual.agencias, anterior.agencias),
      horas: variacion(actual.minutosAgencias, anterior.minutosAgencias),
      promedio: variacion(actual.promedioVisita, anterior.promedioVisita),
    },
    dias: { laborables: laborables.length, trabajados: diasTrabajados, conMeta: diasMeta, sinVisitas: diasSinVisitas },
    gastos: { total: Math.round(gastoTotal * 100) / 100, souvenirs },
    alertasGps: alertasGps.length,
    largas: largas.length, cortas: cortas.length,
    rutas: { kmTotal, kmPorDia, largas: rutasLargas.length },
    tiempoSinRegistrarPromedio: promedioMuerto,
    serie, tablaAgencias, tiempoActividades, motivos, sinVisitar, seguimientos,
    hallazgos, fortalezas, mejorar,
  }
}

export type Ficha360 = ReturnType<typeof calcularFicha>
