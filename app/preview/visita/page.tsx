import { notFound } from "next/navigation"
import { MarcoCelular } from "../MarcoCelular"
import { VisitaDetalleClient } from "@/app/(comerciales)/comerciales/visitas/[id]/VisitaDetalleClient"

/** Vista previa de diseño (SOLO desarrollo): visita en curso y formulario de cierre. */
export default function PreviewVisitaPage() {
  if (process.env.NODE_ENV === 'production') notFound()

  // eslint-disable-next-line react-hooks/purity -- componente de servidor: se evalúa una vez por petición
  const inicio = new Date(Date.now() - 27 * 60_000).toISOString()
  const visita = { id: 'demo', es_actividad: false, hora_checkin: inicio, agencia: { nombre: 'Kaia Travel' } }
  const actividad = { id: 'demo-act', es_actividad: true, titulo_actividad: 'Cotizaciones', hora_checkin: inicio }

  return (
    <div className="min-h-screen bg-muted/60 py-8 flex flex-wrap justify-center gap-10">
      <MarcoCelular titulo="Visita en curso · cierre">
        <VisitaDetalleClient visita={visita} catalogoRegalos={[]} />
      </MarcoCelular>
      <MarcoCelular titulo="Actividad interna · cierre">
        <VisitaDetalleClient visita={actividad} catalogoRegalos={[]} />
      </MarcoCelular>
    </div>
  )
}
