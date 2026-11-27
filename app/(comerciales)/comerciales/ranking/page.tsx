import { obtenerComercialesRanking } from "@/app/(admin)/rankingActions"
import { RankingClient } from "@/components/shared/RankingClient"

export const dynamic = 'force-dynamic'

export default async function ComercialesRankingPage() {
  const datos = await obtenerComercialesRanking()

  return (
    <div className="p-4 bg-muted/10 min-h-screen">
      <RankingClient datos={datos} />
    </div>
  )
}
