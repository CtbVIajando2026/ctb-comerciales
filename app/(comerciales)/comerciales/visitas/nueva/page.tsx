"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { AgenciaBuscador } from "@/components/comerciales/AgenciaBuscador"
import { ContactoPicker } from "@/components/comerciales/ContactoPicker"
import { CheckInButton } from "@/components/comerciales/CheckInButton"
import { MapPin } from "lucide-react"
import { iniciarVisita } from "@/app/(comerciales)/actions"
import { AgenciaRegistroModal } from "@/components/comerciales/AgenciaRegistroModal"
import { addToOfflineQueue } from "@/lib/offlineStore"
import { toast } from "sonner"
import { CheckOutForm } from "@/components/comerciales/CheckOutForm"
import { PasosRuta } from "@/components/comerciales/PasosRuta"
import { EncabezadoFlujo, AgenciaDestino, SelectorDuracion } from "@/components/comerciales/NuevaVisitaPiezas"

export default function NuevaVisitaPage() {
  const router = useRouter()
  const [agenciaSeleccionada, setAgenciaSeleccionada] = useState<any | null>(null)
  const [contactoSeleccionado, setContactoSeleccionado] = useState<any | null>(null)
  const [timerProgramado, setTimerProgramado] = useState<string>("none")
  const [modalRegistroAbierto, setModalRegistroAbierto] = useState(false)
  const [offlineTempId, setOfflineTempId] = useState<string | null>(null)

  const handleCrearNuevaAgencia = () => {
    setModalRegistroAbierto(true)
  }

  const handleAgenciaRegistrada = (agencia: any, contacto: any) => {
    setAgenciaSeleccionada(agencia)
    if (contacto) {
      setContactoSeleccionado(contacto)
    }
  }

  const handleCheckIn = async () => {
    if (!agenciaSeleccionada) return

    let lat: number | null = null
    let lng: number | null = null

    try {
      // Usar helper de GPS estricto (importado dinámicamente o asumiendo que agregaremos el import arriba)
      const geo = await import('@/lib/geolocation')
      const coords = await geo.obtenerCoordenadasActuales()
      lat = coords.lat
      lng = coords.lng
    } catch (e: any) {
      toast.warning("GPS no disponible", { description: "Guardando visita sin ubicación precisa." })
      // NO ABORTAMOS, CONTINUAMOS SIN GPS
    }

    try {
      const res = await iniciarVisita({
        agencia_id: agenciaSeleccionada.id,
        contacto_id: contactoSeleccionado?.id,
        gps_lat: lat,
        gps_lng: lng,
        timer_programado_min: timerProgramado === "none" ? null : parseInt(timerProgramado, 10)
      })

      if (!res.success) {
        toast.error("Error", { description: res.error || "Hubo un error al iniciar la visita." })
        return
      }

      const nuevaVisita = res.data
      toast.success("Check-In exitoso", { description: `Iniciaste visita en ${agenciaSeleccionada.nombre}` })
      // Redirigir directamente a la interfaz del timer y checkout
      router.push(`/comerciales/visitas/${nuevaVisita.id}`)
    } catch (e: any) {
      console.error(e)
      // Si falla por falta de internet, guardamos en local y NO redirigimos
      if (e.message?.includes('fetch') || !navigator.onLine) {
        toast.warning("Sin conexión. Guardando localmente.", { description: "Ahora puedes llenar tus notas de salida (Check-out)." })
        
        const tempId = `temp_${Date.now()}`
        addToOfflineQueue('CHECKIN', {
          agencia_id: agenciaSeleccionada.id,
          contacto_id: contactoSeleccionado?.id,
          gps_lat: lat,
          gps_lng: lng,
          timer_programado_min: timerProgramado === "none" ? null : parseInt(timerProgramado, 10)
        }, tempId)
        
        setOfflineTempId(tempId)
      } else {
        toast.error("Error", { description: e.message || "Hubo un error al iniciar la visita." })
      }
    }
  }

  return (
    <div className="min-h-screen">
      <main className="max-w-lg mx-auto space-y-6 pb-32">
        <EncabezadoFlujo
          titulo="Nueva visita"
          subtitulo={agenciaSeleccionada ? agenciaSeleccionada.nombre : 'Elige la agencia que visitas'}
        />

        {!offlineTempId && (
          <div className="bg-card rounded-2xl border border-border sombra-suave px-4 py-3.5">
            <PasosRuta pasos={['Agencia', 'Contacto', 'Inicio']} actual={agenciaSeleccionada ? 1 : 0} />
          </div>
        )}

        {!offlineTempId && !agenciaSeleccionada && (
          <section className="animate-in fade-in slide-in-from-bottom-2 duration-300 space-y-3">
            <h2 className="font-heading text-base font-semibold px-1">¿A qué agencia vas?</h2>
            <AgenciaBuscador
              onSelect={setAgenciaSeleccionada}
              onCrearNueva={handleCrearNuevaAgencia}
            />
          </section>
        )}

        {!offlineTempId && agenciaSeleccionada && (
          <section className="animate-in fade-in slide-in-from-right-2 duration-300 space-y-6">
            <AgenciaDestino
              agencia={agenciaSeleccionada}
              onCambiar={() => {
                setAgenciaSeleccionada(null)
                setContactoSeleccionado(null)
              }}
            />

            <ContactoPicker
              agenciaId={agenciaSeleccionada.id}
              selectedContactoId={contactoSeleccionado?.id ?? null}
              onSelect={setContactoSeleccionado}
            />

            <SelectorDuracion valor={timerProgramado} onChange={setTimerProgramado} />

            <div className="pt-2">
              <CheckInButton onCheckIn={handleCheckIn} />
              <p className="flex items-center justify-center gap-1.5 text-xs text-muted-foreground mt-3">
                <MapPin className="size-3.5" /> Se guardará tu ubicación al iniciar.
              </p>
            </div>
          </section>
        )}

        {offlineTempId && (
          <section className="animate-in slide-in-from-bottom-4 duration-500 mt-8">
            <div className="border border-warning/25 bg-warning/5 p-4 rounded-xl mb-6">
              <h3 className="font-semibold text-warning mb-1">Check-in guardado en el celular</h3>
              <p className="text-sm text-muted-foreground">
                Tu hora de entrada ha sido guardada en el celular. Por favor, llena tus notas de salida aquí mismo cuando termines.
              </p>
            </div>
            
            <div className="bg-card p-5 rounded-2xl border border-border sombra-suave">
              <h3 className="font-heading text-lg font-semibold mb-4">Notas de salida (sin conexión)</h3>
              <CheckOutForm onSubmit={(data) => {
                addToOfflineQueue('CHECKOUT', {
                  visitaId: offlineTempId,
                  data: {
                    ...data,
                    hora_checkout_local: new Date().toISOString()
                  }
                })
                toast.success("Visita completada localmente", { description: "Se sincronizará cuando recuperes el internet." })
                router.push('/comerciales/dashboard')
              }} esActividad={false} catalogoRegalos={[]} />
            </div>
          </section>
        )}
      </main>

      <AgenciaRegistroModal 
        isOpen={modalRegistroAbierto}
        onClose={() => setModalRegistroAbierto(false)}
        onSuccess={handleAgenciaRegistrada}
      />
    </div>
  )
}
