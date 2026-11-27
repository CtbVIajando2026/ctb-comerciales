import { notFound } from 'next/navigation'
import { obtenerFicha360 } from '@/app/(admin)/fichaActions'
import { Ficha360Client } from '@/components/admin/Ficha360Client'

export const dynamic = 'force-dynamic'

/** Ficha 360 del comercial: todo su desempeño del periodo en una pantalla (solo admin). */
export default async function Ficha360Page(props: {
  params: Promise<{ id: string }>
  searchParams: Promise<{ desde?: string, hasta?: string }>
}) {
  const { id } = await props.params
  const { desde, hasta } = await props.searchParams
  const datos = await obtenerFicha360(id, desde, hasta)
  if (!datos) notFound()
  return <Ficha360Client datos={datos} />
}
