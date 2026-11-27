"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import { MapPin } from "lucide-react"
import { VisitaTimer } from "@/components/comerciales/VisitaTimer"
import { CheckOutForm } from "@/components/comerciales/CheckOutForm"
import { EncabezadoFlujo } from "@/components/comerciales/NuevaVisitaPiezas"
import { cerrarVisita } from "@/app/(comerciales)/actions"
import { toast } from "sonner"
import confetti from "canvas-confetti"
import { addToOfflineQueue } from "@/lib/offlineStore"

export function VisitaDetalleClient({ visita, catalogoRegalos }: { visita: any, catalogoRegalos?: any[] }) {
  const router = useRouter()
  const [cerrando, setCerrando] = useState(false)

  const handleCerrarVisita = async (data: any) => {
    setCerrando(true)

    let lat: number | null = null
    let lng: number | null = null

    try {
      const geo = await import('@/lib/geolocation')
      const coords = await geo.obtenerCoordenadasActuales()
      lat = coords.lat
      lng = coords.lng
    } catch (e: any) {
      toast.error("GPS Obligatorio", { description: e.message || "Debes encender tu GPS para finalizar la visita." })
      setCerrando(false)
      return // ABORTAR CHECK-OUT SI NO HAY GPS
    }
    
    try {
      const payload = {
        gps_lat_checkout: lat,
        gps_lng_checkout: lng,
        temas: data.temas,
        temas_texto_libre: data.otroTema,
        observaciones: data.observaciones,
        proximo_paso: data.proximoPaso,
        proximo_paso_fecha: data.proximoPasoFecha,
        hora_checkout_local: new Date().toISOString(), // La hora exacta local
        entregas: data.entregas || []
      }

      if (!navigator.onLine) {
        // Guardado Offline usando el nuevo store
        addToOfflineQueue('CHECKOUT', {
          visitaId: visita.id,
          data: payload,
          agenciaNombre: visita.es_actividad ? visita.titulo_actividad : visita.agencia?.nombre
        })
        
        toast.success("Guardado Offline", { 
          description: "Sin conexión. Se guardó en el celular y se sincronizará automáticamente.",
          duration: 6000
        })
        router.push('/comerciales/dashboard')
        return
      }

      // Guardado Online (Normal)
      const res = await cerrarVisita(visita.id, payload)
      
      if (res?.alerta_fraude_checkout) {
        toast.error("Alerta de Ubicación", { 
          description: "La visita fue cerrada, pero el sistema detectó que estabas lejos de la Agencia. Esto generará una novedad.", 
          duration: 8000 
        })
      } else {
        toast.success(visita.es_actividad ? "Actividad completada" : "Visita completada", { description: "Tus datos han sido guardados correctamente." })
      }
      
      if (res?.meta_alcanzada) {
        toast.success("¡Meta Diaria Alcanzada!", { 
          description: "Has completado tu objetivo de visitas de hoy. ¡Excelente trabajo!",
          duration: 6000
        })
        
        const duration = 3 * 1000
        const end = Date.now() + duration
        
        const frame = () => {
          confetti({
            particleCount: 5,
            angle: 60,
            spread: 55,
            origin: { x: 0 },
            colors: ['#22c55e', '#3b82f6', '#eab308']
          })
          confetti({
            particleCount: 5,
            angle: 120,
            spread: 55,
            origin: { x: 1 },
            colors: ['#22c55e', '#3b82f6', '#eab308']
          })
          if (Date.now() < end) {
            requestAnimationFrame(frame)
          } else {
            router.push('/comerciales/dashboard')
          }
        }
        frame()
      } else {
        router.push('/comerciales/dashboard')
      }
      
    } catch (e) {
      console.error(e)
      toast.error("Error", { description: "Hubo un error al cerrar." })
      setCerrando(false)
    }
  }

  return (
    <div className="min-h-screen">
      <main className="max-w-lg mx-auto space-y-5 pb-32">
        <EncabezadoFlujo
          titulo={visita.es_actividad ? 'Actividad en curso' : 'Visita en curso'}
          subtitulo={visita.es_actividad ? visita.titulo_actividad : visita.agencia?.nombre}
        />

        {/* Pase de la visita: destino + cronómetro */}
        <div className="bg-card rounded-2xl border border-border sombra-suave overflow-hidden">
          <div className="p-5 pb-4 flex items-start justify-between gap-4">
            <div className="min-w-0">
              <p className="text-[11px] font-medium uppercase tracking-[0.14em] text-muted-foreground">
                {visita.es_actividad ? 'Actividad' : 'Destino'}
              </p>
              <h2 className="font-heading text-xl font-semibold leading-snug mt-0.5 truncate">
                {visita.es_actividad ? visita.titulo_actividad : visita.agencia?.nombre}
              </h2>
              <p className="flex items-center gap-1 text-[13px] text-muted-foreground mt-1">
                <MapPin className="size-3.5" /> Ubicación de entrada guardada
              </p>
            </div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-accent text-primary px-2.5 py-1 text-[11px] font-semibold shrink-0">
              <span className="relative flex size-1.5">
                <span className="absolute inline-flex size-full rounded-full bg-primary opacity-60 animate-ping" />
                <span className="relative inline-flex size-1.5 rounded-full bg-primary" />
              </span>
              En curso
            </span>
          </div>
          <div className="perforacion px-5">
            <span className="ruta-punteada block h-1 text-border" />
          </div>
          <div className="p-5 pt-4 flex items-end justify-between">
            <div>
              <p className="text-[11px] font-medium uppercase tracking-[0.14em] text-muted-foreground">Tiempo transcurrido</p>
              <div className="mt-1.5"><VisitaTimer horaInicio={visita.hora_checkin} /></div>
            </div>
            <p className="text-right text-[13px] text-muted-foreground tabular">
              Entrada<br />
              <span className="font-semibold text-foreground">
                {new Date(visita.hora_checkin).toLocaleTimeString('es-EC', { timeZone: 'America/Guayaquil', hour: '2-digit', minute: '2-digit', hour12: false })}
              </span>
            </p>
          </div>
        </div>

        {cerrando ? (
          <div className="text-center py-12 space-y-4" role="status">
            <div className="size-10 border-[3px] border-primary border-t-transparent rounded-full animate-spin mx-auto" />
            <p className="font-heading text-base font-semibold">Guardando ubicación y cerrando…</p>
          </div>
        ) : (
          <div className="bg-card p-5 rounded-2xl border border-border sombra-suave">
            <CheckOutForm onSubmit={handleCerrarVisita} esActividad={visita.es_actividad} catalogoRegalos={catalogoRegalos} />
          </div>
        )}
      </main>
    </div>
  )
}
