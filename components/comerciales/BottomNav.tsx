"use client"

import Link from "next/link"
import { usePathname, useRouter } from "next/navigation"
import { Home, Plus, Building2, BarChart2, LogOut, Trophy } from "lucide-react"
import { createClient } from '@/lib/supabase/client'
import { cn } from "@/lib/utils"

const tabs = [
  { href: '/comerciales/dashboard', icon: Home, label: 'Inicio' },
  { href: '/comerciales/agencias', icon: Building2, label: 'Agencias' },
  { href: '/comerciales/visitas/nueva', icon: Plus, label: 'Visita', destacado: true },
  { href: '/comerciales/mi-dia', icon: BarChart2, label: 'Actividad' },
  { href: '/comerciales/ranking', icon: Trophy, label: 'Ranking' },
]

/** Navegación inferior del comercial: sobria, con "Nueva visita" destacada al centro. */
export function BottomNav() {
  const pathname = usePathname()
  const router = useRouter()

  const handleLogout = async () => {
    const supabase = createClient()
    await supabase.auth.signOut()
    router.push('/login')
  }

  return (
    <nav
      aria-label="Navegación principal"
      className="md:hidden fixed bottom-0 inset-x-0 z-[100] border-t border-border bg-card/95 backdrop-blur-xl"
      style={{ paddingBottom: 'max(0.375rem, env(safe-area-inset-bottom))' }}
    >
      <div className="flex items-end justify-around px-1 pt-1.5">
        {tabs.map((tab) => {
          const isActive = pathname === tab.href || pathname.startsWith(tab.href + '/')
          const Icon = tab.icon

          if (tab.destacado) {
            return (
              <Link
                key={tab.href}
                href={tab.href}
                prefetch
                aria-current={isActive ? 'page' : undefined}
                className="flex flex-col items-center gap-1 -mt-5 min-w-14 touch-manipulation select-none"
                style={{ WebkitTapHighlightColor: 'transparent' }}
              >
                <span className="grid place-items-center size-12 rounded-full bg-primary text-primary-foreground shadow-md ring-4 ring-background">
                  <Icon className="size-6" strokeWidth={2.25} />
                </span>
                <span className="text-[10px] font-medium text-foreground">{tab.label}</span>
              </Link>
            )
          }

          return (
            <Link
              key={tab.href}
              href={tab.href}
              prefetch
              aria-current={isActive ? 'page' : undefined}
              className={cn(
                'relative flex flex-col items-center gap-1 min-w-14 py-1.5 touch-manipulation select-none transition-colors',
                isActive ? 'text-primary' : 'text-muted-foreground hover:text-foreground'
              )}
              style={{ WebkitTapHighlightColor: 'transparent' }}
            >
              {isActive && <span aria-hidden className="absolute -top-1.5 h-0.5 w-6 rounded-full bg-primary" />}
              <Icon className="size-[22px]" strokeWidth={isActive ? 2.25 : 1.75} />
              <span className={cn('text-[10px]', isActive ? 'font-semibold' : 'font-medium')}>{tab.label}</span>
            </Link>
          )
        })}

        <button
          onClick={handleLogout}
          className="flex flex-col items-center gap-1 min-w-12 py-1.5 text-muted-foreground hover:text-destructive transition-colors touch-manipulation select-none"
          style={{ WebkitTapHighlightColor: 'transparent' }}
        >
          <LogOut className="size-[22px]" strokeWidth={1.75} />
          <span className="text-[10px] font-medium">Salir</span>
        </button>
      </div>
    </nav>
  )
}
