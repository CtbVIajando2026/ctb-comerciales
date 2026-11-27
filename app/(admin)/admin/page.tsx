import { obtenerMetricasEnVivo, obtenerDatosHistoricosAdmin } from '@/app/(admin)/adminActions'
import { DashboardInteractivo } from '@/components/admin/DashboardInteractivo'
import { createClient } from "@/lib/supabase/server"
import { ClipboardList, Navigation, Users, ShieldAlert } from 'lucide-react'

export const dynamic = 'force-dynamic'

export default async function AdminDashboardPage() {
  const data = await obtenerMetricasEnVivo()
  const datosHistoricos = await obtenerDatosHistoricosAdmin()

  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  const { data: perfil } = await supabase
    .from('usuarios_perfil')
    .select('nombre_completo')
    .eq('id', user?.id)
    .single()

  const nombre = (perfil?.nombre_completo || 'Administrador').split(' ')[0]
  const horaEC = Number(new Intl.DateTimeFormat('en-US', { timeZone: 'America/Guayaquil', hour: 'numeric', hour12: false }).format(new Date())) % 24
  const saludo = horaEC < 12 ? 'Buenos días' : horaEC < 19 ? 'Buenas tardes' : 'Buenas noches'
  const fecha = new Date().toLocaleDateString('es-EC', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'America/Guayaquil' })
  const alertas = data.alertas || 0

  const metricas = [
    { label: 'Registros de hoy', valor: data.visitas?.length || 0, icono: ClipboardList, tono: 'neutral' as const },
    { label: 'En ruta ahora', valor: data.activas || 0, icono: Navigation, tono: 'primario' as const },
    { label: 'Comerciales activos', valor: data.comercialesEnRuta || 0, icono: Users, tono: 'neutral' as const },
    { label: 'Alertas GPS hoy', valor: alertas, icono: ShieldAlert, tono: alertas > 0 ? 'alerta' as const : 'ok' as const },
  ]

  return (
    <div className="space-y-8 flex flex-col h-full max-w-7xl w-full mx-auto">
      {/* Encabezado */}
      <header className="flex items-end justify-between gap-4 animate-in fade-in slide-in-from-top-2 duration-500">
        <div>
          <p className="text-sm text-muted-foreground first-letter:uppercase">{fecha}</p>
          <h1 className="font-heading text-2xl md:text-3xl font-semibold tracking-tight mt-1">
            {saludo}, {nombre}
          </h1>
        </div>
        <span className="inline-flex items-center gap-2 rounded-full border border-border bg-card px-3 py-1.5 text-xs font-medium text-muted-foreground shrink-0">
          <span className="relative flex size-2">
            <span className="absolute inline-flex size-full rounded-full bg-success opacity-60 animate-ping" />
            <span className="relative inline-flex size-2 rounded-full bg-success" />
          </span>
          En vivo
        </span>
      </header>

      {/* Métricas del día */}
      <section aria-labelledby="titulo-metricas">
        <h2 id="titulo-metricas" className="sr-only">Métricas del día</h2>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 md:gap-4">
          {metricas.map((m, i) => (
            <div
              key={m.label}
              className="bg-card border border-border rounded-2xl sombra-suave p-4 md:p-5 animate-in fade-in slide-in-from-bottom-2 duration-500 fill-mode-both"
              style={{ animationDelay: `${i * 60}ms` }}
            >
              <div className="flex items-center justify-between">
                <p className="text-[13px] text-muted-foreground">{m.label}</p>
                <span className={`grid place-items-center size-8 rounded-lg ${
                  m.tono === 'primario' ? 'bg-accent text-primary'
                  : m.tono === 'alerta' ? 'bg-destructive/10 text-destructive'
                  : m.tono === 'ok' ? 'bg-success/10 text-success'
                  : 'bg-muted text-muted-foreground'
                }`}>
                  <m.icono className="size-4" />
                </span>
              </div>
              <p className={`font-heading text-3xl md:text-4xl font-semibold tabular tracking-tight mt-3 ${
                m.tono === 'alerta' ? 'text-destructive' : m.tono === 'primario' ? 'text-primary' : ''
              }`}>
                {m.valor}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* Inteligencia de negocio (gráficos) */}
      <DashboardInteractivo data={datosHistoricos} />
    </div>
  )
}
