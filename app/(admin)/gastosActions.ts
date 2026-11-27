'use server'

import { createAdminClient } from '@/lib/supabase/server'
import { requireAdmin } from '@/lib/auth'

export interface RegistroEntrega {
  id: string
  tipo: string               // 'souvenir' | 'comida' | 'otro'
  descripcion: string
  cantidad: number
  costo: number               // 0 en souvenirs
  fecha: string               // ISO (created_at)
  mes: string                 // 'YYYY-MM' en hora de Ecuador
  comercialId: string | null
  comercial: string
  ciudad: string
  agenciaId: string | null
  agencia: string
  visitaId: string | null
}

const fmtMes = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Guayaquil', year: 'numeric', month: '2-digit' })

/** 'YYYY-MM' desplazado n meses (n puede ser negativo). */
function sumarMeses(mes: string, n: number): string {
  const [y, m] = mes.split('-').map(Number)
  const d = new Date(Date.UTC(y, m - 1 + n, 1))
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`
}

/**
 * Gastos (comida/otro, con costo) y entregas de souvenirs (cantidades) de los
 * últimos `meses` meses hasta `mes` inclusive, en hora de Ecuador.
 * Solo admin: usa el service role para ver los registros de todo el equipo.
 */
export async function obtenerGastosEntregas(mes: string, meses = 6): Promise<{ registros: RegistroEntrega[], desde: string, hasta: string }> {
  await requireAdmin()

  if (!/^\d{4}-\d{2}$/.test(mes)) mes = fmtMes.format(new Date())
  const desdeMes = sumarMeses(mes, -(meses - 1))
  const desde = new Date(`${desdeMes}-01T00:00:00-05:00`).toISOString()
  const hasta = new Date(`${sumarMeses(mes, 1)}-01T00:00:00-05:00`).toISOString()

  const supabase = await createAdminClient()

  // Leer por páginas: Supabase devuelve como máximo 1000 filas por consulta y,
  // sin paginar, los totales quedarían incompletos sin avisar.
  const TAM_PAGINA = 1000
  const data: any[] = []
  for (let desdeFila = 0; ; desdeFila += TAM_PAGINA) {
    const { data: pagina, error } = await supabase
      .from('registro_regalos')
      .select(`
        id, tipo, descripcion, cantidad, costo, created_at, comercial_id, agencia_id, visita_id,
        usuarios(nombre, zona),
        agencias(nombre, ciudad)
      `)
      .gte('created_at', desde)
      .lt('created_at', hasta)
      .order('created_at', { ascending: false })
      .order('id', { ascending: true }) // orden estable entre páginas
      .range(desdeFila, desdeFila + TAM_PAGINA - 1)

    if (error) {
      console.error('Error obteniendo gastos y entregas:', error)
      throw new Error('No se pudieron cargar los gastos y entregas.')
    }
    data.push(...(pagina || []))
    if (!pagina || pagina.length < TAM_PAGINA) break
  }

  const registros: RegistroEntrega[] = data.map((r: any) => {
    const usuario = Array.isArray(r.usuarios) ? r.usuarios[0] : r.usuarios
    const agencia = Array.isArray(r.agencias) ? r.agencias[0] : r.agencias
    return {
      id: r.id,
      tipo: r.tipo,
      descripcion: (r.descripcion || '').trim(),
      cantidad: Number(r.cantidad) || 1,
      costo: r.tipo === 'souvenir' ? 0 : (Number(r.costo) || 0),
      fecha: r.created_at,
      mes: fmtMes.format(new Date(r.created_at)),
      comercialId: r.comercial_id,
      comercial: usuario?.nombre || 'Sin asignar',
      ciudad: agencia?.ciudad || usuario?.zona || '—',
      agenciaId: r.agencia_id,
      agencia: agencia?.nombre || 'Sin agencia',
      visitaId: r.visita_id,
    }
  })

  return { registros, desde: desdeMes, hasta: mes }
}
