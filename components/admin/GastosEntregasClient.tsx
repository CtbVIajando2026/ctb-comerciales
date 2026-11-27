'use client'

import { useMemo, useState } from 'react'
import { useRouter } from 'next/navigation'
import { Wallet, Gift, Building2, Receipt, Download } from 'lucide-react'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import type { RegistroEntrega } from '@/app/(admin)/gastosActions'

const usd = new Intl.NumberFormat('es-EC', { style: 'currency', currency: 'USD' })
const fechaCorta = new Intl.DateTimeFormat('es-EC', { timeZone: 'America/Guayaquil', day: '2-digit', month: 'short' })
const nombreMes = (mes: string) => {
  const [y, m] = mes.split('-').map(Number)
  const txt = new Intl.DateTimeFormat('es-EC', { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(Date.UTC(y, m - 1, 15)))
  return txt.charAt(0).toUpperCase() + txt.slice(1)
}

/** Agrupa nombres escritos a mano: sin mayúsculas, tildes ni espacios de más. */
const claveSouvenir = (s: string) =>
  s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/\s+/g, ' ').trim()

function descargarCSV(nombre: string, filas: (string | number)[][]) {
  // Separador ';' y BOM para que Excel en español lo abra con columnas y tildes correctas
  const csv = '﻿' + filas
    .map(f => f.map(c => `"${String(c).replace(/"/g, '""')}"`).join(';'))
    .join('\r\n')
  const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }))
  const a = document.createElement('a')
  a.href = url
  a.download = nombre
  a.click()
  URL.revokeObjectURL(url)
}

export function GastosEntregasClient({ registros, mes }: { registros: RegistroEntrega[], mes: string }) {
  const router = useRouter()
  const [comercial, setComercial] = useState('todos')
  const [ciudad, setCiudad] = useState('todas')
  const [vista, setVista] = useState<'gastos' | 'souvenirs'>('gastos')

  const comerciales = useMemo(() => Array.from(new Set(registros.map(r => r.comercial))).sort(), [registros])
  const ciudades = useMemo(() => Array.from(new Set(registros.map(r => r.ciudad))).sort(), [registros])

  // Filtros de comercial/ciudad aplican a todo; el mes solo al detalle
  const filtrados = useMemo(() => registros.filter(r =>
    (comercial === 'todos' || r.comercial === comercial) &&
    (ciudad === 'todas' || r.ciudad === ciudad)
  ), [registros, comercial, ciudad])

  const delMes = useMemo(() => filtrados.filter(r => r.mes === mes), [filtrados, mes])
  const gastosMes = useMemo(() => delMes.filter(r => r.tipo !== 'souvenir'), [delMes])
  const souvenirsMes = useMemo(() => delMes.filter(r => r.tipo === 'souvenir'), [delMes])

  const totalGastos = gastosMes.reduce((a, r) => a + r.costo, 0)
  const unidadesSouvenirs = souvenirsMes.reduce((a, r) => a + r.cantidad, 0)
  const agenciasAtendidas = new Set(delMes.map(r => r.agenciaId).filter(Boolean)).size

  // Tendencia: gastos por mes (6 meses), con los mismos filtros
  const tendencia = useMemo(() => {
    const m = new Map<string, { total: number, n: number, unidades: number }>()
    for (const r of filtrados) {
      const t = m.get(r.mes) || { total: 0, n: 0, unidades: 0 }
      if (r.tipo === 'souvenir') t.unidades += r.cantidad
      else { t.total += r.costo; t.n++ }
      m.set(r.mes, t)
    }
    return Array.from(m.entries()).sort((a, b) => b[0].localeCompare(a[0]))
  }, [filtrados])

  const porComercial = useMemo(() => {
    const m = new Map<string, { total: number, n: number, unidades: number }>()
    for (const r of delMes) {
      const t = m.get(r.comercial) || { total: 0, n: 0, unidades: 0 }
      if (r.tipo === 'souvenir') t.unidades += r.cantidad
      else { t.total += r.costo; t.n++ }
      m.set(r.comercial, t)
    }
    return Array.from(m.entries()).sort((a, b) => b[1].total - a[1].total)
  }, [delMes])

  const porAgencia = useMemo(() => {
    const m = new Map<string, { total: number, n: number }>()
    for (const r of gastosMes) {
      const t = m.get(r.agencia) || { total: 0, n: 0 }
      t.total += r.costo; t.n++
      m.set(r.agencia, t)
    }
    return Array.from(m.entries()).sort((a, b) => b[1].total - a[1].total)
  }, [gastosMes])

  // Souvenirs por artículo, con desglose por comercial (para cuadrar con inventario)
  const porSouvenir = useMemo(() => {
    const m = new Map<string, { nombre: string, total: number, porComercial: Map<string, number> }>()
    for (const r of souvenirsMes) {
      const k = claveSouvenir(r.descripcion) || '(sin nombre)'
      const t = m.get(k) || { nombre: r.descripcion || '(sin nombre)', total: 0, porComercial: new Map() }
      t.total += r.cantidad
      t.porComercial.set(r.comercial, (t.porComercial.get(r.comercial) || 0) + r.cantidad)
      m.set(k, t)
    }
    return Array.from(m.values()).sort((a, b) => b.total - a.total)
  }, [souvenirsMes])

  const exportarGastos = () => descargarCSV(`gastos_${mes}.csv`, [
    ['Fecha', 'Comercial', 'Ciudad', 'Agencia', 'Tipo', 'Descripción', 'Costo'],
    ...gastosMes.map(r => [fechaCorta.format(new Date(r.fecha)), r.comercial, r.ciudad, r.agencia, r.tipo, r.descripcion, r.costo.toFixed(2)]),
    [], ['', '', '', '', '', 'TOTAL', totalGastos.toFixed(2)],
  ])

  const exportarSouvenirs = () => descargarCSV(`souvenirs_${mes}.csv`, [
    ['Souvenir', 'Total unidades', 'Comercial', 'Unidades'],
    ...porSouvenir.flatMap(s => Array.from(s.porComercial.entries()).map(([c, n], i) => [i === 0 ? s.nombre : '', i === 0 ? s.total : '', c, n])),
    [], ['TOTAL', unidadesSouvenirs, '', ''],
  ])

  return (
    <div className="space-y-6">
      {/* Encabezado y filtros */}
      <div className="bg-card rounded-3xl p-6 md:p-8 shadow-sm border border-border/50 space-y-5">
        <div>
          <h1 className="text-2xl md:text-3xl font-heading font-semibold tracking-tight">Gastos y Entregas</h1>
          <p className="text-sm text-muted-foreground mt-2 max-w-3xl">
            Registro de lo que los comerciales gastan en visitas (comida, tortas, regalos comprados) y de los souvenirs
            entregados. Es solo para control: contabilidad valida los gastos en la oficina.
          </p>
        </div>
        <div className="flex flex-wrap gap-3">
          <input
            type="month"
            value={mes}
            onChange={(e) => e.target.value && router.push(`/admin/gastos?mes=${e.target.value}`)}
            className="h-10 px-3 rounded-xl text-sm font-bold bg-muted/40 border border-border/50"
            aria-label="Mes"
          />
          <Select value={comercial} onValueChange={(v) => setComercial(v || 'todos')}>
            <SelectTrigger className="h-10 w-[200px] rounded-xl">
              <SelectValue>{comercial === 'todos' ? 'Todos los comerciales' : comercial}</SelectValue>
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="todos">Todos los comerciales</SelectItem>
              {comerciales.map(c => <SelectItem key={c} value={c}>{c}</SelectItem>)}
            </SelectContent>
          </Select>
          <Select value={ciudad} onValueChange={(v) => setCiudad(v || 'todas')}>
            <SelectTrigger className="h-10 w-[170px] rounded-xl">
              <SelectValue>{ciudad === 'todas' ? 'Todas las ciudades' : ciudad}</SelectValue>
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="todas">Todas las ciudades</SelectItem>
              {ciudades.map(c => <SelectItem key={c} value={c}>{c}</SelectItem>)}
            </SelectContent>
          </Select>
        </div>
      </div>

      {/* Contadores del mes */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <Kpi icon={<Wallet className="w-5 h-5" />} label={`Gastado en ${nombreMes(mes)}`} value={usd.format(totalGastos)} />
        <Kpi icon={<Receipt className="w-5 h-5" />} label="Gastos registrados" value={String(gastosMes.length)} />
        <Kpi icon={<Gift className="w-5 h-5" />} label="Souvenirs entregados" value={`${unidadesSouvenirs} u.`} />
        <Kpi icon={<Building2 className="w-5 h-5" />} label="Agencias atendidas" value={String(agenciasAtendidas)} />
      </div>

      {/* Pestañas */}
      <div className="flex bg-muted p-1 rounded-xl w-full md:w-auto md:inline-flex">
        {([['gastos', 'Gastos ($)'], ['souvenirs', 'Souvenirs (inventario)']] as const).map(([k, label]) => (
          <button
            key={k}
            onClick={() => setVista(k)}
            className={`flex-1 md:flex-none px-5 py-2 rounded-lg text-xs font-bold uppercase transition-all ${vista === k ? 'bg-background text-foreground shadow-sm' : 'text-muted-foreground'}`}
          >
            {label}
          </button>
        ))}
      </div>

      {vista === 'gastos' ? (
        <div className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <Tabla
              titulo="Por comercial"
              cabeceras={['Comercial', 'Gastos', 'Total']}
              filas={porComercial.filter(([, t]) => t.n > 0).map(([c, t]) => [c, String(t.n), usd.format(t.total)])}
              vacio="Sin gastos este mes."
            />
            <Tabla
              titulo="Por agencia"
              cabeceras={['Agencia', 'Gastos', 'Total']}
              filas={porAgencia.map(([a, t]) => [a, String(t.n), usd.format(t.total)])}
              vacio="Sin gastos este mes."
            />
          </div>

          <Tabla
            titulo="Últimos 6 meses"
            cabeceras={['Mes', 'Gastos', 'Total gastado', 'Souvenirs']}
            filas={tendencia.map(([m, t]) => [nombreMes(m), String(t.n), usd.format(t.total), `${t.unidades} u.`])}
            vacio="Sin registros en los últimos 6 meses."
          />

          <Tabla
            titulo={`Detalle de gastos · ${nombreMes(mes)}`}
            accion={gastosMes.length > 0 ? <BotonCSV onClick={exportarGastos} /> : null}
            cabeceras={['Fecha', 'Comercial', 'Agencia', 'Descripción', 'Costo']}
            filas={gastosMes.map(r => [fechaCorta.format(new Date(r.fecha)), r.comercial, r.agencia, r.descripcion, usd.format(r.costo)])}
            pie={gastosMes.length > 0 ? ['', '', '', 'Total', usd.format(totalGastos)] : undefined}
            vacio="Sin gastos este mes."
          />
        </div>
      ) : (
        <div className="space-y-6">
          <Tabla
            titulo={`Souvenirs entregados · ${nombreMes(mes)}`}
            accion={porSouvenir.length > 0 ? <BotonCSV onClick={exportarSouvenirs} /> : null}
            cabeceras={['Souvenir', 'Unidades', 'Por comercial']}
            filas={porSouvenir.map(s => [
              s.nombre,
              String(s.total),
              Array.from(s.porComercial.entries()).sort((a, b) => b[1] - a[1]).map(([c, n]) => `${c}: ${n}`).join(' · '),
            ])}
            pie={porSouvenir.length > 0 ? ['Total', String(unidadesSouvenirs), ''] : undefined}
            vacio="Sin souvenirs entregados este mes."
          />
          <p className="text-xs text-muted-foreground">
            Los nombres se agrupan sin distinguir mayúsculas, tildes ni espacios. Compara estas cantidades con el inventario físico.
          </p>
        </div>
      )}
    </div>
  )
}

function Kpi({ icon, label, value }: { icon: React.ReactNode, label: string, value: string }) {
  return (
    <div className="bg-card rounded-2xl p-4 md:p-5 border border-border/50 shadow-sm">
      <div className="flex items-center text-muted-foreground text-xs font-bold uppercase tracking-wider gap-2">
        {icon}<span className="truncate">{label}</span>
      </div>
      <p className="text-2xl md:text-3xl font-heading font-semibold mt-2 tabular-nums">{value}</p>
    </div>
  )
}

function BotonCSV({ onClick }: { onClick: () => void }) {
  return (
    <button onClick={onClick} className="flex items-center text-xs font-bold text-primary hover:underline">
      <Download className="w-4 h-4 mr-1" /> Exportar CSV
    </button>
  )
}

function Tabla({ titulo, cabeceras, filas, vacio, pie, accion }: {
  titulo: string
  cabeceras: string[]
  filas: string[][]
  vacio: string
  pie?: string[]
  accion?: React.ReactNode
}) {
  return (
    <div className="bg-card rounded-2xl border border-border/50 shadow-sm overflow-hidden">
      <div className="flex items-center justify-between px-5 py-3 border-b border-border/50">
        <h3 className="text-sm font-bold">{titulo}</h3>
        {accion}
      </div>
      {filas.length === 0 ? (
        <p className="px-5 py-6 text-sm text-muted-foreground">{vacio}</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-[11px] uppercase tracking-wider text-muted-foreground bg-muted/30">
                {cabeceras.map((c, i) => (
                  <th key={c} className={`px-5 py-2 font-bold ${i > 0 && i === cabeceras.length - 1 ? 'text-right' : ''}`}>{c}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-border/50">
              {filas.map((f, i) => (
                <tr key={i}>
                  {f.map((c, j) => (
                    <td key={j} className={`px-5 py-2.5 ${j > 0 && j === f.length - 1 ? 'text-right tabular-nums font-semibold' : ''}`}>{c}</td>
                  ))}
                </tr>
              ))}
            </tbody>
            {pie && (
              <tfoot>
                <tr className="bg-muted/30 font-bold">
                  {pie.map((c, j) => (
                    <td key={j} className={`px-5 py-2.5 ${j > 0 && j === pie.length - 1 ? 'text-right tabular-nums' : ''}`}>{c}</td>
                  ))}
                </tr>
              </tfoot>
            )}
          </table>
        </div>
      )}
    </div>
  )
}
