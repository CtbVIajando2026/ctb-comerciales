import Link from "next/link"
import { Button } from "@/components/ui/button"
import { MetaBar } from "@/components/comerciales/MetaBar"
import { VisitaCard } from "@/components/comerciales/VisitaCard"
import { Itinerario, ItinerarioHueco, formatearDuracion } from "@/components/comerciales/Itinerario"
import { ActiveVisitBlock } from "@/components/comerciales/ActiveVisitBlock"
import { Plus, Clock, Briefcase, ShieldAlert } from "lucide-react"
import { obtenerMeticasDashboard } from "@/app/(comerciales)/actions"
import { calcularDistanciaMetros } from "@/lib/geolocation"
import { NuevaActividadButton } from "@/components/comerciales/NuevaActividadButton"
import { LiveLocationHeader } from "@/components/comerciales/LiveLocationHeader"
import { obtenerNotificaciones, Notificacion } from "@/app/(comerciales)/actions_notificaciones"
import { createClient } from "@/lib/supabase/server"
import { CumpleanosPopup } from "@/components/comerciales/CumpleanosPopup"

export const dynamic = 'force-dynamic'

export default async function DashboardPage() {
  const data = await obtenerMeticasDashboard()
  
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  let notificacionesHoy = 0
  let notifs: Notificacion[] = []
  if (user) {
    notifs = await obtenerNotificaciones(user.id)
    notificacionesHoy = notifs.filter(n => n.es_hoy).length
  }
  
  if (!data) {
    return <div>Error cargando datos. Por favor inicia sesión de nuevo.</div>
  }

  const { visitas, meta, justificacionHoy, perfil } = data

  const visitaActiva = visitas.find((v: any) => v.estado === 'abierta')
  const itemsCompletados = visitas.filter((v: any) => v.estado === 'completada')
  
  // Solo las visitas reales cuentan para la meta numérica
  const visitasRealesCompletadas = itemsCompletados.filter((v: any) => !v.es_actividad)
  
  const justificado = justificacionHoy ? true : false

  // Saber si es fin de semana (sábado o domingo) en Ecuador
  const dateStr = new Date().toLocaleString("en-US", {timeZone: "America/Guayaquil"})
  const ecDate = new Date(dateStr)
  const day = ecDate.getDay()
  const esFinDeSemana = day === 0 || day === 6
  const esDiaLaboral = day >= 1 && day <= 5

  // --- CÁLCULO DE GAPS DE INACTIVIDAD ---
  type TimelineItem = 
    | { type: 'visita'; data: any }
    | { type: 'gap'; start: string; end: string; durationMin: number }

  const formatterEC = new Intl.DateTimeFormat('en-CA', { 
    timeZone: 'America/Guayaquil', 
    year: 'numeric', 
    month: '2-digit', 
    day: '2-digit' 
  })
  const ecDateStr = formatterEC.format(new Date()) // YYYY-MM-DD en Ecuador
  const inicioJornada = new Date(`${ecDateStr}T09:00:00-05:00`)
  const finJornada = new Date(`${ecDateStr}T18:00:00-05:00`)
  // Date.now() es el instante real; ecDate (hora de pared de Ecuador) queda 5 h atrás en un servidor UTC
  // eslint-disable-next-line react-hooks/purity -- componente de servidor: se evalúa una vez por petición
  const ahoraMs = Date.now()
  const esHoraLaboral = ahoraMs >= inicioJornada.getTime() && ahoraMs <= finJornada.getTime()

  const itemsCronologicos = [...itemsCompletados].sort(
    (a, b) => new Date(a.hora_checkin).getTime() - new Date(b.hora_checkin).getTime()
  )

  const timelineItems: TimelineItem[] = []
  let ultimoCheckoutTime = inicioJornada.getTime()

  if (esDiaLaboral && !justificado) {
    // 1. Verificar gap inicial (09:00 AM al primer check-in)
    if (itemsCronologicos.length > 0) {
      const primerCheckin = new Date(itemsCronologicos[0].hora_checkin).getTime()
      const diffInicioMin = (primerCheckin - inicioJornada.getTime()) / 60000
      if (diffInicioMin >= 30) {
        timelineItems.push({
          type: 'gap',
          start: inicioJornada.toISOString(),
          end: itemsCronologicos[0].hora_checkin,
          durationMin: Math.floor(diffInicioMin)
        })
      }
    }
  }

  // 2. Interpolar gaps entre visitas completadas
  itemsCronologicos.forEach((item, index) => {
    timelineItems.push({ type: 'visita', data: item })
    
    if (esDiaLaboral && index < itemsCronologicos.length - 1) {
      const checkoutActual = new Date(item.hora_checkout).getTime()
      const checkinSiguiente = new Date(itemsCronologicos[index + 1].hora_checkin).getTime()
      const diffMin = (checkinSiguiente - checkoutActual) / 60000
      if (diffMin >= 30) {
        timelineItems.push({
          type: 'gap',
          start: item.hora_checkout,
          end: itemsCronologicos[index + 1].hora_checkin,
          durationMin: Math.floor(diffMin)
        })
      }
    }
    
    if (item.hora_checkout) {
      ultimoCheckoutTime = Math.max(ultimoCheckoutTime, new Date(item.hora_checkout).getTime())
    }
  })

  // 3. Verificar gap de inactividad actual (si estamos en jornada laboral)
  let inactividadActualMin = 0
  if (esDiaLaboral && esHoraLaboral && !justificado && !visitaActiva) {
    const diffActualMin = (ahoraMs - ultimoCheckoutTime) / 60000
    if (diffActualMin >= 30) {
      inactividadActualMin = Math.floor(diffActualMin)
      timelineItems.push({
        type: 'gap',
        start: new Date(ultimoCheckoutTime).toISOString(),
        end: new Date(ahoraMs).toISOString(),
        durationMin: inactividadActualMin
      })
    }
  }

  // --- CÁLCULO DE CUMPLIMIENTO ALMUERZO/MOVILIZACION ---
  let maxDistanciaHoy = 0
  const puntosGPS = itemsCompletados.filter((v: any) => v.gps_lat && v.gps_lng)
  for (let i = 0; i < puntosGPS.length; i++) {
    for (let j = i + 1; j < puntosGPS.length; j++) {
      const dist = calcularDistanciaMetros(puntosGPS[i].gps_lat, puntosGPS[i].gps_lng, puntosGPS[j].gps_lat, puntosGPS[j].gps_lng)
      if (dist > maxDistanciaHoy) maxDistanciaHoy = dist
    }
  }

  const movilizado = maxDistanciaHoy > 2000
  const tieneTransporte = itemsCompletados.some((v: any) => v.es_actividad && v.titulo_actividad === 'Transporte / Movilización')
  const tieneAlmuerzo = itemsCompletados.some((v: any) => v.es_actividad && v.titulo_actividad === 'Personal / Almuerzo')
  
  const horasJornadaAct = itemsCronologicos.length > 0 
    ? (ultimoCheckoutTime - new Date(itemsCronologicos[0].hora_checkin).getTime()) / (1000 * 60 * 60)
    : 0

  const faltaTransporteDash = movilizado && !tieneTransporte
  const faltaAlmuerzoDash = movilizado && horasJornadaAct > 5 && !tieneAlmuerzo
  const mostrarAlertaCumplimiento = (ecDate.getHours() >= 17) && (faltaTransporteDash || faltaAlmuerzoDash)

  const timelineOrdenado = [...timelineItems].reverse()

  const fmtHora = (isoStr: string) => new Date(isoStr).toLocaleTimeString('es-EC', {
    timeZone: 'America/Guayaquil', hour: '2-digit', minute: '2-digit', hour12: false
  })
  const fmtDuracion = formatearDuracion

  return (
    <div className="min-h-screen -mx-4 -mt-4 md:mx-0 md:mt-0 px-4 pt-5 md:pt-0">
      <CumpleanosPopup notificacionesHoy={notifs.filter(n => n.es_hoy)} />
      <div className="max-w-lg mx-auto space-y-5">

        <LiveLocationHeader perfil={perfil} notificacionesCount={notificacionesHoy} />

        {/* Aviso de inactividad actual */}
        {inactividadActualMin >= 30 && (
          <div role="status" className="flex items-start gap-3 rounded-xl border border-warning/25 bg-warning/5 p-4 animate-in fade-in slide-in-from-top-2 duration-300">
            <Clock className="size-5 text-warning shrink-0 mt-0.5" />
            <div>
              <p className="text-sm font-semibold">Llevas {fmtDuracion(inactividadActualMin)} sin registrar</p>
              <p className="text-[13px] text-muted-foreground mt-0.5">Registra la visita o actividad en la que estás.</p>
            </div>
          </div>
        )}

        {/* Aviso de cumplimiento de fin de día */}
        {mostrarAlertaCumplimiento && (
          <div role="alert" className="flex items-start gap-3 rounded-xl border border-destructive/25 bg-destructive/5 p-4 animate-in fade-in slide-in-from-top-2 duration-300">
            <ShieldAlert className="size-5 text-destructive shrink-0 mt-0.5" />
            <div>
              <p className="text-sm font-semibold">Falta completar tu informe del día</p>
              <p className="text-[13px] text-muted-foreground mt-0.5">
                Te movilizaste durante la jornada pero no registraste
                {faltaTransporteDash && faltaAlmuerzoDash ? ' tu movilización ni tu almuerzo' : faltaTransporteDash ? ' tu movilización' : ' tu almuerzo'}.
                Es obligatorio para justificar tus horas.
              </p>
            </div>
          </div>
        )}

        {/* Meta del día */}
        <section className="bg-card rounded-2xl border border-border sombra-suave p-5 animate-in fade-in slide-in-from-bottom-2 duration-500 fill-mode-both delay-75">
          <MetaBar
            realizadas={visitasRealesCompletadas.length}
            meta={meta}
            justificado={justificado}
            actividades={itemsCompletados.length - visitasRealesCompletadas.length}
            esFinDeSemana={esFinDeSemana}
          />
        </section>

        <ActiveVisitBlock visita={visitaActiva} />

        {/* Acciones principales */}
        {!visitaActiva && (
          <section className="grid gap-2.5 animate-in fade-in slide-in-from-bottom-2 duration-500 fill-mode-both delay-150">
            <Link href="/comerciales/visitas/nueva" className="block">
              <Button className="w-full h-14 rounded-xl text-base font-semibold shadow-sm gap-2">
                <Plus className="size-5" /> Nueva visita
              </Button>
            </Link>
            <NuevaActividadButton />
          </section>
        )}

        {/* Itinerario de hoy */}
        <section className="animate-in fade-in duration-500 fill-mode-both delay-200">
          <div className="flex items-baseline justify-between mb-3 px-1">
            <h2 className="font-heading text-base font-semibold">Labores de hoy</h2>
            {itemsCompletados.length > 0 && (
              <span className="text-xs text-muted-foreground tabular">{itemsCompletados.length} registradas</span>
            )}
          </div>

          {timelineOrdenado.length > 0 ? (
            <Itinerario>
                {timelineOrdenado.map((item: any) => {
                  if (item.type === 'gap') {
                    return (
                      <ItinerarioHueco
                        key={`gap-${item.start}`}
                        desde={fmtHora(item.start)}
                        hasta={fmtHora(item.end)}
                        duracion={fmtDuracion(item.durationMin)}
                      />
                    )
                  }

                  const v = item.data
                  return (
                    <VisitaCard
                      key={v.id}
                      visita={{
                        id: v.id,
                        agenciaNombre: v.es_actividad ? v.titulo_actividad : v.agencia?.nombre,
                        hora_checkin: v.hora_checkin,
                        hora_checkout: v.hora_checkout,
                        duracion: v.hora_checkout ? fmtDuracion(Math.floor((new Date(v.hora_checkout).getTime() - new Date(v.hora_checkin).getTime()) / 60000)) : null,
                        estado: v.estado,
                        badgeGPS: (!v.es_actividad && (v.alerta_fraude_checkin || v.alerta_fraude_checkout)) ? { label: 'Lejos de la agencia', tipo: 'lejano' } : undefined,
                        esActividad: v.es_actividad,
                        observaciones: v.es_actividad
                          ? (v.titulo_actividad === 'Transporte / Movilización' && v.gps_lat && v.gps_lng && v.gps_lat_checkout && v.gps_lng_checkout
                              ? `Distancia recorrida: ${(calcularDistanciaMetros(v.gps_lat, v.gps_lng, v.gps_lat_checkout, v.gps_lng_checkout) / 1000).toFixed(2)} km. ${v.observaciones || ''}`
                              : v.observaciones)
                          : (v.temas && v.temas.length > 0 ? `${v.temas.join(', ')}${v.temas_texto_libre ? `: ${v.temas_texto_libre}` : ''}` : v.observaciones)
                      }}
                    />
                  )
                })}
            </Itinerario>
          ) : (
            <div className="rounded-2xl border border-dashed border-border bg-card/50 px-6 py-10 text-center">
              <Briefcase className="size-6 text-muted-foreground/60 mx-auto" />
              <p className="font-heading text-[15px] font-semibold mt-3">Tu itinerario de hoy está vacío</p>
              <p className="text-[13px] text-muted-foreground mt-1">Cuando cierres una visita o actividad aparecerá aquí.</p>
            </div>
          )}
        </section>

        <div className="h-4" />
      </div>
    </div>
  )
}
