import { describe, it, expect, vi, afterEach } from 'vitest'
import { calcularHorasMuertas, enHorarioLaboralEcuador } from './timeTracking'
import { formatearDuracion } from './formato'
import { validarFechaJustificacion } from './validaciones'
import { etiquetaEstado } from './estadoVisita'
import { calcularDistanciaMetros } from './geolocation'

// Horas en Ecuador (UTC-5) expresadas como instantes
const ec = (fecha: string, hora: string) => `${fecha}T${hora}:00-05:00`

describe('calcularHorasMuertas', () => {
  afterEach(() => vi.useRealTimers())

  it('fin de semana: no hay horas muertas', () => {
    expect(calcularHorasMuertas([], '2026-11-28')).toBe(0) // sábado
  })

  it('día pasado sin registros: toda la jornada 09:00-18:00 (540 min)', () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date(ec('2026-11-30', '10:00')))
    expect(calcularHorasMuertas([], '2026-11-27')).toBe(540)
  })

  it('suma solo los huecos de 15 min o más', () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date(ec('2026-11-30', '10:00')))
    const visitas = [
      { hora_checkin: ec('2026-11-27', '09:10'), hora_checkout: ec('2026-11-27', '12:00') }, // hueco inicial 10 min: no cuenta
      { hora_checkin: ec('2026-11-27', '12:30'), hora_checkout: ec('2026-11-27', '18:00') }, // hueco 30 min: cuenta
    ]
    expect(calcularHorasMuertas(visitas, '2026-11-27')).toBe(30)
  })

  it('hoy: solo cuenta hasta la hora actual', () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date(ec('2026-11-27', '11:00')))
    expect(calcularHorasMuertas([], '2026-11-27')).toBe(120)
  })

  it('hoy antes de las 09:00: 0', () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date(ec('2026-11-27', '08:30')))
    expect(calcularHorasMuertas([], '2026-11-27')).toBe(0)
  })

  it('a las 21:00 de Ecuador (02:00 UTC del día siguiente) "hoy" sigue siendo el día de Ecuador', () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date(ec('2026-11-27', '21:00')))
    // El día de Ecuador (27) ya terminó su jornada: 540 min; el 28 es sábado: 0
    expect(calcularHorasMuertas([], '2026-11-27')).toBe(540)
    expect(calcularHorasMuertas([], '2026-11-28')).toBe(0)
  })
})

describe('enHorarioLaboralEcuador', () => {
  it('lunes a viernes de 08:00 a 18:59 en Ecuador', () => {
    expect(enHorarioLaboralEcuador(new Date(ec('2026-11-27', '08:00')))).toBe(true)
    expect(enHorarioLaboralEcuador(new Date(ec('2026-11-27', '18:59')))).toBe(true)
    expect(enHorarioLaboralEcuador(new Date(ec('2026-11-27', '19:00')))).toBe(false)
    expect(enHorarioLaboralEcuador(new Date(ec('2026-11-27', '07:59')))).toBe(false)
  })

  it('no en fin de semana, aunque en UTC ya sea otro día', () => {
    expect(enHorarioLaboralEcuador(new Date(ec('2026-11-28', '10:00')))).toBe(false) // sábado
    // Viernes 18:30 en Ecuador = viernes 23:30 UTC: sigue siendo jornada
    expect(enHorarioLaboralEcuador(new Date(ec('2026-11-27', '18:30')))).toBe(true)
    // Domingo 20:00 en Ecuador = lunes 01:00 UTC: no es jornada (cuenta el día de Ecuador)
    expect(enHorarioLaboralEcuador(new Date(ec('2026-11-29', '20:00')))).toBe(false)
  })
})

describe('formatearDuracion', () => {
  it('minutos, horas exactas y horas con minutos', () => {
    expect(formatearDuracion(45)).toBe('45 min')
    expect(formatearDuracion(60)).toBe('1 h')
    expect(formatearDuracion(80)).toBe('1 h 20 min')
  })
})

describe('validarFechaJustificacion', () => {
  it('acepta fechas dentro de ±30 días', () => {
    expect(validarFechaJustificacion('2026-11-27', '2026-11-27')).toBeNull()
    expect(validarFechaJustificacion('2026-10-28', '2026-11-27')).toBeNull()
    expect(validarFechaJustificacion('2026-12-27', '2026-11-27')).toBeNull()
  })

  it('rechaza formato inválido y fechas fuera de rango', () => {
    expect(validarFechaJustificacion('27/11/2026', '2026-11-27')).toBe('Fecha inválida')
    expect(validarFechaJustificacion('2026-10-27', '2026-11-27')).toMatch(/30 días/)
    expect(validarFechaJustificacion('2026-13-45', '2026-11-27')).not.toBeNull()
  })
})

describe('etiquetaEstado', () => {
  it('traduce los estados de visita', () => {
    expect(etiquetaEstado('abierta')).toBe('En Ruta')
    expect(etiquetaEstado('completada')).toBe('Completada')
    expect(etiquetaEstado('cerrada_sistema')).toBe('Cerrada por sistema')
    expect(etiquetaEstado(null)).toBe('—')
  })
})

describe('calcularDistanciaMetros', () => {
  it('0 para el mismo punto y ~111 km por grado de latitud', () => {
    expect(calcularDistanciaMetros(-2.9, -79.0, -2.9, -79.0)).toBe(0)
    const d = calcularDistanciaMetros(-2.0, -79.0, -3.0, -79.0)
    expect(d).toBeGreaterThan(110_000)
    expect(d).toBeLessThan(112_000)
  })

  it('detecta una distancia de ~500 m (umbral de alerta)', () => {
    // 0.0045° de latitud ≈ 500 m
    const d = calcularDistanciaMetros(-2.9000, -79.0, -2.9045, -79.0)
    expect(Math.round(d / 10) * 10).toBe(500)
  })
})
