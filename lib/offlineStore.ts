import { v4 as uuidv4 } from 'uuid'

export type OfflineActionType = 'CHECKIN' | 'CHECKOUT' | 'NUEVA_AGENCIA' | 'VISITA_INTERNA'

export interface OfflineAction {
  id: string // ID interno de la cola
  type: OfflineActionType
  payload: any
  timestamp: number
  tempId?: string // Usado para asociar un check-in offline con su check-out offline
  intentos?: number
  ultimoError?: string
}

const STORAGE_KEY = 'ctb_offline_queue'

export function getOfflineQueue(): OfflineAction[] {
  if (typeof window === 'undefined') return []
  try {
    const data = localStorage.getItem(STORAGE_KEY)
    return data ? JSON.parse(data) : []
  } catch (error) {
    console.error('Error reading offline queue', error)
    return []
  }
}

export function saveOfflineQueue(queue: OfflineAction[]) {
  if (typeof window === 'undefined') return
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(queue))
    // Despachar un evento para que la UI (indicador) pueda reaccionar al cambio
    window.dispatchEvent(new Event('offlineQueueUpdated'))
  } catch (error) {
    console.error('Error saving offline queue', error)
  }
}

export function addToOfflineQueue(type: OfflineActionType, payload: any, tempId?: string) {
  const queue = getOfflineQueue()
  const newAction: OfflineAction = {
    id: uuidv4(),
    type,
    payload,
    timestamp: Date.now(),
    tempId
  }
  queue.push(newAction)
  saveOfflineQueue(queue)
  return newAction
}

export function removeFromOfflineQueue(id: string) {
  const queue = getOfflineQueue()
  const filtered = queue.filter(item => item.id !== id)
  saveOfflineQueue(filtered)
}

export function updatePayloadInQueue(id: string, newPayload: any) {
  const queue = getOfflineQueue()
  const updated = queue.map(item => item.id === id ? { ...item, payload: newPayload } : item)
  saveOfflineQueue(updated)
}

export function isOnline(): boolean {
  if (typeof navigator !== 'undefined') {
    return navigator.onLine
  }
  return true
}

// ─── Reintentos y errores permanentes ────────────────────────────────────────

const FAILED_KEY = 'ctb_offline_failed'
export const MAX_INTENTOS = 5

/** Suma un intento fallido. Si supera MAX_INTENTOS, la mueve a la lista de fallidas y devuelve true. */
export function registrarFallo(id: string, error: string): boolean {
  const queue = getOfflineQueue()
  const item = queue.find(a => a.id === id)
  if (!item) return false
  const intentos = (item.intentos || 0) + 1
  if (intentos >= MAX_INTENTOS) {
    try {
      const fallidas = JSON.parse(localStorage.getItem(FAILED_KEY) || '[]')
      fallidas.push({ ...item, intentos, ultimoError: error, fallidaAt: Date.now() })
      localStorage.setItem(FAILED_KEY, JSON.stringify(fallidas))
    } catch (e) {
      console.error('Error guardando acción fallida', e)
    }
    saveOfflineQueue(queue.filter(a => a.id !== id))
    return true
  }
  saveOfflineQueue(queue.map(a => a.id === id ? { ...a, intentos, ultimoError: error } : a))
  return false
}

/**
 * Reemplaza un ID temporal por el real en todas las acciones pendientes y lo
 * guarda de inmediato, para que el vínculo sobreviva aunque se cierre la app.
 * `contactoRealId`: undefined = los contactos aún no se guardaron (no tocar el
 * contacto temporal); null o string = valor definitivo del contacto.
 */
export function reemplazarIdTemporal(tempId: string, realId: string, contactoRealId?: string | null) {
  const queue = getOfflineQueue()
  const updated = queue.map(a => {
    const p = { ...a.payload }
    if (a.type === 'CHECKOUT' && p.visitaId === tempId) p.visitaId = realId
    if (a.type === 'CHECKIN') {
      if (p.agencia_id === tempId) p.agencia_id = realId
      if (contactoRealId !== undefined && p.contacto_id === `${tempId}_contacto`) {
        p.contacto_id = contactoRealId || null
      }
    }
    return { ...a, payload: p }
  })
  saveOfflineQueue(updated)
}

/** IDs temporales de los que depende una acción (deben sincronizarse antes). */
export function dependenciasTemporales(action: OfflineAction): string[] {
  const p = action.payload || {}
  const deps: string[] = []
  if (action.type === 'CHECKOUT' && String(p.visitaId).startsWith('temp_')) deps.push(String(p.visitaId))
  if (action.type === 'CHECKIN') {
    if (String(p.agencia_id).startsWith('temp_')) deps.push(String(p.agencia_id))
    const c = String(p.contacto_id ?? '')
    if (c.startsWith('temp_') && c.endsWith('_contacto')) deps.push(c.slice(0, -'_contacto'.length))
  }
  return deps
}

/** Mueve a la cola actual lo que haya quedado en las claves de versiones anteriores. */
export function migrarColasAntiguas() {
  if (typeof window === 'undefined') return
  try {
    const checkins = JSON.parse(localStorage.getItem('offline_checkins_queue') || '[]')
    const visitas = JSON.parse(localStorage.getItem('offline_visits_queue') || '[]')
    if (!Array.isArray(checkins) && !Array.isArray(visitas)) return
    const queue = getOfflineQueue()
    let t = Date.now() - 1_000_000 // antes que lo nuevo, en orden
    for (const c of Array.isArray(checkins) ? checkins : []) {
      queue.push({ id: uuidv4(), type: 'CHECKIN', payload: {
        agencia_id: c.agencia_id, contacto_id: c.contacto_id, gps_lat: c.gps_lat,
        gps_lng: c.gps_lng, timer_programado_min: c.timer_programado_min
      }, timestamp: t++ })
    }
    for (const v of Array.isArray(visitas) ? visitas : []) {
      queue.push({ id: uuidv4(), type: 'CHECKOUT', payload: { visitaId: v.visitaId, data: v.data }, timestamp: t++ })
    }
    localStorage.removeItem('offline_checkins_queue')
    localStorage.removeItem('offline_visits_queue')
    if (queue.length) saveOfflineQueue(queue)
  } catch (e) {
    console.error('Error migrando colas antiguas', e)
  }
}
