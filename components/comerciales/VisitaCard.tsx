import { MapPin, Briefcase, Building2, ChevronRight } from "lucide-react"
import Link from "next/link"
import { cn } from "@/lib/utils"
import { COLUMNAS_ITINERARIO, NodoItinerario } from "./Itinerario"

interface VisitaCardProps {
  visita: {
    id: string
    agenciaNombre: string
    hora_checkin: string
    hora_checkout: string | null
    duracion: string | null
    estado: string
    badgeGPS?: { label: string; tipo: 'verificado' | 'lejano' | 'ambos' | 'sin-gps' | 'aprendido' | 'editado' }
    esActividad?: boolean
    observaciones?: string | null
  }
}

const fmtHora = new Intl.DateTimeFormat('es-EC', { timeZone: 'America/Guayaquil', hour: '2-digit', minute: '2-digit', hour12: false })
const hora = (iso: string | null) => (iso ? fmtHora.format(new Date(iso)) : '')

/** Fila del itinerario de "Labores de hoy": hora | nodo en la ruta | tarjeta. */
export function VisitaCard({ visita }: VisitaCardProps) {
  const enCurso = visita.estado === 'abierta'
  const Icono = visita.esActividad ? Briefcase : Building2

  return (
    <li className={COLUMNAS_ITINERARIO}>
      <div className="pt-3.5 text-right">
        <p className="text-[13px] font-semibold tabular leading-none">{hora(visita.hora_checkin)}</p>
        {visita.hora_checkout && (
          <p className="text-[11px] text-muted-foreground tabular mt-1">{hora(visita.hora_checkout)}</p>
        )}
      </div>

      <NodoItinerario tono={visita.esActividad ? 'actividad' : 'primary'} />

      <Link
        href={`/comerciales/visitas/${visita.id}`}
        className="group block min-w-0 bg-card rounded-xl border border-border sombra-suave p-3.5 hover:border-primary/30 transition-colors"
      >
        <div className="flex items-start gap-2.5">
          <Icono className={cn('size-4 mt-0.5 shrink-0', visita.esActividad ? 'text-ctb-orange' : 'text-primary')} />
          <div className="flex-1 min-w-0">
            <div className="flex items-start justify-between gap-2">
              <h3 className="font-heading text-[15px] font-semibold leading-snug truncate">{visita.agenciaNombre}</h3>
              <span className={cn(
                'shrink-0 text-[11px] font-medium rounded-full px-2 py-0.5 tabular',
                enCurso ? 'bg-accent text-primary' : 'bg-muted text-muted-foreground'
              )}>
                {enCurso ? 'En curso' : visita.duracion}
              </span>
            </div>

            {visita.observaciones && !enCurso && (
              <p className="text-[13px] text-muted-foreground mt-1 line-clamp-2 break-words">{visita.observaciones}</p>
            )}

            {visita.badgeGPS && !visita.esActividad && (
              <p className="flex items-center gap-1 text-xs font-medium text-warning mt-1.5">
                <MapPin className="size-3" /> {visita.badgeGPS.label}
              </p>
            )}
          </div>
          <ChevronRight className="size-4 text-muted-foreground/50 shrink-0 mt-0.5 transition-transform group-hover:translate-x-0.5" />
        </div>
      </Link>
    </li>
  )
}
