import { describe, it, expect } from 'vitest'
import { calcularFicha, diasLaborables, variacion, type VisitaFicha, type EntradaFicha } from './ficha360'

// Hora de Ecuador → instante ISO
const ec = (fecha: string, hora: string) => new Date(`${fecha}T${hora}:00-05:00`).toISOString()

let n = 0
function visita(fecha: string, entrada: string, salida: string | null, p: Partial<VisitaFicha> = {}): VisitaFicha {
  return {
    id: `v${++n}`,
    es_actividad: false,
    titulo_actividad: null,
    estado: salida ? 'completada' : 'abierta',
    hora_checkin: ec(fecha, entrada),
    hora_checkout: salida ? ec(fecha, salida) : null,
    gps_lat: null, gps_lng: null,
    alerta_fraude_checkin: false, alerta_fraude_checkout: false,
    temas: ['Promo Destino'],
    proximo_paso: null, proximo_paso_fecha: null,
    agencia: { id: 'a1', nombre: 'Kaia Travel', ciudad: 'Cuenca' },
    ...p,
  }
}
const otra = { id: 'a2', nombre: 'Boom Travel', ciudad: 'Cuenca' }

function entrada(p: Partial<EntradaFicha> = {}): EntradaFicha {
  return {
    desde: '2026-11-23', hasta: '2026-11-27', hoy: '2026-11-30', meta: 2,
    visitas: [], visitasAnteriores: [], historial: [], gastos: [], agenciasZona: [],
    ...p,
  }
}

describe('utilidades', () => {
  it('diasLaborables excluye sábados y domingos', () => {
    expect(diasLaborables('2026-11-27', '2026-11-30')).toEqual(['2026-11-27', '2026-11-30'])
  })
  it('variacion: porcentaje o null sin base', () => {
    expect(variacion(12, 10)).toBe(20)
    expect(variacion(5, 0)).toBeNull()
  })
})

describe('calcularFicha', () => {
  it('resume visitas, agencias distintas, tiempo y promedio; ignora las cerradas por sistema', () => {
    const f = calcularFicha(entrada({
      visitas: [
        visita('2026-11-23', '09:00', '09:30'),
        visita('2026-11-23', '10:00', '10:40', { agencia: otra }),
        visita('2026-11-24', '09:00', '09:00', { estado: 'cerrada_sistema' }),
        visita('2026-11-24', '11:00', '12:00', { es_actividad: true, titulo_actividad: 'Oficina', agencia: null }),
      ],
    }))
    expect(f.actual.visitas).toBe(2)
    expect(f.actual.actividades).toBe(1)
    expect(f.actual.agencias).toBe(2)
    expect(f.actual.minutosAgencias).toBe(70)
    expect(f.actual.promedioVisita).toBe(35)
    expect(f.tiempoActividades).toEqual([{ nombre: 'Oficina', minutos: 60 }])
  })

  it('cuenta días con meta cumplida sobre días laborables transcurridos', () => {
    const f = calcularFicha(entrada({
      visitas: [
        visita('2026-11-23', '09:00', '09:30'), visita('2026-11-23', '10:00', '10:30'), // lunes: meta 2 ✓
        visita('2026-11-24', '09:00', '09:30'),                                           // martes: 1
      ],
    }))
    expect(f.dias.laborables).toBe(5)
    expect(f.dias.conMeta).toBe(1)
    expect(f.dias.sinVisitas).toBe(3)
    expect(f.hallazgos.find(h => h.id === 'meta')?.titulo).toBe('Meta cumplida 1 de 5 días laborables')
  })

  it('detecta visitas largas, cortas y alertas de ubicación', () => {
    const f = calcularFicha(entrada({
      visitas: [
        visita('2026-11-23', '09:00', '10:30'),               // 90 min
        visita('2026-11-23', '11:00', '11:03'),               // 3 min
        visita('2026-11-24', '09:00', '09:30', { alerta_fraude_checkout: true }),
      ],
    }))
    expect(f.largas).toBe(1)
    expect(f.cortas).toBe(1)
    expect(f.alertasGps).toBe(1)
    const ids = f.hallazgos.map(h => h.id)
    expect(ids).toEqual(expect.arrayContaining(['largas', 'cortas', 'gps']))
    // Las alertas van primero
    expect(f.hallazgos[0].tono).toBe('alerta')
  })

  it('señala concentración y agencias visitadas 4+ veces', () => {
    const horas = ['09', '10', '11', '12', '13']
    const visitas = horas.map(h => visita('2026-11-23', `${h}:00`, `${h}:30`))
    const f = calcularFicha(entrada({ visitas: [...visitas, visita('2026-11-24', '09:00', '09:30', { agencia: otra })] }))
    expect(f.tablaAgencias[0]).toMatchObject({ nombre: 'Kaia Travel', visitas: 5 })
    expect(f.hallazgos.find(h => h.id === 'mas-visitada')?.tono).toBe('atencion')
    expect(f.hallazgos.find(h => h.id === 'repetidas')?.titulo).toMatch(/1 agencia/)
  })

  it('suma los kilómetros entre check-ins del mismo día y marca rutas largas', () => {
    const f = calcularFicha(entrada({
      visitas: [
        visita('2026-11-23', '09:00', '09:30', { gps_lat: -2.90, gps_lng: -79.00 }),
        visita('2026-11-23', '11:00', '11:30', { gps_lat: -3.20, gps_lng: -79.00 }), // ~33 km
      ],
    }))
    expect(f.rutas.kmPorDia[0].km).toBeGreaterThan(30)
    expect(f.rutas.largas).toBe(1)
    expect(f.hallazgos.some(h => h.id === 'rutas')).toBe(true)
  })

  it('lista agencias de su zona sin visitar en 30 días (usa el historial)', () => {
    const f = calcularFicha(entrada({
      agenciasZona: [{ id: 'a1', nombre: 'Kaia Travel' }, { id: 'a2', nombre: 'Boom Travel' }, { id: 'a3', nombre: 'Nunca Visitada' }],
      historial: [visita('2026-09-01', '09:00', '09:30', { agencia: otra })], // hace ~90 días
      visitas: [visita('2026-11-23', '09:00', '09:30')],
    }))
    expect(f.sinVisitar.map(a => a.nombre)).toEqual(['Nunca Visitada', 'Boom Travel'])
  })

  it('suma gastos (no souvenirs) por agencia y en total', () => {
    const v = visita('2026-11-23', '09:00', '09:30')
    const f = calcularFicha(entrada({
      visitas: [v],
      gastos: [
        { visita_id: v.id, agencia_id: 'a1', tipo: 'comida', costo: '25.5', cantidad: 1 },
        { visita_id: v.id, agencia_id: 'a1', tipo: 'souvenir', costo: null, cantidad: 3 },
      ],
    }))
    expect(f.gastos).toEqual({ total: 25.5, souvenirs: 3 })
    expect(f.tablaAgencias[0].gastos).toBe(25.5)
  })

  it('compara con el periodo anterior', () => {
    const f = calcularFicha(entrada({
      visitas: [visita('2026-11-23', '09:00', '09:30'), visita('2026-11-24', '09:00', '09:30')],
      visitasAnteriores: Array.from({ length: 4 }, () => visita('2026-11-16', '09:00', '09:30')),
    }))
    expect(f.variaciones.visitas).toBe(-50)
    expect(f.hallazgos.find(h => h.id === 'tendencia')?.titulo).toBe('Bajó 50% en visitas')
  })

  it('marca seguimientos vencidos', () => {
    const f = calcularFicha(entrada({
      visitas: [visita('2026-11-23', '09:00', '09:30', { proximo_paso: 'enviar_proforma', proximo_paso_fecha: '2026-11-25T00:00:00Z' })],
    }))
    expect(f.seguimientos[0]).toMatchObject({ agencia: 'Kaia Travel', vencido: true })
    expect(f.hallazgos.some(h => h.id === 'seguimientos')).toBe(true)
  })

  it('periodo futuro: sin días laborables evaluados', () => {
    const f = calcularFicha(entrada({ desde: '2026-12-01', hasta: '2026-12-31', hoy: '2026-11-30' }))
    expect(f.dias.laborables).toBe(0)
    expect(f.serie).toEqual([])
  })
})
