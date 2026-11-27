/**
 * Estados posibles de una visita:
 * - 'abierta': en curso (check-in hecho, falta check-out)
 * - 'completada': cerrada normalmente por el comercial
 * - 'cerrada_sistema': quedó abierta sin check-out y se cerró administrativamente.
 *   No cuenta como completada en métricas; hora_checkout = hora_checkin.
 */
export type EstadoVisita = 'abierta' | 'completada' | 'cerrada_sistema'

export function etiquetaEstado(estado: string | null | undefined): string {
  switch (estado) {
    case 'abierta': return 'En Ruta'
    case 'completada': return 'Completada'
    case 'cerrada_sistema': return 'Cerrada por sistema'
    default: return estado || '—'
  }
}

/** Clases de color (Tailwind) para la etiqueta de estado. */
export function claseEstado(estado: string | null | undefined): string {
  switch (estado) {
    case 'abierta': return 'bg-primary/10 text-primary'
    case 'completada': return 'bg-success/10 text-success'
    default: return 'bg-muted text-muted-foreground'
  }
}
