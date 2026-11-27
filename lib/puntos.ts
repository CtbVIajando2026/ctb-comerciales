/**
 * Cálculo de puntos del ranking a partir de las visitas reales.
 * Está separado de las acciones del servidor para poder probarlo (lib/puntos.test.ts).
 */
// ─── Cálculo de puntos a partir de las visitas reales ─────────────────────────
// Mismas reglas que cerrarVisita: +100 por cierre, -50 si el check-out quedó lejos
// de la agencia, +50 por notas completas (sin alerta), +150 si la agencia está en
// otra ciudad, y +200 una vez por día al cumplir la meta diaria (por defecto 8).

export type VisitaPuntos = {
  comercial_id: string
  es_actividad: boolean | null
  hora_checkout: string | null
  created_at: string
  alerta_fraude_checkout: boolean | null
  observaciones: string | null
  proximo_paso: string | null
  agencias: { ciudad: string | null } | { ciudad: string | null }[] | null
}

export const fmtDiaEC = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Guayaquil', year: 'numeric', month: '2-digit', day: '2-digit' })

export function calcularPuntos(visitas: VisitaPuntos[], ciudadDe: Map<string, string>, metaDe: Map<string, number>) {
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
export function rachaActual(diasConMeta: Set<string>, hoy: string): number {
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

