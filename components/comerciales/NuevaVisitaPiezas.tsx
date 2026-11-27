"use client"

import Link from "next/link"
import { ArrowLeft, Building2, MapPin, Clock } from "lucide-react"
import { cn } from "@/lib/utils"

/** Encabezado de los flujos del comercial: volver + título + subtítulo. */
export function EncabezadoFlujo({ titulo, subtitulo, volverA = "/comerciales/dashboard" }: { titulo: string, subtitulo?: string, volverA?: string }) {
  return (
    <header className="flex items-center gap-3">
      <Link
        href={volverA}
        aria-label="Volver"
        className="grid place-items-center size-10 rounded-full border border-border bg-card hover:bg-muted transition-colors shrink-0"
      >
        <ArrowLeft className="size-[18px]" />
      </Link>
      <div className="min-w-0">
        <h1 className="font-heading text-xl font-semibold leading-tight truncate">{titulo}</h1>
        {subtitulo && <p className="text-[13px] text-muted-foreground truncate">{subtitulo}</p>}
      </div>
    </header>
  )
}

/** Tarjeta "destino": la agencia elegida para la visita. */
export function AgenciaDestino({ agencia, onCambiar }: { agencia: { nombre: string, direccion?: string | null, ciudad?: string | null }, onCambiar?: () => void }) {
  return (
    <div className="bg-card rounded-2xl border border-border sombra-suave p-4 flex items-start gap-3">
      <span className="grid place-items-center size-11 rounded-xl bg-accent text-primary shrink-0">
        <Building2 className="size-5" />
      </span>
      <div className="flex-1 min-w-0">
        <p className="text-[11px] font-medium uppercase tracking-[0.14em] text-muted-foreground">Destino</p>
        <h2 className="font-heading text-lg font-semibold leading-snug truncate">{agencia.nombre}</h2>
        {(agencia.direccion || agencia.ciudad) && (
          <p className="flex items-center text-[13px] text-muted-foreground mt-0.5 min-w-0">
            <MapPin className="size-3.5 mr-1 shrink-0" />
            <span className="truncate">{[agencia.direccion, agencia.ciudad].filter(Boolean).join(' · ')}</span>
          </p>
        )}
      </div>
      {onCambiar && (
        <button onClick={onCambiar} className="text-sm font-medium text-primary hover:underline shrink-0 mt-0.5">
          Cambiar
        </button>
      )}
    </div>
  )
}

const OPCIONES_DURACION = [
  { valor: 'none', label: 'Libre' },
  { valor: '15', label: '15 min' },
  { valor: '30', label: '30 min' },
  { valor: '45', label: '45 min' },
  { valor: '60', label: '1 h' },
]

/** Duración prevista de la visita con botones (más rápido que un menú en el celular). */
export function SelectorDuracion({ valor, onChange }: { valor: string, onChange: (v: string) => void }) {
  return (
    <fieldset>
      <legend className="flex items-center gap-2 font-heading text-base font-semibold">
        <Clock className="size-4 text-primary" /> Duración prevista
      </legend>
      <p className="text-[13px] text-muted-foreground mt-0.5">Si eliges un tiempo, te avisamos al cumplirse.</p>
      <div className="grid grid-cols-5 gap-1.5 mt-3 p-1 rounded-xl bg-muted">
        {OPCIONES_DURACION.map(op => {
          const activo = valor === op.valor
          return (
            <button
              key={op.valor}
              type="button"
              aria-pressed={activo}
              onClick={() => onChange(op.valor)}
              className={cn(
                'h-10 rounded-lg text-[13px] font-medium tabular transition-colors',
                activo ? 'bg-card text-foreground shadow-sm ring-1 ring-border' : 'text-muted-foreground hover:text-foreground'
              )}
            >
              {op.label}
            </button>
          )
        })}
      </div>
    </fieldset>
  )
}
