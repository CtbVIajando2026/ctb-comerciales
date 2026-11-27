import { Check } from "lucide-react"
import { cn } from "@/lib/utils"

/**
 * Indicador de pasos como escalas de una ruta: círculos unidos por línea punteada.
 * `actual` es el índice (0-based) del paso en curso.
 */
export function PasosRuta({ pasos, actual }: { pasos: string[], actual: number }) {
  return (
    <ol className="flex items-start" aria-label="Pasos">
      {pasos.map((paso, i) => {
        const hecho = i < actual
        const enCurso = i === actual
        return (
          <li key={paso} className="flex-1 flex flex-col items-center relative" aria-current={enCurso ? 'step' : undefined}>
            {i > 0 && (
              <span
                aria-hidden
                className={cn('ruta-punteada absolute top-3 right-1/2 w-full h-1 -translate-y-1/2', i <= actual ? 'text-primary' : 'text-border')}
                style={{ marginRight: '0.875rem', width: 'calc(100% - 1.75rem)' }}
              />
            )}
            <span
              className={cn(
                'relative z-10 grid place-items-center size-6 rounded-full text-[11px] font-semibold tabular border-2 transition-colors',
                hecho && 'bg-primary border-primary text-primary-foreground',
                enCurso && 'bg-card border-primary text-primary',
                !hecho && !enCurso && 'bg-card border-border text-muted-foreground'
              )}
            >
              {hecho ? <Check className="size-3.5" strokeWidth={3} /> : i + 1}
            </span>
            <span className={cn('mt-1.5 text-[11px] font-medium', enCurso ? 'text-foreground' : 'text-muted-foreground')}>{paso}</span>
          </li>
        )
      })}
    </ol>
  )
}
