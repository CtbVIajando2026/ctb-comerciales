import { useSyncExternalStore } from "react"

function suscribir(aviso: () => void) {
  window.addEventListener('online', aviso)
  window.addEventListener('offline', aviso)
  return () => {
    window.removeEventListener('online', aviso)
    window.removeEventListener('offline', aviso)
  }
}

/** Estado de conexión del navegador; en el servidor se asume en línea. */
export function useEnLinea() {
  return useSyncExternalStore(suscribir, () => navigator.onLine, () => true)
}
