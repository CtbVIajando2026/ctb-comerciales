import { useSyncExternalStore } from "react"

const suscribir = () => () => {}

/**
 * true en el navegador después de hidratar, false durante el render del servidor.
 * Sustituye al patrón `useEffect(() => setMounted(true), [])` sin render extra.
 */
export function useMontado() {
  return useSyncExternalStore(suscribir, () => true, () => false)
}
