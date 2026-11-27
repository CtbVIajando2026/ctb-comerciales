import { notFound } from "next/navigation"
import Link from "next/link"
import { Plus, Clock } from "lucide-react"
import { Button } from "@/components/ui/button"
import { LiveLocationHeader } from "@/components/comerciales/LiveLocationHeader"
import { MetaBar } from "@/components/comerciales/MetaBar"
import { ActiveVisitBlock } from "@/components/comerciales/ActiveVisitBlock"
import { VisitaCard } from "@/components/comerciales/VisitaCard"
import { Itinerario, ItinerarioHueco } from "@/components/comerciales/Itinerario"
import { NuevaActividadButton } from "@/components/comerciales/NuevaActividadButton"
import { BottomNav } from "@/components/comerciales/BottomNav"

/**
 * Vista previa de diseño (SOLO desarrollo): la pantalla de inicio del comercial
 * con datos de ejemplo, en un marco de celular. En producción responde 404.
 */
export default async function PreviewComercialPage({ searchParams }: { searchParams: Promise<{ activa?: string }> }) {
  if (process.env.NODE_ENV === 'production') notFound()
  const { activa } = await searchParams

  // eslint-disable-next-line react-hooks/purity -- componente de servidor: se evalúa una vez por petición
  const hace = (min: number) => new Date(Date.now() - min * 60_000).toISOString()
  const visitaActiva = activa === '1'
    ? { id: 'demo-activa', agencia: { nombre: 'Kaia Travel' }, es_actividad: false, hora_checkin: hace(23), alerta_fraude_checkin: false }
    : undefined

  const items = [
    { id: 'd3', agenciaNombre: 'Alexa Travel', hora_checkin: hace(95), hora_checkout: hace(52), duracion: '43 min', estado: 'completada', observaciones: 'Promo + cotización: Turquía 16 pax para mayo', badgeGPS: { label: 'Lejos de la agencia', tipo: 'lejano' as const } },
    { id: 'd2', agenciaNombre: 'Personal / Almuerzo', hora_checkin: hace(190), hora_checkout: hace(130), duracion: '1 h', estado: 'completada', esActividad: true, observaciones: 'Fin almuerzo' },
    { id: 'd1', agenciaNombre: 'Boom Travel', hora_checkin: hace(260), hora_checkout: hace(222), duracion: '38 min', estado: 'completada', observaciones: 'Promo destino: interesados en Galápagos' },
  ]

  return (
    <div className="min-h-screen bg-muted/60 py-8 flex justify-center">
      <div className="w-[390px] h-[844px] rounded-[2.5rem] border-[10px] border-ink/90 bg-background overflow-hidden relative shadow-2xl">
        <div className="h-full overflow-y-auto px-4 pt-5 pb-28 space-y-5">
          <LiveLocationHeader perfil={{ nombre_completo: 'Mateo Coellar', ciudad_zona: 'Cuenca' }} notificacionesCount={2} />

          <div role="status" className="flex items-start gap-3 rounded-xl border border-warning/25 bg-warning/5 p-4">
            <Clock className="size-5 text-warning shrink-0 mt-0.5" />
            <div>
              <p className="text-sm font-semibold">Llevas 52 min sin registrar</p>
              <p className="text-[13px] text-muted-foreground mt-0.5">Registra la visita o actividad en la que estás.</p>
            </div>
          </div>

          <section className="bg-card rounded-2xl border border-border sombra-suave p-5">
            <MetaBar realizadas={2} meta={8} justificado={false} actividades={1} />
          </section>

          <ActiveVisitBlock visita={visitaActiva} />

          {!visitaActiva && (
            <section className="grid gap-2.5">
              <Link href="#" className="block">
                <Button className="w-full h-14 rounded-xl text-base font-semibold shadow-sm gap-2">
                  <Plus className="size-5" /> Nueva visita
                </Button>
              </Link>
              <NuevaActividadButton />
            </section>
          )}

          <section>
            <div className="flex items-baseline justify-between mb-3 px-1">
              <h2 className="font-heading text-base font-semibold">Labores de hoy</h2>
              <span className="text-xs text-muted-foreground tabular">3 registradas</span>
            </div>
            <Itinerario>
              <VisitaCard visita={items[0]} />
              <ItinerarioHueco desde="11:48" hasta="12:26" duracion="38 min" />
              <VisitaCard visita={items[1]} />
              <VisitaCard visita={items[2]} />
            </Itinerario>
          </section>
        </div>
        {/* La barra real es fixed; aquí se contiene dentro del marco */}
        <div className="absolute inset-x-0 bottom-0 [&_nav]:!absolute [&_nav]:!flex">
          <BottomNav />
        </div>
      </div>
    </div>
  )
}
