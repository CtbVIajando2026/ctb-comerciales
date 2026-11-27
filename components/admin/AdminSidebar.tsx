"use client"

import Link from "next/link"
import { usePathname, useRouter } from "next/navigation"
import { Building2, LayoutDashboard, Users, ShieldAlert, LogOut, Map as MapIcon, Activity, Trophy, Database, Wallet } from "lucide-react"
import { createClient } from "@/lib/supabase/client"
import { ThemeToggle } from "@/components/shared/ThemeToggle"

const grupos: { titulo: string, links: { href: string, icon: typeof LayoutDashboard, label: string, isDanger?: boolean }[] }[] = [
  {
    titulo: 'Operación',
    links: [
      { href: '/admin', icon: LayoutDashboard, label: 'Dashboard' },
      { href: '/admin/mapa', icon: MapIcon, label: 'Radar GPS' },
      { href: '/admin/visitas', icon: Activity, label: 'Registro de visitas' },
      { href: '/admin/alertas', icon: ShieldAlert, label: 'Alertas GPS', isDanger: true },
    ],
  },
  {
    titulo: 'Equipo',
    links: [
      { href: '/admin/comerciales', icon: Users, label: 'Comerciales' },
      { href: '/admin/ranking', icon: Trophy, label: 'Ranking' },
    ],
  },
  {
    titulo: 'Gestión',
    links: [
      { href: '/admin/agencias', icon: Building2, label: 'Agencias' },
      { href: '/admin/gastos', icon: Wallet, label: 'Gastos y entregas' },
      { href: '/admin/reportes', icon: Database, label: 'Reportes' },
    ],
  },
]

import { useState, useEffect } from 'react'

export function AdminSidebar({ userName }: { userName: string }) {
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
    <aside className="hidden md:flex flex-col w-64 bg-card border-r border-border">
      {/* Marca */}
      <div className="flex items-center gap-3 px-5 h-16 border-b border-border">
        <img src="/logo.png" alt="CTB" className="h-9 w-9 object-contain" />
        <div className="leading-tight">
          <p className="font-heading text-[15px] font-semibold">CTB Comerciales</p>
          <p className="text-[11px] text-muted-foreground">Panel de administración</p>
        </div>
      </div>

      <nav className="flex-1 px-3 py-4 space-y-5 overflow-y-auto" aria-label="Menú del administrador">
        {grupos.map(grupo => (
          <div key={grupo.titulo}>
            <p className="px-3 mb-1.5 text-[11px] font-medium uppercase tracking-[0.14em] text-muted-foreground/80">{grupo.titulo}</p>
            <div className="space-y-0.5">
              {grupo.links.map((link) => {
                const activo = mounted && !!pathname && (link.href === '/admin'
                  ? pathname === '/admin'
                  : pathname.startsWith(link.href))
                const Icon = link.icon
                return (
                  <Link
                    key={link.href}
                    href={link.href}
                    aria-current={activo ? 'page' : undefined}
                    className={`relative flex items-center gap-3 px-3 h-9 text-sm rounded-lg transition-colors ${
                      activo
                        ? link.isDanger
                          ? 'bg-destructive/10 text-destructive font-semibold'
                          : 'bg-accent text-primary font-semibold'
                        : link.isDanger
                          ? 'text-muted-foreground hover:bg-muted hover:text-destructive'
                          : 'text-muted-foreground hover:bg-muted hover:text-foreground'
                    }`}
                  >
                    {activo && (
                      <span aria-hidden className={`absolute left-0 top-1.5 bottom-1.5 w-0.5 rounded-full ${link.isDanger ? 'bg-destructive' : 'bg-primary'}`} />
                    )}
                    <Icon className="size-[18px] shrink-0" strokeWidth={activo ? 2.25 : 1.75} />
                    {link.label}
                  </Link>
                )
              })}
            </div>
          </div>
        ))}
      </nav>

      {/* Usuario */}
      <div className="p-3 border-t border-border">
        <div className="flex items-center gap-3 px-2 py-2">
          <span className="grid place-items-center size-9 rounded-full bg-accent text-primary font-semibold text-sm shrink-0">
            {(userName || 'A').trim().charAt(0).toUpperCase()}
          </span>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-semibold truncate">{userName}</p>
            <p className="text-[11px] text-muted-foreground">Administrador</p>
          </div>
          <ThemeToggle />
        </div>
        <button
          onClick={handleLogout}
          className="mt-1 w-full flex items-center gap-3 px-3 h-9 text-sm text-muted-foreground hover:text-destructive rounded-lg hover:bg-muted transition-colors"
        >
          <LogOut className="size-[18px]" strokeWidth={1.75} />
          Cerrar sesión
        </button>
      </div>
    </aside>
  )
}
