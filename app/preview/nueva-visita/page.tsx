import { notFound } from "next/navigation"
import { MapPin } from "lucide-react"
import { MarcoCelular } from "../MarcoCelular"
import { PasosRuta } from "@/components/comerciales/PasosRuta"
import { EncabezadoFlujo, AgenciaDestino } from "@/components/comerciales/NuevaVisitaPiezas"
import { VistaPreviaInteractiva } from "./VistaPreviaInteractiva"

/** Vista previa de diseño (SOLO desarrollo): flujo de Nueva visita. */
export default function PreviewNuevaVisitaPage() {
  if (process.env.NODE_ENV === 'production') notFound()

  return (
    <div className="min-h-screen bg-muted/60 py-8 flex flex-wrap justify-center gap-10">
      <MarcoCelular titulo="Paso 1 · Elegir agencia">
        <div className="space-y-6">
          <EncabezadoFlujo titulo="Nueva visita" subtitulo="Elige la agencia que visitas" />
          <div className="bg-card rounded-2xl border border-border sombra-suave px-4 py-3.5">
            <PasosRuta pasos={['Agencia', 'Contacto', 'Inicio']} actual={0} />
          </div>
          <section className="space-y-3">
            <h2 className="font-heading text-base font-semibold px-1">¿A qué agencia vas?</h2>
            <VistaPreviaInteractiva tipo="buscador" />
          </section>
        </div>
      </MarcoCelular>

      <MarcoCelular titulo="Paso 2 · Contacto, duración e inicio">
        <div className="space-y-6">
          <EncabezadoFlujo titulo="Nueva visita" subtitulo="Kaia Travel" />
          <div className="bg-card rounded-2xl border border-border sombra-suave px-4 py-3.5">
            <PasosRuta pasos={['Agencia', 'Contacto', 'Inicio']} actual={1} />
          </div>
          <AgenciaDestino agencia={{ nombre: 'Kaia Travel', direccion: 'Av. Remigio Crespo 2-45', ciudad: 'Cuenca' }} />
          <VistaPreviaInteractiva tipo="contacto-duracion" />
          <div className="pt-2">
            <VistaPreviaInteractiva tipo="checkin" />
            <p className="flex items-center justify-center gap-1.5 text-xs text-muted-foreground mt-3">
              <MapPin className="size-3.5" /> Se guardará tu ubicación al iniciar.
            </p>
          </div>
        </div>
      </MarcoCelular>
    </div>
  )
}

