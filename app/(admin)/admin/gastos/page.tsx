import { obtenerGastosEntregas } from '@/app/(admin)/gastosActions'
import { GastosEntregasClient } from '@/components/admin/GastosEntregasClient'

export const dynamic = 'force-dynamic'

export default async function GastosPage({ searchParams }: { searchParams: Promise<{ mes?: string }> }) {
  const { mes } = await searchParams
  const mesActual = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Guayaquil', year: 'numeric', month: '2-digit' }).format(new Date())
  const mesSeleccionado = mes && /^\d{4}-\d{2}$/.test(mes) ? mes : mesActual

  const { registros } = await obtenerGastosEntregas(mesSeleccionado, 6)

  return (
    <div className="pb-20 md:pb-0">
      <GastosEntregasClient registros={registros} mes={mesSeleccionado} />
    </div>
  )
}
