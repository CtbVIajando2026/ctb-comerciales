import { CheckCircle2, CalendarCheck2 } from "lucide-react"
import { cn } from "@/lib/utils"

interface MetaBarProps {
  realizadas: number
  meta: number
  justificado: boolean
  actividades?: number
  esFinDeSemana?: boolean
}

/** Meta del día: un segmento por visita (como las escalas de un itinerario). */
export function MetaBar({ realizadas, meta, justificado, actividades = 0, esFinDeSemana = false }: MetaBarProps) {
  if (justificado) {
    return (
      <div className="flex items-center gap-3">
        <div className="grid place-items-center size-10 rounded-full bg-success/10 text-success shrink-0">
          <CheckCircle2 className="size-5" />
        </div>
        <div>
          <p className="font-heading text-base font-semibold">Día justificado</p>
          <p className="text-sm text-muted-foreground">Hoy no se te exige la meta de visitas.</p>
        </div>
      </div>
    )
  }

  if (esFinDeSemana && realizadas === 0 && actividades === 0) {
    return (
      <div className="flex items-center gap-3">
        <div className="grid place-items-center size-10 rounded-full bg-muted text-muted-foreground shrink-0">
          <CalendarCheck2 className="size-5" />
        </div>
        <div>
          <p className="font-heading text-base font-semibold">Fin de semana</p>
          <p className="text-sm text-muted-foreground">Puedes registrar visitas o actividades extra si lo necesitas.</p>
        </div>
      </div>
    )
  }

  const tieneMeta = !esFinDeSemana && meta > 0
  const cumplida = tieneMeta && realizadas >= meta
  const faltan = tieneMeta ? Math.max(0, meta - realizadas) : 0
  // Con metas muy altas los segmentos serían demasiado finos: se usa barra continua
  const segmentado = tieneMeta && meta <= 12

  return (
    <div>
      <div className="flex items-end justify-between gap-4">
        <div>
          <p className="text-[11px] font-medium uppercase tracking-[0.14em] text-muted-foreground">
            {esFinDeSemana ? 'Labores extra' : tieneMeta ? 'Meta del día' : 'Labores del día'}
          </p>
          <p className="font-heading font-semibold tracking-tight tabular mt-1 leading-none">
            <span className="text-[40px]">{realizadas}</span>
            {tieneMeta && <span className="text-xl text-muted-foreground"> / {meta} visitas</span>}
          </p>
        </div>
        {tieneMeta && (
          <span
            className={cn(
              'text-xs font-medium rounded-full px-2.5 py-1 border',
              cumplida ? 'bg-success/10 text-success border-success/20' : 'bg-muted text-muted-foreground border-border'
            )}
          >
            {cumplida ? 'Meta cumplida' : `Faltan ${faltan}`}
          </span>
        )}
      </div>

      {tieneMeta && (
        segmentado ? (
          <div className="flex gap-1.5 mt-4" role="progressbar" aria-valuemin={0} aria-valuemax={meta} aria-valuenow={Math.min(realizadas, meta)} aria-label="Avance de la meta del día">
            {Array.from({ length: meta }, (_, i) => (
              <span
                key={i}
                className={cn(
                  'h-2 flex-1 rounded-full transition-colors duration-500',
                  i < realizadas ? (cumplida ? 'bg-success' : 'bg-primary') : 'bg-muted'
                )}
                style={{ transitionDelay: `${i * 60}ms` }}
              />
            ))}
          </div>
        ) : (
          <div className="h-2 mt-4 rounded-full bg-muted overflow-hidden" role="progressbar" aria-valuemin={0} aria-valuemax={meta} aria-valuenow={Math.min(realizadas, meta)}>
            <div className={cn('h-full rounded-full transition-all duration-700', cumplida ? 'bg-success' : 'bg-primary')} style={{ width: `${Math.min(100, (realizadas / meta) * 100)}%` }} />
          </div>
        )
      )}

      {actividades > 0 && (
        <div className="mt-4 pt-3 border-t border-border flex items-center justify-between text-sm">
          <span className="flex items-center gap-2 text-muted-foreground">
            <span className="size-1.5 rounded-full bg-ctb-orange" />
            Actividades internas
          </span>
          <span className="font-semibold tabular">{actividades}</span>
        </div>
      )}
    </div>
  )
}
