"use client"

import { useState, useEffect } from "react"
import { Search, MapPin, Building2, Plus, Loader2, ChevronRight } from "lucide-react"
import { TemperaturaBadge } from "@/components/comerciales/TemperaturaBadge"
import { buscarAgencias } from "@/app/(comerciales)/actions"

interface AgenciaBuscadorProps {
  onSelect: (agencia: any) => void
  onCrearNueva: () => void
}

/** Paso 1 de la visita: buscar la agencia (o registrarla si no existe). */
export function AgenciaBuscador({ onSelect, onCrearNueva }: AgenciaBuscadorProps) {
  const [query, setQuery] = useState("")
  // Cada respuesta queda asociada al texto exacto que se buscó: solo se muestra si
  // coincide con lo escrito ahora (evita ver o elegir resultados de una búsqueda vieja)
  const [respuesta, setRespuesta] = useState<{ consulta: string, items: any[] } | null>(null)
  const [buscando, setBuscando] = useState(false)

  const consulta = query.trim()
  const consultaValida = consulta.length >= 2
  const haBuscado = consultaValida && respuesta?.consulta === consulta
  const resultados = haBuscado ? respuesta!.items : []

  useEffect(() => {
    if (consulta.length < 2) return

    const timer = setTimeout(async () => {
      setBuscando(true)
      try {
        const res = await buscarAgencias(consulta)
        setRespuesta({ consulta, items: res })
      } catch (error) {
        console.error(error)
      } finally {
        setBuscando(false)
      }
    }, 300)

    return () => clearTimeout(timer)
  }, [consulta])

  return (
    <div className="space-y-4">
      {/* Búsqueda */}
      <label className="relative block">
        <span className="sr-only">Buscar agencia</span>
        <Search className="absolute left-4 top-1/2 -translate-y-1/2 size-5 text-muted-foreground" />
        <input
          type="search"
          inputMode="search"
          placeholder="Nombre de la agencia"
          className="w-full h-14 rounded-xl border border-input bg-card pl-12 pr-11 text-base sombra-suave placeholder:text-muted-foreground/70 focus:outline-none focus:ring-2 focus:ring-ring/30 focus:border-primary transition-shadow"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          autoFocus
          autoComplete="off"
        />
        {buscando && <Loader2 className="absolute right-4 top-1/2 -translate-y-1/2 size-4 animate-spin text-muted-foreground" />}
      </label>

      {query.trim().length > 0 && query.trim().length < 2 && (
        <p className="text-xs text-muted-foreground px-1">Escribe al menos 2 letras.</p>
      )}

      {/* Resultados */}
      {haBuscado && resultados.length > 0 && (
        <ul className="bg-card rounded-xl border border-border sombra-suave divide-y divide-border overflow-hidden animate-in fade-in duration-200">
          {resultados.map((agencia) => (
            <li key={agencia.id}>
              <button
                className="w-full text-left px-4 py-3.5 hover:bg-muted/60 transition-colors flex items-center gap-3"
                onClick={() => onSelect(agencia)}
              >
                <span className="grid place-items-center size-9 rounded-lg bg-accent text-primary shrink-0">
                  <Building2 className="size-4" />
                </span>
                <span className="flex-1 min-w-0">
                  <span className="flex items-center gap-2">
                    <span className="font-heading font-semibold truncate">{agencia.nombre}</span>
                    <TemperaturaBadge temperatura={agencia.temperatura as any} />
                  </span>
                  {(agencia.direccion || agencia.ciudad) && (
                    <span className="flex items-center text-[13px] text-muted-foreground mt-0.5 min-w-0">
                      <MapPin className="size-3.5 mr-1 shrink-0" />
                      <span className="truncate">{[agencia.direccion, agencia.ciudad].filter(Boolean).join(' · ')}</span>
                    </span>
                  )}
                </span>
                <ChevronRight className="size-4 text-muted-foreground/60 shrink-0" />
              </button>
            </li>
          ))}
        </ul>
      )}

      {haBuscado && !buscando && resultados.length === 0 && (
        <div className="text-center px-6 py-8 rounded-xl border border-dashed border-border bg-card/50">
          <Building2 className="size-6 text-muted-foreground/60 mx-auto" />
          <p className="font-heading font-semibold mt-3">No encontramos &ldquo;{query.trim()}&rdquo;</p>
          <p className="text-[13px] text-muted-foreground mt-1">Revisa el nombre o regístrala como nueva.</p>
        </div>
      )}

      {/* Registrar nueva */}
      <button
        onClick={onCrearNueva}
        className="w-full flex items-center gap-3 px-4 py-3.5 rounded-xl border border-dashed border-primary/35 bg-accent/40 hover:bg-accent transition-colors text-left"
      >
        <span className="grid place-items-center size-9 rounded-lg bg-primary text-primary-foreground shrink-0">
          <Plus className="size-4" />
        </span>
        <span className="flex-1">
          <span className="block font-semibold text-primary">Registrar agencia nueva</span>
          <span className="block text-[13px] text-muted-foreground">¿No está en el sistema? Agrégala con tu ubicación.</span>
        </span>
      </button>
    </div>
  )
}
