// @vitest-environment jsdom
import { describe, it, expect, beforeEach } from 'vitest'
import {
  getOfflineQueue,
  addToOfflineQueue,
  removeFromOfflineQueue,
  registrarFallo,
  reemplazarIdTemporal,
  dependenciasTemporales,
  migrarColasAntiguas,
  MAX_INTENTOS,
} from './offlineStore'

describe('cola sin conexión', () => {
  beforeEach(() => localStorage.clear())

  it('agrega y quita acciones', () => {
    const a = addToOfflineQueue('CHECKIN', { agencia_id: 'a1' }, 'temp_1')
    expect(getOfflineQueue()).toHaveLength(1)
    removeFromOfflineQueue(a.id)
    expect(getOfflineQueue()).toHaveLength(0)
  })

  it('tolera datos corruptos en el almacenamiento', () => {
    localStorage.setItem('ctb_offline_queue', '{no es json')
    expect(getOfflineQueue()).toEqual([])
  })

  it(`tras ${MAX_INTENTOS} fallos mueve la acción a la lista de fallidas`, () => {
    const a = addToOfflineQueue('CHECKOUT', { visitaId: 'v1' })
    for (let i = 1; i < MAX_INTENTOS; i++) {
      expect(registrarFallo(a.id, 'error')).toBe(false)
    }
    expect(getOfflineQueue()[0].intentos).toBe(MAX_INTENTOS - 1)
    expect(registrarFallo(a.id, 'error final')).toBe(true)
    expect(getOfflineQueue()).toHaveLength(0)
    const fallidas = JSON.parse(localStorage.getItem('ctb_offline_failed') || '[]')
    expect(fallidas).toHaveLength(1)
    expect(fallidas[0].ultimoError).toBe('error final')
  })

  it('reemplaza el ID temporal de la visita en el check-out pendiente', () => {
    addToOfflineQueue('CHECKIN', { agencia_id: 'a1' }, 'temp_v1')
    addToOfflineQueue('CHECKOUT', { visitaId: 'temp_v1', data: {} })
    reemplazarIdTemporal('temp_v1', 'real-v1')
    const checkout = getOfflineQueue().find(a => a.type === 'CHECKOUT')!
    expect(checkout.payload.visitaId).toBe('real-v1')
  })

  it('enlaza agencia y contacto creados sin conexión con su check-in', () => {
    addToOfflineQueue('NUEVA_AGENCIA', { nombre: 'Kaia' }, 'temp_ag')
    addToOfflineQueue('CHECKIN', { agencia_id: 'temp_ag', contacto_id: 'temp_ag_contacto' }, 'temp_v')
    const checkin = () => getOfflineQueue().find(a => a.type === 'CHECKIN')!

    expect(dependenciasTemporales(checkin()).sort()).toEqual(['temp_ag', 'temp_ag'])

    // La agencia se guardó pero sus contactos todavía no: el contacto sigue pendiente
    reemplazarIdTemporal('temp_ag', 'real-ag')
    expect(checkin().payload.agencia_id).toBe('real-ag')
    expect(checkin().payload.contacto_id).toBe('temp_ag_contacto')

    // Reintento con contactos guardados: se enlaza el contacto real
    reemplazarIdTemporal('temp_ag', 'real-ag', 'real-contacto')
    expect(checkin().payload.contacto_id).toBe('real-contacto')
    expect(dependenciasTemporales(checkin())).toEqual([])
  })

  it('migra las colas de la versión anterior y borra las claves viejas', () => {
    localStorage.setItem('offline_checkins_queue', JSON.stringify([{ agencia_id: 'a1', gps_lat: -2.9 }]))
    localStorage.setItem('offline_visits_queue', JSON.stringify([{ visitaId: 'v9', data: { temas: [] } }]))
    migrarColasAntiguas()
    const cola = getOfflineQueue()
    expect(cola.map(a => a.type)).toEqual(['CHECKIN', 'CHECKOUT'])
    expect(localStorage.getItem('offline_checkins_queue')).toBeNull()
    expect(localStorage.getItem('offline_visits_queue')).toBeNull()
  })
})
