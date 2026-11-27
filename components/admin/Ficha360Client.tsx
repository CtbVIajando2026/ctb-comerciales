'use client'

import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts'
import {
  ArrowLeft, ArrowUpRight, ArrowDownRight, Minus, Building2, Clock, Timer, Target, Wallet, MapPinned,
  AlertTriangle, ShieldAlert, Info, CheckCircle2, Printer, CalendarClock, Route, ThumbsUp, Wrench, Activity,
} from 'lucide-react'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { AvatarIniciales } from '@/components/shared/AvatarIniciales'
import type { Ficha360, Hallazgo } from '@/lib/ficha360'
import { cn } from '@/lib/utils'

interface Datos {
  comercial: { id: string, nombre: string, ciudad: string | null, telefono: string | null }
  meta: number
  periodo: { hoy: string, desde: string, hasta: string, anteriorDesde: string, anteriorHasta: string }
  comerciales: { id: string, nombre: string }[]
  ficha: Ficha360
}

// ─── Formatos ─────────────────────────────────────────────────────────────
const fmtHoras = (min: number) => {
  if (min < 60) return `${min} min`
  const h = Math.floor(min / 60), m = min % 60
  return m ? `${h} h ${m} min` : `${h} h`
}
const fmtFecha = (dia: string, opts: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'short' }) =>
  new Intl.DateTimeFormat('es-EC', { ...opts, timeZone: 'UTC' }).format(new Date(`${dia}T12:00:00Z`))
const fmtFechaIso = (iso: string) =>
  new Intl.DateTimeFormat('es-EC', { day: 'numeric', month: 'short', timeZone: 'America/Guayaquil' }).format(new Date(iso))
const usd = new Intl.NumberFormat('es-EC', { style: 'currency', currency: 'USD' })

// ─── Periodos rápidos ─────────────────────────────────────────────────────
function rangos(hoy: string) {
  const [y, m] = hoy.split('-').map(Number)
  const finMes = (yy: number, mm: number) => new Date(Date.UTC(yy, mm, 0)).toISOString().slice(0, 10)
  const ini = (yy: number, mm: number) => new Date(Date.UTC(yy, mm - 1, 1)).toISOString().slice(0, 10)
  const menos = (dias: number) => { const d = new Date(`${hoy}T12:00:00Z`); d.setUTCDate(d.getUTCDate() - dias); return d.toISOString().slice(0, 10) }
  const trimIni = Math.floor((m - 1) / 3) * 3 + 1
  return [
    { id: 'mes', label: 'Este mes', desde: ini(y, m), hasta: finMes(y, m) },
    { id: 'mes-ant', label: 'Mes anterior', desde: ini(y, m - 1), hasta: finMes(y, m - 1) },
    { id: '30d', label: 'Últimos 30 días', desde: menos(29), hasta: hoy },
    { id: 'trim', label: 'Este trimestre', desde: ini(y, trimIni), hasta: finMes(y, trimIni + 2) },
  ]
}

// ─── Piezas ───────────────────────────────────────────────────────────────
function Variacion({ valor, invertir = false }: { valor: number | null, invertir?: boolean }) {
  if (valor === null) return <span className="text-xs text-muted-foreground">sin periodo previo</span>
  if (valor === 0) return <span className="inline-flex items-center gap-0.5 text-xs text-muted-foreground"><Minus className="size-3" /> igual que antes</span>
  const bueno = invertir ? valor < 0 : valor > 0
  const Icono = valor > 0 ? ArrowUpRight : ArrowDownRight
  return (
    <span className={cn('inline-flex items-center gap-0.5 text-xs font-medium tabular', bueno ? 'text-success' : 'text-destructive')}>
      <Icono className="size-3.5" /> {valor > 0 ? '+' : ''}{valor}% vs antes
    </span>
  )
}

function Kpi({ icono: Icono, label, valor, pie }: { icono: React.ElementType, label: string, valor: string, pie?: React.ReactNode }) {
  return (
    <div className="bg-card border border-border rounded-2xl sombra-suave p-4">
      <div className="flex items-center justify-between">
        <p className="text-[13px] text-muted-foreground">{label}</p>
        <Icono className="size-4 text-muted-foreground" />
      </div>
      <p className="font-heading text-[26px] leading-tight font-semibold tabular tracking-tight mt-2 whitespace-nowrap">{valor}</p>
      <div className="mt-1 min-h-4">{pie}</div>
    </div>
  )
}

const TONOS: Record<Hallazgo['tono'], { icono: React.ElementType, etiqueta: string, clase: string, barra: string }> = {
  alerta: { icono: ShieldAlert, etiqueta: 'Alerta', clase: 'text-destructive', barra: 'bg-destructive' },
  atencion: { icono: AlertTriangle, etiqueta: 'Revisar', clase: 'text-warning', barra: 'bg-warning' },
  info: { icono: Info, etiqueta: 'Dato', clase: 'text-primary', barra: 'bg-primary' },
  positivo: { icono: CheckCircle2, etiqueta: 'Bien', clase: 'text-success', barra: 'bg-success' },
}

function TarjetaHallazgo({ h }: { h: Hallazgo }) {
  const t = TONOS[h.tono]
  return (
    <article className="relative bg-card border border-border rounded-xl sombra-suave p-4 pl-5 overflow-hidden">
      <span aria-hidden className={cn('absolute left-0 inset-y-0 w-1', t.barra)} />
      <p className={cn('flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-[0.12em]', t.clase)}>
        <t.icono className="size-3.5" /> {t.etiqueta}
      </p>
      <h3 className="font-heading text-[15px] font-semibold mt-1.5 leading-snug">{h.titulo}</h3>
      <p className="text-[13px] text-muted-foreground mt-1 leading-relaxed">{h.detalle}</p>
    </article>
  )
}

function Seccion({ titulo, icono: Icono, accion, children, className }: { titulo: string, icono?: React.ElementType, accion?: React.ReactNode, children: React.ReactNode, className?: string }) {
  return (
    <section className={cn('bg-card border border-border rounded-2xl sombra-suave', className)}>
      <header className="flex items-center justify-between gap-3 px-5 py-3.5 border-b border-border">
        <h2 className="flex items-center gap-2 font-heading text-[15px] font-semibold">
          {Icono && <Icono className="size-4 text-muted-foreground" />} {titulo}
        </h2>
        {accion}
      </header>
      <div className="p-5">{children}</div>
    </section>
  )
}

function TooltipDia({ active, payload, label }: { active?: boolean, payload?: { name: string, value: number, color: string }[], label?: string }) {
  if (!active || !payload?.length || !label) return null
  return (
    <div className="rounded-lg border border-border bg-popover px-3 py-2 text-xs shadow-md">
      <p className="font-semibold mb-1">{fmtFecha(label, { weekday: 'long', day: 'numeric', month: 'short' })}</p>
      {payload.map(p => (
        <p key={p.name} className="flex items-center gap-2 tabular">
          <span className="size-2 rounded-sm" style={{ background: p.color }} /> {p.name}: <b>{p.value}</b>
        </p>
      ))}
    </div>
  )
}

// ─── Pantalla ─────────────────────────────────────────────────────────────
export function Ficha360Client({ datos }: { datos: Datos }) {
  const router = useRouter()
  const { comercial, periodo, ficha: f, meta } = datos
  const opciones = rangos(periodo.hoy)
  const actual = opciones.find(o => o.desde === periodo.desde && o.hasta === periodo.hasta)?.id || 'custom'
  const [desde, setDesde] = useState(periodo.desde)
  const [hasta, setHasta] = useState(periodo.hasta)
  const [verTabla, setVerTabla] = useState(false)
  const [todas, setTodas] = useState(false)

  const ir = (id: string, d: string, h: string) => router.push(`/admin/comerciales/${id}/ficha?desde=${d}&hasta=${h}`)

  const maxTiempo = Math.max(f.actual.minutosAgencias, ...f.tiempoActividades.map(t => t.minutos), 1)
  const filasTiempo = [
    { nombre: 'Visitas a agencias', minutos: f.actual.minutosAgencias, principal: true },
    ...f.tiempoActividades.map(t => ({ ...t, principal: false })),
  ].filter(t => t.minutos > 0)

  return (
    <div className="max-w-7xl mx-auto space-y-6 pb-20 print:pb-0">
      {/* Encabezado */}
      <header className="flex flex-col 2xl:flex-row 2xl:items-end justify-between gap-4">
        <div className="flex items-center gap-4 min-w-0">
          <Link href="/admin/comerciales" aria-label="Volver" className="grid place-items-center size-10 rounded-full border border-border bg-card hover:bg-muted shrink-0 print:hidden">
            <ArrowLeft className="size-[18px]" />
          </Link>
          <AvatarIniciales nombre={comercial.nombre} className="size-12 text-lg shrink-0" />
          <div className="min-w-0">
            <p className="text-[11px] font-medium uppercase tracking-[0.14em] text-muted-foreground">Ficha 360 del comercial</p>
            <h1 className="font-heading text-2xl md:text-3xl font-semibold tracking-tight truncate">{comercial.nombre}</h1>
            <p className="text-sm text-muted-foreground">
              {comercial.ciudad || 'Sin zona'} · {fmtFecha(periodo.desde, { day: 'numeric', month: 'long' })} – {fmtFecha(periodo.hasta, { day: 'numeric', month: 'long', year: 'numeric' })}
              {meta > 0 && <> · meta {meta} visitas/día</>}
            </p>
          </div>
        </div>

        {/* Filtros: una sola fila sobre todo el contenido */}
        <div className="flex flex-wrap items-center gap-2 print:hidden">
          <Select value={comercial.id} onValueChange={(v) => v && ir(v, periodo.desde, periodo.hasta)}>
            <SelectTrigger className="h-10 w-[200px] rounded-xl bg-card">
              <SelectValue>{comercial.nombre}</SelectValue>
            </SelectTrigger>
            <SelectContent>
              {datos.comerciales.map(c => <SelectItem key={c.id} value={c.id}>{c.nombre}</SelectItem>)}
            </SelectContent>
          </Select>
          <div className="flex p-1 rounded-xl bg-muted">
            {opciones.map(o => (
              <button key={o.id} onClick={() => ir(comercial.id, o.desde, o.hasta)}
                aria-pressed={actual === o.id}
                className={cn('px-3 h-8 rounded-lg text-[13px] font-medium transition-colors', actual === o.id ? 'bg-card shadow-sm ring-1 ring-border' : 'text-muted-foreground hover:text-foreground')}>
                {o.label}
              </button>
            ))}
          </div>
          <form className="flex items-center gap-1.5" onSubmit={(e) => { e.preventDefault(); ir(comercial.id, desde, hasta) }}>
            <input type="date" value={desde} onChange={e => setDesde(e.target.value)} aria-label="Desde" className="h-10 px-2 rounded-xl border border-input bg-card text-sm !w-auto !inline-block" />
            <input type="date" value={hasta} onChange={e => setHasta(e.target.value)} aria-label="Hasta" className="h-10 px-2 rounded-xl border border-input bg-card text-sm !w-auto !inline-block" />
            <button type="submit" className="h-10 px-3 rounded-xl border border-border bg-card text-sm font-medium hover:bg-muted">Ver</button>
          </form>
          <button onClick={() => window.print()} className="h-10 px-3 rounded-xl border border-border bg-card text-sm font-medium hover:bg-muted inline-flex items-center gap-1.5">
            <Printer className="size-4" /> Imprimir
          </button>
        </div>
      </header>

      {/* Indicadores */}
      <section aria-label="Indicadores del periodo" className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3">
        <Kpi icono={Building2} label="Visitas a agencias" valor={String(f.actual.visitas)} pie={<Variacion valor={f.variaciones.visitas} />} />
        <Kpi icono={MapPinned} label="Agencias distintas" valor={String(f.actual.agencias)} pie={<Variacion valor={f.variaciones.agencias} />} />
        <Kpi icono={Clock} label="Horas en agencias" valor={fmtHoras(f.actual.minutosAgencias)} pie={<Variacion valor={f.variaciones.horas} />} />
        <Kpi icono={Timer} label="Promedio por visita" valor={f.actual.promedioVisita ? fmtHoras(f.actual.promedioVisita) : '—'} pie={<Variacion valor={f.variaciones.promedio} />} />
        <Kpi icono={Target} label="Días con meta" valor={meta > 0 ? `${f.dias.conMeta}/${f.dias.laborables}` : '—'}
          pie={<span className="text-xs text-muted-foreground">{meta > 0 ? `${f.dias.trabajados} días con registros` : 'Sin meta asignada'}</span>} />
        <Kpi icono={Wallet} label="Gastos" valor={usd.format(f.gastos.total)}
          pie={<span className="text-xs text-muted-foreground">{f.gastos.souvenirs} souvenirs entregados</span>} />
      </section>

      {/* Hallazgos */}
      <section aria-labelledby="t-hallazgos">
        <h2 id="t-hallazgos" className="font-heading text-lg font-semibold mb-3">Lo más importante del periodo</h2>
        {f.hallazgos.length ? (
          <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-3">
            {f.hallazgos.map(h => <TarjetaHallazgo key={h.id} h={h} />)}
          </div>
        ) : (
          <p className="text-sm text-muted-foreground bg-card border border-dashed border-border rounded-xl p-6 text-center">Sin registros suficientes en este periodo para generar hallazgos.</p>
        )}
      </section>

      {/* Puntos para la reunión */}
      {(f.fortalezas.length > 0 || f.mejorar.length > 0) && (
        <section className="grid md:grid-cols-2 gap-3">
          <div className="bg-card border border-border rounded-2xl sombra-suave p-5">
            <h2 className="flex items-center gap-2 font-heading text-[15px] font-semibold text-success"><ThumbsUp className="size-4" /> Para reconocer</h2>
            <ul className="mt-3 space-y-2 text-sm">
              {f.fortalezas.length ? f.fortalezas.map(t => <li key={t} className="flex gap-2"><span className="text-success">•</span>{t}</li>) : <li className="text-muted-foreground">Nada destacado en este periodo.</li>}
            </ul>
          </div>
          <div className="bg-card border border-border rounded-2xl sombra-suave p-5">
            <h2 className="flex items-center gap-2 font-heading text-[15px] font-semibold text-warning"><Wrench className="size-4" /> Para conversar y mejorar</h2>
            <ul className="mt-3 space-y-2 text-sm">
              {f.mejorar.length ? f.mejorar.map(t => <li key={t} className="flex gap-2"><span className="text-warning">•</span>{t}</li>) : <li className="text-muted-foreground">Sin temas pendientes.</li>}
            </ul>
          </div>
        </section>
      )}

      <div className="grid xl:grid-cols-5 gap-4">
        {/* Visitas por día */}
        <Seccion titulo="Visitas por día laborable" icono={Activity} className="xl:col-span-3"
          accion={<button onClick={() => setVerTabla(v => !v)} className="text-xs font-medium text-primary hover:underline print:hidden">{verTabla ? 'Ver gráfico' : 'Ver tabla'}</button>}>
          {f.serie.length === 0 ? (
            <p className="text-sm text-muted-foreground">El periodo todavía no tiene días laborables transcurridos.</p>
          ) : verTabla ? (
            <div className="max-h-72 overflow-auto">
              <table className="w-full text-sm">
                <thead><tr className="text-left text-xs text-muted-foreground"><th className="py-1.5 font-medium">Día</th><th className="py-1.5 font-medium text-right">Visitas</th><th className="py-1.5 font-medium text-right">Actividades</th></tr></thead>
                <tbody className="divide-y divide-border">
                  {f.serie.map(d => <tr key={d.dia}><td className="py-1.5">{fmtFecha(d.dia, { weekday: 'short', day: 'numeric', month: 'short' })}</td><td className="py-1.5 text-right tabular">{d.visitas}</td><td className="py-1.5 text-right tabular">{d.actividades}</td></tr>)}
                </tbody>
              </table>
            </div>
          ) : (
            <>
              <div className="flex items-center gap-4 text-xs text-muted-foreground mb-2" aria-hidden>
                <span className="flex items-center gap-1.5"><span className="size-2.5 rounded-sm bg-[var(--chart-1)]" /> Visitas a agencias</span>
                <span className="flex items-center gap-1.5"><span className="size-2.5 rounded-sm bg-[var(--chart-2)]" /> Actividades internas</span>
                {meta > 0 && <span className="flex items-center gap-1.5"><span className="w-3 border-t border-dashed border-foreground/50" /> Meta ({meta})</span>}
              </div>
              <div className="h-72" role="img" aria-label={`Visitas por día: ${f.serie.map(d => `${fmtFecha(d.dia)} ${d.visitas}`).join(', ')}`}>
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={f.serie} margin={{ top: 8, right: 4, bottom: 0, left: -20 }} barCategoryGap="22%">
                    <CartesianGrid vertical={false} stroke="var(--border)" />
                    <XAxis dataKey="dia" tickFormatter={(d: string) => fmtFecha(d, { day: 'numeric' })} tickLine={false} axisLine={false} tick={{ fontSize: 11, fill: 'var(--muted-foreground)' }} interval="preserveStartEnd" />
                    <YAxis allowDecimals={false} tickLine={false} axisLine={false} tick={{ fontSize: 11, fill: 'var(--muted-foreground)' }} />
                    <Tooltip content={<TooltipDia />} cursor={{ fill: 'var(--muted)', opacity: 0.6 }} />
                    <Bar dataKey="visitas" name="Visitas" stackId="d" fill="var(--chart-1)" stroke="var(--card)" strokeWidth={2} />
                    <Bar dataKey="actividades" name="Actividades" stackId="d" fill="var(--chart-2)" stroke="var(--card)" strokeWidth={2} radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </>
          )}
        </Seccion>

        {/* Distribución del tiempo */}
        <Seccion titulo="¿En qué se fue el tiempo?" icono={Clock} className="xl:col-span-2">
          {filasTiempo.length ? (
            <ul className="space-y-3">
              {filasTiempo.map(t => (
                <li key={t.nombre}>
                  <div className="flex justify-between text-sm">
                    <span className={cn(t.principal && 'font-semibold')}>{t.nombre}</span>
                    <span className="tabular text-muted-foreground">{fmtHoras(t.minutos)}</span>
                  </div>
                  <div className="h-2 mt-1 rounded-full bg-muted overflow-hidden">
                    <div className={cn('h-full rounded-full', t.principal ? 'bg-[var(--chart-1)]' : 'bg-[var(--chart-2)]')} style={{ width: `${Math.max(2, (t.minutos / maxTiempo) * 100)}%` }} />
                  </div>
                </li>
              ))}
            </ul>
          ) : <p className="text-sm text-muted-foreground">Sin tiempo registrado.</p>}
          <dl className="grid grid-cols-2 gap-3 mt-5 pt-4 border-t border-border text-sm">
            <div><dt className="text-muted-foreground text-xs">Sin registrar (promedio/día)</dt><dd className="font-semibold tabular">{fmtHoras(f.tiempoSinRegistrarPromedio)}</dd></div>
            <div><dt className="text-muted-foreground text-xs">Recorrido total</dt><dd className="font-semibold tabular">{f.rutas.kmTotal} km</dd></div>
            <div><dt className="text-muted-foreground text-xs">Visitas de más de 1 h</dt><dd className="font-semibold tabular">{f.largas}</dd></div>
            <div><dt className="text-muted-foreground text-xs">Visitas de menos de 5 min</dt><dd className="font-semibold tabular">{f.cortas}</dd></div>
          </dl>
        </Seccion>
      </div>

      {/* Agencias */}
      <Seccion titulo="Agencias visitadas" icono={Building2}
        accion={f.tablaAgencias.length > 10 ? <button onClick={() => setTodas(v => !v)} className="text-xs font-medium text-primary hover:underline print:hidden">{todas ? 'Ver solo las 10 principales' : `Ver las ${f.tablaAgencias.length}`}</button> : undefined}>
        {f.tablaAgencias.length ? (
          <div className="overflow-x-auto -mx-5">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-xs text-muted-foreground border-b border-border">
                  <th className="px-5 py-2 font-medium">Agencia</th>
                  <th className="px-3 py-2 font-medium text-right">Visitas</th>
                  <th className="px-3 py-2 font-medium text-right">Tiempo</th>
                  <th className="px-3 py-2 font-medium text-right">% del tiempo</th>
                  <th className="px-3 py-2 font-medium text-right">Gastos</th>
                  <th className="px-3 py-2 font-medium text-right">Alertas GPS</th>
                  <th className="px-5 py-2 font-medium text-right">Última visita</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {(todas ? f.tablaAgencias : f.tablaAgencias.slice(0, 10)).map(a => (
                  <tr key={a.id} className="hover:bg-muted/40">
                    <td className="px-5 py-2.5">
                      <Link href={`/admin/agencias/${a.id}`} className="font-medium hover:text-primary hover:underline">{a.nombre}</Link>
                      {a.ciudad && <span className="block text-xs text-muted-foreground">{a.ciudad}</span>}
                    </td>
                    <td className="px-3 py-2.5 text-right tabular font-semibold">{a.visitas}</td>
                    <td className="px-3 py-2.5 text-right tabular">{fmtHoras(a.minutos)}</td>
                    <td className="px-3 py-2.5 text-right tabular text-muted-foreground">{f.actual.minutosAgencias ? Math.round((a.minutos / f.actual.minutosAgencias) * 100) : 0}%</td>
                    <td className="px-3 py-2.5 text-right tabular">{a.gastos ? usd.format(a.gastos) : '—'}</td>
                    <td className="px-3 py-2.5 text-right tabular">{a.alertas ? <span className="text-destructive font-semibold">{a.alertas}</span> : '—'}</td>
                    <td className="px-5 py-2.5 text-right tabular text-muted-foreground">{fmtFechaIso(a.ultima)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : <p className="text-sm text-muted-foreground">Sin visitas a agencias en el periodo.</p>}
      </Seccion>

      <div className="grid lg:grid-cols-3 gap-4">
        <Seccion titulo="Motivos de visita" icono={Target}>
          {f.motivos.length ? (
            <ul className="space-y-2 text-sm">
              {f.motivos.map(m => <li key={m.nombre} className="flex justify-between"><span>{m.nombre}</span><span className="tabular font-semibold">{m.visitas}</span></li>)}
            </ul>
          ) : <p className="text-sm text-muted-foreground">Sin datos.</p>}
        </Seccion>

        <Seccion titulo={`Sin visitar hace 30+ días (${f.sinVisitar.length})`} icono={Route}>
          {f.sinVisitar.length ? (
            <ul className="space-y-2 text-sm max-h-64 overflow-auto">
              {f.sinVisitar.map(a => (
                <li key={a.id} className="flex justify-between gap-2">
                  <Link href={`/admin/agencias/${a.id}`} className="truncate hover:text-primary hover:underline">{a.nombre}</Link>
                  <span className="text-xs text-muted-foreground shrink-0 tabular">{a.ultima ? fmtFechaIso(a.ultima) : 'nunca'}</span>
                </li>
              ))}
            </ul>
          ) : <p className="text-sm text-muted-foreground">{comercial.ciudad ? 'Visitó todas las agencias de su zona en los últimos 30 días.' : 'El comercial no tiene zona asignada.'}</p>}
        </Seccion>

        <Seccion titulo="Seguimientos comprometidos" icono={CalendarClock}>
          {f.seguimientos.length ? (
            <ul className="space-y-2 text-sm max-h-64 overflow-auto">
              {f.seguimientos.map((s, i) => (
                <li key={`${s.agencia}-${s.fecha}-${i}`} className="flex justify-between gap-2">
                  <span className="truncate"><b className="font-medium">{s.agencia}</b> · {s.paso.replace(/_/g, ' ')}</span>
                  <span className={cn('text-xs shrink-0 tabular', s.vencido ? 'text-destructive font-semibold' : 'text-muted-foreground')}>
                    {s.vencido && 'Vencido · '}{fmtFecha(s.fecha)}
                  </span>
                </li>
              ))}
            </ul>
          ) : <p className="text-sm text-muted-foreground">Sin próximos pasos con fecha en el periodo.</p>}
        </Seccion>
      </div>

      <p className="text-xs text-muted-foreground print:hidden">
        Comparación contra {fmtFecha(periodo.anteriorDesde, { day: 'numeric', month: 'short' })} – {fmtFecha(periodo.anteriorHasta, { day: 'numeric', month: 'short', year: 'numeric' })}.
        Las visitas cerradas por el sistema no se cuentan. <Link href={`/admin/comerciales/${comercial.id}/metricas`} className="text-primary hover:underline">Ver detalle diario y mapa →</Link>
      </p>
    </div>
  )
}
