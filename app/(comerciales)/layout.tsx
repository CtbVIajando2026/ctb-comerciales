import { BottomNav } from "@/components/comerciales/BottomNav"
import { OfflineIndicator } from "@/components/comerciales/OfflineIndicator"
import { OfflineSyncManager } from "@/components/comerciales/OfflineSyncManager"
import { LiveLocationTracker } from "@/components/comerciales/LiveLocationTracker"
import { createClient } from "@/lib/supabase/server"
import { redirect } from "next/navigation"

import { Home, Plus, Building2, BarChart2, Trophy, User } from "lucide-react"
import Link from "next/link"
import { ThemeToggle } from "@/components/shared/ThemeToggle"
import { SalirButton } from "@/components/comerciales/SalirButton"
import { LogoCTB } from "@/components/shared/LogoCTB"

export default async function ComercialesLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  let perfil = null;

  if (user) {
    const { data: perfilData } = await supabase
      .from('usuarios_perfil')
      .select('rol, nombre_completo')
      .eq('id', user.id)
      .maybeSingle()
      
    perfil = perfilData;

    if (!perfil) {
      const { data: usuarioData } = await supabase
        .from('usuarios')
        .select('rol, nombre')
        .eq('id', user.id)
        .maybeSingle()
        
      if (usuarioData) {
        perfil = {
          rol: usuarioData.rol,
          nombre_completo: usuarioData.nombre
        }
      }
    }

    if (perfil?.rol === 'admin') {
      redirect('/admin')
    }
  }

  return (
    <div className="flex h-[100dvh] bg-background relative">
      <OfflineIndicator />
      <OfflineSyncManager />
      <LiveLocationTracker />
      
      {/* Sidebar - Oculto en móvil, visible en md+ */}
      <aside className="hidden md:flex flex-col w-64 bg-card border-r border-border">
        <div className="flex items-center gap-3 px-5 h-16 border-b border-border">
          <LogoCTB alt="CTB" className="h-9 w-9 object-contain" tamano={40} />
          <div className="leading-tight min-w-0">
            <p className="font-heading text-[15px] font-semibold truncate">{perfil?.nombre_completo || 'Comercial'}</p>
            <p className="text-[11px] text-muted-foreground">Comercial CTB</p>
          </div>
        </div>
        
        <nav className="flex-1 px-3 py-4 space-y-0.5 overflow-y-auto" aria-label="Menú del comercial">
          <Link href="/comerciales/dashboard" className="flex items-center gap-3 px-3 h-9 text-sm rounded-lg hover:bg-muted text-muted-foreground hover:text-foreground transition-colors">
            <Home className="size-[18px]" />
            Inicio
          </Link>
          <Link href="/comerciales/visitas/nueva" className="flex items-center gap-3 px-3 h-9 text-sm rounded-lg hover:bg-muted text-muted-foreground hover:text-foreground transition-colors">
            <Plus className="size-[18px]" />
            Nueva Visita
          </Link>
          <Link href="/comerciales/agencias" className="flex items-center gap-3 px-3 h-9 text-sm rounded-lg hover:bg-muted text-muted-foreground hover:text-foreground transition-colors">
            <Building2 className="size-[18px]" />
            Directorio Agencias
          </Link>
          <Link href="/comerciales/equipo" className="flex items-center gap-3 px-3 h-9 text-sm rounded-lg hover:bg-muted text-muted-foreground hover:text-foreground transition-colors">
            <User className="size-[18px]" />
            Directorio Equipo
          </Link>
          <Link href="/comerciales/mi-dia" className="flex items-center gap-3 px-3 h-9 text-sm rounded-lg hover:bg-muted text-muted-foreground hover:text-foreground transition-colors">
            <BarChart2 className="size-[18px]" />
            Mi Rendimiento
          </Link>
          <Link href="/comerciales/ranking" className="flex items-center gap-3 px-3 h-9 text-sm rounded-lg hover:bg-muted text-muted-foreground hover:text-foreground transition-colors">
            <Trophy className="size-[18px] text-ctb-orange" />
            Ranking
          </Link>
        </nav>
        
        <div className="p-3 border-t border-border flex items-center gap-2">
          <div className="flex-1"><SalirButton /></div>
          <ThemeToggle />
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 flex flex-col h-[100dvh] overflow-hidden pb-[env(safe-area-inset-bottom)] md:pb-0">
        <div className="flex-1 overflow-y-auto p-4 md:p-8 pb-20 md:pb-8">
          {children}
        </div>
      </main>

      {/* Bottom Nav - Solo en móvil, dentro del contexto del layout */}
      <BottomNav />
    </div>
  )
}
