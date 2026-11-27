"use client"

import { useEffect, useRef } from "react"
import {
  getOfflineQueue,
  removeFromOfflineQueue,
  updatePayloadInQueue,
  registrarFallo,
  reemplazarIdTemporal,
  dependenciasTemporales,
  migrarColasAntiguas,
} from "@/lib/offlineStore"
import { iniciarVisita, cerrarVisita, iniciarActividad } from "@/app/(comerciales)/actions"
import { crearAgenciaRapida } from "@/app/(comerciales)/actions_agencias"
import { toast } from "sonner"

export function OfflineSyncManager() {
  // ref (no state) para que el candado funcione dentro de los listeners del useEffect
  const isSyncingRef = useRef(false)
  const syncTimeoutRef = useRef<NodeJS.Timeout | null>(null)

  const programarSync = (ms: number) => {
    if (syncTimeoutRef.current) clearTimeout(syncTimeoutRef.current)
    syncTimeoutRef.current = setTimeout(() => syncQueue(ms >= 60_000), ms)
  }

  useEffect(() => {
    // Recuperar lo guardado por versiones anteriores de la app
    migrarColasAntiguas()

    // Un pequeño retraso para asegurar que la conexión es estable
    const handleOnline = () => programarSync(3000)
    const handleQueueUpdate = () => {
      if (navigator.onLine && !isSyncingRef.current) programarSync(1000)
    }

    window.addEventListener('online', handleOnline)
    window.addEventListener('offlineQueueUpdated', handleQueueUpdate)

    // Intento inicial al cargar (si quedó algo colgado de una sesión anterior)
    if (navigator.onLine) syncQueue()

    return () => {
      window.removeEventListener('online', handleOnline)
      window.removeEventListener('offlineQueueUpdated', handleQueueUpdate)
      if (syncTimeoutRef.current) clearTimeout(syncTimeoutRef.current)
    }
  }, [])

  const syncQueue = async (automatico = false) => {
    if (isSyncingRef.current) return
    if (getOfflineQueue().length === 0) return

    isSyncingRef.current = true
    let fallos = 0
    let exito = 0
    let descartadas = 0
    let pendientes = 0

    try {
      // Procesar en orden cronológico. Se relee la acción desde la cola en cada paso,
      // porque un paso anterior pudo reemplazar IDs temporales en su payload.
      const ids = [...getOfflineQueue()].sort((a, b) => a.timestamp - b.timestamp).map(a => a.id)

      for (const id of ids) {
        const action = getOfflineQueue().find(a => a.id === id)
        if (!action) continue
        const payload = { ...action.payload }

        // Una acción que todavía apunta a un ID temporal depende de otra que no se ha
        // sincronizado: se espera sin gastar intentos.
        const cola = getOfflineQueue()
        const deps = dependenciasTemporales(action)
        if (deps.some(d => cola.some(a => a.tempId === d))) {
          pendientes++
          continue
        }

        try {
          // La dependencia ya no está en la cola (se descartó tras varios fallos)
          if (action.type === 'CHECKOUT' && String(payload.visitaId).startsWith('temp_')) {
            throw new Error('El check-in de esta visita no se pudo sincronizar')
          }
          if (action.type === 'CHECKIN' && String(payload.agencia_id).startsWith('temp_')) {
            throw new Error('La agencia de esta visita no se pudo sincronizar')
          }
          // Contacto temporal cuya agencia ya existe pero sus contactos no: visita sin contacto
          if (action.type === 'CHECKIN' && String(payload.contacto_id ?? '').startsWith('temp_')) {
            payload.contacto_id = null
          }

          switch (action.type) {
            case 'CHECKIN': {
              const res = await iniciarVisita(payload)
              if (!res.success || !res.data) throw new Error(res.error || "Error al sincronizar visita")
              if (action.tempId) reemplazarIdTemporal(action.tempId, res.data.id)
              break
            }
            case 'CHECKOUT':
              await cerrarVisita(payload.visitaId, payload.data)
              break
            case 'NUEVA_AGENCIA': {
              const res = await crearAgenciaRapida(payload)
              if (res.errorContactos) {
                // Enlazar ya la agencia, pero dejar el contacto temporal pendiente del reintento
                if (action.tempId) reemplazarIdTemporal(action.tempId, res.agencia.id)
                // La agencia ya existe: el reintento solo insertará los contactos
                updatePayloadInQueue(action.id, { ...payload, agencia_id_existente: res.agencia.id })
                throw new Error(`Contactos no guardados: ${res.errorContactos}`)
              }
              if (action.tempId) reemplazarIdTemporal(action.tempId, res.agencia.id, res.contacto?.id ?? null)
              break
            }
            case 'VISITA_INTERNA':
              await iniciarActividad(payload.titulo, payload.solicitante, payload.gps_lat, payload.gps_lng)
              break
          }

          removeFromOfflineQueue(action.id)
          exito++
        } catch (error: any) {
          console.error(`Error procesando acción ${action.type}:`, error)
          const descartada = registrarFallo(action.id, error?.message || String(error))
          if (descartada) descartadas++
          else fallos++
        }
      }
    } finally {
      isSyncingRef.current = false
    }

    if (exito > 0) {
      toast.success('Sincronización Completada', {
        description: `Se han sincronizado ${exito} registros que estaban pendientes.`
      })
    }

    // Si quedó algo pendiente y seguimos con internet, reintentar solo en 1 minuto
    // (cubre errores temporales y cambios de cola ocurridos durante esta sincronización)
    if (getOfflineQueue().length > 0 && navigator.onLine) {
      programarSync(60_000)
    }

    // En reintentos automáticos no repetir el aviso de fallo cada minuto
    if (fallos > 0 && !automatico) {
      toast.error('Sincronización Parcial', {
        description: `Hubo problemas sincronizando ${fallos} registros. Se reintentará más tarde.`
      })
    }

    if (descartadas > 0) {
      toast.error('Registros sin sincronizar', {
        description: `${descartadas} registro(s) fallaron varias veces y se guardaron aparte en este celular. Avisa al administrador.`,
        duration: 10000
      })
    }
  }

  return null // Es un componente invisible
}
