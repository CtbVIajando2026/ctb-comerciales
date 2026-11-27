"use client"

import { useEffect, useState } from "react"
import Link from "next/link"
import { Building2, MapPin, ArrowRight, Briefcase } from "lucide-react"

interface ActiveVisitBlockProps {
  visita?: {
    id: string
    agencia?: { nombre?: string } | null
    agenciaNombre?: string
    titulo_actividad?: string
    es_actividad?: boolean
    hora_checkin: string
    alerta_fraude_checkin?: boolean
  }
}

function formatearTranscurrido(ms: number) {
  const total = Math.max(0, Math.floor(ms / 1000))
  const h = Math.floor(total / 3600)
  const m = Math.floor((total % 3600) / 60)
  const s = total % 60
  const pad = (n: number) => n.toString().padStart(2, '0')
  return h > 0 ? `${h}:${pad(m)}:${pad(s)}` : `${pad(m)}:${pad(s)}`
}

/** Tarjeta de la visita/actividad en curso con cronómetro. */
export function ActiveVisitBlock({ visita }: ActiveVisitBlockProps) {
  const [elapsed, setElapsed] = useState<string | null>(null)

  useEffect(() => {
    if (!visita) return
    const start = new Date(visita.hora_checkin).getTime()
    const tick = () => setElapsed(formatearTranscurrido(Date.now() - start))
    tick()
    const interval = setInterval(tick, 1000)
    return () => clearInterval(interval)
  }, [visita])

  if (!visita) return null

  const titulo = visita.es_actividad
    ? visita.titulo_actividad
    : (visita.agenciaNombre || visita.agencia?.nombre || 'Visita')

  return (
    <Link
      href={`/comerciales/visitas/${visita.id}`}
      className="group block bg-card rounded-2xl border border-border sombra-suave overflow-hidden animate-in fade-in slide-in-from-bottom-2 duration-500"
    >
      <div className="flex">
        {/* Franja de estado */}
        <span className="w-1 bg-primary shrink-0" aria-hidden />
        <div className="flex-1 p-4 flex items-center gap-4">
          <div className="grid place-items-center size-11 rounded-xl bg-accent text-primary shrink-0">
            {visita.es_actividad ? <Briefcase className="size-5" /> : <Building2 className="size-5" />}
          </div>
          <div className="flex-1 min-w-0">
            <p className="flex items-center gap-1.5 text-[11px] font-medium uppercase tracking-[0.14em] text-primary">
              <span className="relative flex size-1.5">
                <span className="absolute inline-flex size-full rounded-full bg-primary opacity-60 animate-ping" />
                <span className="relative inline-flex size-1.5 rounded-full bg-primary" />
              </span>
              {visita.es_actividad ? 'Actividad en curso' : 'Visita en curso'}
            </p>
            <h3 className="font-heading text-base font-semibold truncate mt-0.5">{titulo}</h3>
            {visita.alerta_fraude_checkin && !visita.es_actividad && (
              <p className="flex items-center gap-1 text-xs text-warning mt-1">
                <MapPin className="size-3" /> Check-in lejos de la agencia
              </p>
            )}
          </div>
          <div className="text-right shrink-0">
            <p className="font-mono text-lg font-medium tabular">{elapsed ?? '--:--'}</p>
            <p className="flex items-center justify-end gap-1 text-xs font-medium text-primary mt-0.5">
              Cerrar <ArrowRight className="size-3.5 transition-transform group-hover:translate-x-0.5" />
            </p>
          </div>
        </div>
      </div>
    </Link>
  )
}
