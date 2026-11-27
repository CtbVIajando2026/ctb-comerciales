"use client"

import Link from "next/link"
import { usePathname, useRouter } from "next/navigation"
import { LayoutDashboard, Users, LogOut, Map as MapIcon, Activity, Trophy, Database } from "lucide-react"
import { createClient } from '@/lib/supabase/client'
import { useState, useEffect } from 'react'
import { cn } from "@/lib/utils"

const tabs = [
  { href: '/admin', icon: LayoutDashboard, label: 'Inicio', exact: true },
  { href: '/admin/mapa', icon: MapIcon, label: 'Mapa' },
  { href: '/admin/visitas', icon: Activity, label: 'Visitas' },
  { href: '/admin/comerciales', icon: Users, label: 'Equipo' },
  { href: '/admin/ranking', icon: Trophy, label: 'Ranking' },
  // Reportes da acceso también a Gastos y entregas
  { href: '/admin/reportes', icon: Database, label: 'Reportes', extra: ['/admin/gastos'] },
]

/** Navegación inferior del admin en el celular (mismo estilo que la del comercial). */
export function AdminBottomNav() {
  const pathname = usePathname()
  const router = useRouter()
  const supabase = createClient()
  const [mounted, setMounted] = useState(false)

  useEffect(() => {
    setMounted(true)
  }, [])

  const handleLogout = async () => {
    await supabase.auth.signOut()
    router.push('/login')
  }

  return (
    <nav
      aria-label="Navegación del administrador"
      className="md:hidden fixed bottom-0 inset-x-0 z-50 border-t border-border bg-card/95 backdrop-blur-xl"
      style={{ paddingBottom: 'max(0.375rem, env(safe-area-inset-bottom))' }}
    >
      <div className="flex items-stretch px-1 pt-1.5">
        {tabs.map((tab) => {
          const activo = mounted && !!pathname && (tab.exact
            ? pathname === tab.href
            : pathname.startsWith(tab.href) || (tab.extra || []).some(e => pathname.startsWith(e)))
          const Icon = tab.icon
          return (
            <Link
              key={tab.href}
              href={tab.href}
              aria-current={activo ? 'page' : undefined}
              className={cn(
                'relative flex-1 min-w-0 flex flex-col items-center gap-1 py-1.5 touch-manipulation select-none transition-colors',
                activo ? 'text-primary' : 'text-muted-foreground hover:text-foreground'
              )}
              style={{ WebkitTapHighlightColor: 'transparent' }}
            >
              {activo && <span aria-hidden className="absolute -top-1.5 h-0.5 w-6 rounded-full bg-primary" />}
              <Icon className="size-[22px]" strokeWidth={activo ? 2.25 : 1.75} />
              <span className={cn('text-[10px] truncate max-w-full', activo ? 'font-semibold' : 'font-medium')}>{tab.label}</span>
            </Link>
          )
        })}
        <button
          onClick={handleLogout}
          className="flex-1 min-w-0 flex flex-col items-center gap-1 py-1.5 text-muted-foreground hover:text-destructive transition-colors touch-manipulation select-none"
          style={{ WebkitTapHighlightColor: 'transparent' }}
        >
          <LogOut className="size-[22px]" strokeWidth={1.75} />
          <span className="text-[10px] font-medium">Salir</span>
        </button>
      </div>
    </nav>
  )
}
