"use client"

import { toast } from "sonner"
import { useState, useEffect } from "react"
import { Button } from "@/components/ui/button"
import { User, UserPlus, Check, Phone, Mail, Calendar } from "lucide-react"
import { obtenerContactos, crearContacto } from "@/app/(comerciales)/actions"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"

interface ContactoPickerProps {
  agenciaId: string
  selectedContactoId: string | null
  onSelect: (contacto: any | null) => void
}

export function ContactoPicker({ agenciaId, selectedContactoId, onSelect }: ContactoPickerProps) {
  const [contactos, setContactos] = useState<any[]>([])
  const [creandoNuevo, setCreandoNuevo] = useState(false)
  const [nuevoNombre, setNuevoNombre] = useState("")
  const [nuevoCargo, setNuevoCargo] = useState("")
  const [nuevoTelefono, setNuevoTelefono] = useState("")
  const [nuevoEmail, setNuevoEmail] = useState("")
  const [nuevoCumpleanos, setNuevoCumpleanos] = useState("")
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    const cargarContactos = async () => {
      const data = await obtenerContactos(agenciaId)
      setContactos(data)
    }
    cargarContactos()
  }, [agenciaId])

  const handleCrearNuevo = async () => {
    if (!nuevoNombre.trim()) return
    setLoading(true)
    try {
      const nuevo = await crearContacto(agenciaId, nuevoNombre, nuevoCargo, nuevoTelefono, nuevoEmail, nuevoCumpleanos)
      if (!nuevo) {
        toast.error("No se guardó el contacto", { description: "Revisa tu conexión o vuelve a iniciar sesión e inténtalo otra vez." })
        return
      }
      setContactos([...contactos, nuevo])
      onSelect(nuevo)
      setCreandoNuevo(false)
      setNuevoNombre("")
      setNuevoCargo("")
      setNuevoTelefono("")
      setNuevoEmail("")
      setNuevoCumpleanos("")
    } catch {
      toast.error("No se guardó el contacto", { description: "Revisa tu conexión e inténtalo otra vez." })
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="space-y-3">
      <div>
        <h3 className="font-heading text-base font-semibold">¿Con quién te reúnes?</h3>
        <p className="text-[13px] text-muted-foreground mt-0.5">Opcional. Elige un contacto o agrega uno nuevo.</p>
      </div>
      
      <div className="flex flex-wrap gap-2">
        {contactos.map(contacto => {
          const isSelected = selectedContactoId === contacto.id
          return (
            <button
              key={contacto.id}
              onClick={() => onSelect(isSelected ? null : contacto)}
              aria-pressed={isSelected}
              className={`flex items-center px-3.5 py-2.5 rounded-xl border text-sm font-medium transition-colors text-left leading-tight ${
                isSelected 
                  ? 'border-primary bg-accent text-primary ring-1 ring-primary' 
                  : 'border-border bg-card hover:bg-muted text-foreground'
              }`}
            >
              <div className="flex flex-col mr-2">
                <span className="font-semibold flex items-center">
                  {isSelected ? <Check className="w-3.5 h-3.5 mr-1.5" /> : <User className="w-3.5 h-3.5 mr-1.5 opacity-70" />}
                  {contacto.nombre}
                </span>
                {contacto.cargo && (
                  <span className={`text-[11px] pl-5 mt-0.5 ${isSelected ? 'text-primary/80' : 'text-muted-foreground'}`}>
                    {contacto.cargo}
                  </span>
                )}
              </div>
            </button>
          )
        })}
        
        <button
          onClick={() => setCreandoNuevo(true)}
          className="flex items-center px-3.5 py-2.5 rounded-xl border border-dashed border-border bg-card/50 text-muted-foreground text-sm font-medium hover:bg-muted hover:text-foreground transition-colors"
        >
          <UserPlus className="w-4 h-4 mr-1.5" />
          Persona nueva
        </button>
      </div>

      {creandoNuevo && (
        <div className="mt-1 p-4 bg-card rounded-xl border border-border sombra-suave flex flex-col gap-4 animate-in fade-in slide-in-from-top-2">
          <div className="space-y-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label className="text-xs text-muted-foreground">Nombre completo *</Label>
                <Input 
                  autoFocus
                  placeholder="Ej. María Pérez" 
                  value={nuevoNombre}
                  onChange={(e) => setNuevoNombre(e.target.value)}
                  className="bg-background h-10"
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs text-muted-foreground">Cargo (Opcional)</Label>
                <Input 
                  placeholder="Ej. Asesora de Ventas" 
                  value={nuevoCargo}
                  onChange={(e) => setNuevoCargo(e.target.value)}
                  className="bg-background h-10"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label className="text-xs text-muted-foreground flex items-center gap-1"><Phone className="w-3 h-3"/> Teléfono (Opcional)</Label>
                <Input 
                  placeholder="Ej. 0987654321" 
                  value={nuevoTelefono}
                  onChange={(e) => setNuevoTelefono(e.target.value)}
                  className="bg-background h-10"
                />
              </div>
              <div className="space-y-1">
                <Label className="text-xs text-muted-foreground flex items-center gap-1"><Mail className="w-3 h-3"/> Email (Opcional)</Label>
                <Input 
                  type="email"
                  placeholder="Ej. correo@agencia.com" 
                  value={nuevoEmail}
                  onChange={(e) => setNuevoEmail(e.target.value)}
                  className="bg-background h-10"
                />
              </div>
            </div>

            <div className="space-y-1">
              <Label className="text-xs text-muted-foreground flex items-center gap-1"><Calendar className="w-3 h-3"/> Cumpleaños (Opcional)</Label>
              <Input 
                type="date"
                value={nuevoCumpleanos}
                onChange={(e) => setNuevoCumpleanos(e.target.value)}
                className="bg-background h-10 w-full"
              />
            </div>
          </div>

          <div className="flex gap-2 justify-end pt-2 border-t border-border/50">
            <Button onClick={() => setCreandoNuevo(false)} size="sm" variant="ghost" className="h-9 px-4">Cancelar</Button>
            <Button onClick={handleCrearNuevo} size="sm" className="h-9 px-4" disabled={!nuevoNombre.trim() || loading}>
              {loading ? "Agregando..." : "Guardar y Seleccionar"}
            </Button>
          </div>
        </div>
      )}
    </div>
  )
}
