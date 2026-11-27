import Link from "next/link"
import { Wallet, ChevronRight } from "lucide-react"
import { ReportesInteligentesClient } from "@/components/admin/ReportesInteligentesClient"

export const dynamic = 'force-dynamic'

export default function AdminReportesPage() {
  return (
    <div className="pb-20 md:pb-0 space-y-6">
      {/* Acceso a Gastos y Entregas (en el celular no cabe en la barra inferior) */}
      <Link
        href="/admin/gastos"
        className="flex items-center justify-between bg-card rounded-2xl p-4 border border-border/50 shadow-sm hover:bg-muted/40 transition-colors"
      >
        <span className="flex items-center gap-3">
          <span className="bg-primary/10 text-primary p-2 rounded-xl"><Wallet className="w-5 h-5" /></span>
          <span>
            <span className="block font-bold">Gastos y Entregas</span>
            <span className="block text-xs text-muted-foreground">Gastos por comercial y agencia, y souvenirs para inventario</span>
          </span>
        </span>
        <ChevronRight className="w-5 h-5 text-muted-foreground" />
      </Link>
      <ReportesInteligentesClient />
    </div>
  )
}
