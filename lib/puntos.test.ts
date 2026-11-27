import { describe, it, expect } from 'vitest'
import { calcularPuntos, rachaActual, type VisitaPuntos } from './puntos'

// Visita completada base; cada prueba cambia solo lo que necesita
function visita(p: Partial<VisitaPuntos> = {}): VisitaPuntos {
  return {
    comercial_id: 'c1',
    es_actividad: false,
    hora_checkout: '2026-11-25T15:00:00Z', // 10:00 en Ecuador
    created_at: '2026-11-25T14:30:00Z',
    alerta_fraude_checkout: false,
    observaciones: null,
    proximo_paso: null,
    agencias: { ciudad: 'Cuenca' },
    ...p,
  }
}

const ciudades = new Map([['c1', 'Cuenca']])
const sinMeta = new Map([['c1', 0]])

describe('calcularPuntos', () => {
  it('da 100 puntos por cada cierre', () => {
    const r = calcularPuntos([visita(), visita()], ciudades, sinMeta).get('c1')!
    expect(r.puntos).toBe(200)
    expect(r.visitas).toBe(2)
  })

  it('cuenta las actividades internas aparte, pero también suman 100', () => {
    const r = calcularPuntos([visita({ es_actividad: true })], ciudades, sinMeta).get('c1')!
    expect(r.actividades).toBe(1)
    expect(r.visitas).toBe(0)
    expect(r.puntos).toBe(100)
  })

  it('resta 50 si el check-out quedó lejos de la agencia', () => {
    const r = calcularPuntos([visita({ alerta_fraude_checkout: true })], ciudades, sinMeta).get('c1')!
    expect(r.puntos).toBe(50)
  })

  it('suma 50 con notas de más de 10 letras y próximo paso', () => {
    const v = visita({ observaciones: 'Interesados en Turquía 2027', proximo_paso: 'enviar_proforma' })
    expect(calcularPuntos([v], ciudades, sinMeta).get('c1')!.puntos).toBe(150)
  })

  it('no da el bono de notas si el próximo paso es "none" o si hubo alerta', () => {
    const sinPaso = visita({ observaciones: 'Interesados en Turquía 2027', proximo_paso: 'none' })
    const conAlerta = visita({ observaciones: 'Interesados en Turquía 2027', proximo_paso: 'llamada', alerta_fraude_checkout: true })
    expect(calcularPuntos([sinPaso], ciudades, sinMeta).get('c1')!.puntos).toBe(100)
    expect(calcularPuntos([conAlerta], ciudades, sinMeta).get('c1')!.puntos).toBe(50)
  })

  it('suma 150 si la agencia está en otra ciudad (sin distinguir mayúsculas ni espacios)', () => {
    const otra = visita({ agencias: { ciudad: ' Guayaquil ' } })
    const misma = visita({ agencias: [{ ciudad: 'cuenca' }] })
    expect(calcularPuntos([otra], ciudades, sinMeta).get('c1')!.puntos).toBe(250)
    expect(calcularPuntos([misma], ciudades, sinMeta).get('c1')!.puntos).toBe(100)
  })

  it('da +200 una sola vez por día al alcanzar la meta', () => {
    const meta2 = new Map([['c1', 2]])
    const r = calcularPuntos([visita(), visita(), visita()], ciudades, meta2).get('c1')!
    expect(r.puntos).toBe(300 + 200)
    expect([...r.diasConMeta]).toEqual(['2026-11-25'])
  })

  it('usa meta 8 por defecto cuando el comercial no tiene meta', () => {
    const siete = Array.from({ length: 7 }, () => visita())
    expect(calcularPuntos(siete, ciudades, new Map()).get('c1')!.puntos).toBe(700)
    const ocho = Array.from({ length: 8 }, () => visita())
    expect(calcularPuntos(ocho, ciudades, new Map()).get('c1')!.puntos).toBe(800 + 200)
  })

  it('agrupa la meta por día de Ecuador, no de UTC', () => {
    const meta2 = new Map([['c1', 2]])
    // 23:30 del 25 en Ecuador = 04:30 UTC del 26: debe contar como el día 25
    const noche = visita({ hora_checkout: '2026-11-26T04:30:00Z' })
    const r = calcularPuntos([visita(), noche], ciudades, meta2).get('c1')!
    expect([...r.diasConMeta]).toEqual(['2026-11-25'])
  })

  it('no cuenta para la meta los cierres sin hora de salida', () => {
    const meta2 = new Map([['c1', 2]])
    const r = calcularPuntos([visita(), visita({ hora_checkout: null })], ciudades, meta2).get('c1')!
    expect(r.puntos).toBe(200)
    expect(r.diasConMeta.size).toBe(0)
  })
})

describe('rachaActual', () => {
  it('cuenta días laborables seguidos con meta, terminando hoy', () => {
    // Jueves 26, miércoles 25 y martes 24 de noviembre de 2026
    expect(rachaActual(new Set(['2026-11-24', '2026-11-25', '2026-11-26']), '2026-11-26')).toBe(3)
  })

  it('si hoy aún no cumple la meta, cuenta desde ayer', () => {
    expect(rachaActual(new Set(['2026-11-24', '2026-11-25']), '2026-11-26')).toBe(2)
  })

  it('salta el fin de semana: viernes + lunes siguen la racha', () => {
    // Viernes 20 y lunes 23 de noviembre
    expect(rachaActual(new Set(['2026-11-20', '2026-11-23']), '2026-11-23')).toBe(2)
  })

  it('un día laborable sin meta corta la racha', () => {
    expect(rachaActual(new Set(['2026-11-23', '2026-11-25']), '2026-11-25')).toBe(1)
  })

  it('sin días con meta la racha es 0', () => {
    expect(rachaActual(new Set(), '2026-11-25')).toBe(0)
  })
})
