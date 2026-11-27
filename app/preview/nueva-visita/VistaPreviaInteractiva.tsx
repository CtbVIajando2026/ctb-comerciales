"use client"

import { useState } from "react"
import { AgenciaBuscador } from "@/components/comerciales/AgenciaBuscador"
import { CheckInButton } from "@/components/comerciales/CheckInButton"
import { SelectorDuracion } from "@/components/comerciales/NuevaVisitaPiezas"
import { User, UserPlus, Check } from "lucide-react"

/** Piezas interactivas de la vista previa con datos de ejemplo (sin llamar al servidor). */
export function VistaPreviaInteractiva({ tipo }: { tipo: 'buscador' | 'contacto-duracion' | 'checkin' }) {
  const [duracion, setDuracion] = useState('30')
  const [contacto, setContacto] = useState<string | null>('1')

  if (tipo === 'buscador') {
    return <AgenciaBuscador onSelect={() => {}} onCrearNueva={() => {}} />
  }

  if (tipo === 'checkin') {
    return <CheckInButton onCheckIn={() => new Promise(r => setTimeout(r, 1500))} />
  }

  // Contactos de ejemplo con el mismo estilo que ContactoPicker
  const contactos = [
    { id: '1', nombre: 'Andrea Ochoa', cargo: 'Gerente' },
    { id: '2', nombre: 'Luis Pérez', cargo: 'Counter' },
  ]
  return (
    <div className="space-y-6">
      <div className="space-y-3">
        <div>
          <h3 className="font-heading text-base font-semibold">¿Con quién te reúnes?</h3>
          <p className="text-[13px] text-muted-foreground mt-0.5">Opcional. Elige un contacto o agrega uno nuevo.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {contactos.map(c => {
            const sel = contacto === c.id
            return (
              <button key={c.id} aria-pressed={sel} onClick={() => setContacto(sel ? null : c.id)}
                className={`flex items-center px-3.5 py-2.5 rounded-xl border text-sm font-medium transition-colors text-left leading-tight ${sel ? 'border-primary bg-accent text-primary ring-1 ring-primary' : 'border-border bg-card hover:bg-muted text-foreground'}`}>
                <div className="flex flex-col mr-2">
                  <span className="font-semibold flex items-center">
                    {sel ? <Check className="w-3.5 h-3.5 mr-1.5" /> : <User className="w-3.5 h-3.5 mr-1.5 opacity-70" />}
                    {c.nombre}
                  </span>
                  <span className={`text-[11px] pl-5 mt-0.5 ${sel ? 'text-primary/80' : 'text-muted-foreground'}`}>{c.cargo}</span>
                </div>
              </button>
            )
          })}
          <button className="flex items-center px-3.5 py-2.5 rounded-xl border border-dashed border-border bg-card/50 text-muted-foreground text-sm font-medium hover:bg-muted hover:text-foreground transition-colors">
            <UserPlus className="w-4 h-4 mr-1.5" /> Persona nueva
          </button>
        </div>
      </div>
      <SelectorDuracion valor={duracion} onChange={setDuracion} />
    </div>
  )
}
