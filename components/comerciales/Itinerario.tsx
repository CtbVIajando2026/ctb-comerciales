import { cn } from "@/lib/utils"

/**
 * Línea de tiempo tipo "itinerario": columna de hora | nodo sobre la ruta punteada | contenido.
 * Las filas (VisitaCard, ItinerarioHueco) usan las mismas columnas para quedar alineadas.
 */
export const COLUMNAS_ITINERARIO = "grid grid-cols-[3rem_1.5rem_minmax(0,1fr)]"

export function Itinerario({ children }: { children: React.ReactNode }) {
  return (
    <div className="relative">
      {/* Ruta punteada: centrada en la columna del nodo (3rem + 0.75rem) */}
      <span aria-hidden className="ruta-punteada-v absolute left-[3.75rem] top-5 bottom-5 w-1 -translate-x-1/2 text-border" />
      <ol className="relative space-y-3">{children}</ol>
    </div>
  )
}

export function NodoItinerario({ tono = 'primary' }: { tono?: 'primary' | 'actividad' | 'aviso' }) {
  return (
    <span
      aria-hidden
      className={cn(
        'justify-self-center mt-[18px] size-3 rounded-full border-2 bg-card z-10',
        tono === 'primary' && 'border-primary',
        tono === 'actividad' && 'border-ctb-orange',
        tono === 'aviso' && 'border-warning'
      )}
    />
  )
}

/** Tramo sin registros dentro del itinerario. */
export function ItinerarioHueco({ desde, hasta, duracion }: { desde: string, hasta: string, duracion: string }) {
  return (
    <li className={COLUMNAS_ITINERARIO}>
      <p className="pt-3.5 text-right text-[11px] text-muted-foreground tabular">{desde}</p>
      <NodoItinerario tono="aviso" />
      <div className="rounded-xl border border-dashed border-warning/40 bg-warning/5 px-3.5 py-2.5">
        <p className="text-[13px] font-medium text-warning">Sin registros · {duracion}</p>
        <p className="text-xs text-muted-foreground mt-0.5 tabular">De {desde} a {hasta}</p>
      </div>
    </li>
  )
}

/** "45 min", "1 h", "1 h 20 min" */
export function formatearDuracion(min: number) {
  if (min < 60) return `${min} min`
  const h = Math.floor(min / 60)
  const m = min % 60
  return m === 0 ? `${h} h` : `${h} h ${m} min`
}
