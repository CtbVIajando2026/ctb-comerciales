'use client'

import { useState, useEffect } from 'react'
import { MapPin, Loader2, Bell, Plane } from 'lucide-react'
import { cn } from '@/lib/utils'
import Link from 'next/link'
import { ThemeToggle } from '@/components/shared/ThemeToggle'
import { LogoCTB } from "@/components/shared/LogoCTB"

const fmtHora = new Intl.DateTimeFormat('es-EC', { timeZone: 'America/Guayaquil', hour: '2-digit', minute: '2-digit', hour12: false })
const fmtFecha = new Intl.DateTimeFormat('es-EC', { timeZone: 'America/Guayaquil', weekday: 'long', day: 'numeric', month: 'long' })

/** Encabezado del comercial con estilo "pase de abordar": hora, fecha, ubicación y saludo. */
export function LiveLocationHeader({ perfil, notificacionesCount = 0 }: { perfil: any, notificacionesCount?: number }) {
  const [time, setTime] = useState<Date | null>(null)
  const [location, setLocation] = useState<{ city: string; ready: boolean; error: boolean }>({ city: 'Buscando GPS…', ready: false, error: false })

  useEffect(() => {
    // El reloj solo se monta en el cliente para no desajustar la hidratación
    const tick = () => setTime(new Date())
    tick()
    const interval = setInterval(tick, 15_000)

    if ('geolocation' in navigator) {
      navigator.geolocation.getCurrentPosition(
        async (pos) => {
          try {
            const { latitude, longitude } = pos.coords
            // Geocodificación inversa gratuita (OpenStreetMap / Nominatim)
            const res = await fetch(`https://nominatim.openstreetmap.org/reverse?format=json&lat=${latitude}&lon=${longitude}&zoom=10`)
            const data = await res.json()
            const city = data.address.city || data.address.town || data.address.village || data.address.county || 'Ubicación precisa'
            setLocation({ city, ready: true, error: false })
          } catch {
            setLocation({ city: 'GPS activo', ready: true, error: false })
          }
        },
        () => setLocation({ city: 'GPS desactivado', ready: false, error: true }),
        { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 }
      )
    } else {
      // navigator solo existe en el navegador: se consulta después de montar
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setLocation({ city: 'GPS no disponible', ready: false, error: true })
    }

    return () => clearInterval(interval)
  }, [])

  const nombre = perfil?.nombre_completo?.split(' ')[0] || 'Comercial'
  const fecha = time ? fmtFecha.format(time) : ''

  return (
    <header className="animate-in fade-in slide-in-from-top-2 duration-500">
      {/* Barra superior: marca y acciones */}
      <div className="flex items-center justify-between mb-4 px-1">
        <div className="flex items-center gap-2">
          <LogoCTB alt="CTB" className="h-8 w-8 object-contain" tamano={40} />
          <span className="text-[11px] font-semibold tracking-[0.18em] uppercase text-muted-foreground">Comerciales</span>
        </div>
        <div className="flex items-center gap-1.5">
          <ThemeToggle />
          <Link
            href="/comerciales/notificaciones"
            aria-label={notificacionesCount > 0 ? `${notificacionesCount} notificaciones de hoy` : 'Notificaciones'}
            className="relative grid place-items-center size-10 rounded-full border border-border bg-card hover:bg-muted transition-colors"
          >
            <Bell className="size-[18px] text-foreground/80" />
            {notificacionesCount > 0 && (
              <span className="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-ctb-orange text-white text-[10px] font-bold grid place-items-center ring-2 ring-background tabular">
                {notificacionesCount}
              </span>
            )}
          </Link>
        </div>
      </div>

      {/* Pase de abordar */}
      <div className="bg-card rounded-2xl border border-border sombra-suave overflow-hidden">
        <div className="p-5 pb-4">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="text-[11px] font-medium uppercase tracking-[0.14em] text-muted-foreground">Hora local</p>
              <p className="font-heading text-[44px] leading-none font-semibold tracking-tight tabular mt-1.5">
                {time ? fmtHora.format(time) : '--:--'}
              </p>
              <p className="text-sm text-muted-foreground mt-2 first-letter:uppercase min-h-5">{fecha}</p>
            </div>

            <div
              className={cn(
                'inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs font-medium max-w-[46%]',
                location.error
                  ? 'border-destructive/25 bg-destructive/5 text-destructive'
                  : location.ready
                    ? 'border-success/25 bg-success/5 text-success'
                    : 'border-border bg-muted text-muted-foreground'
              )}
            >
              {location.ready || location.error
                ? <MapPin className="size-3.5 shrink-0" />
                : <Loader2 className="size-3.5 shrink-0 animate-spin" />}
              <span className="truncate">{location.city}</span>
            </div>
          </div>
        </div>

        {/* Perforación con la ruta punteada del logo */}
        <div className="perforacion px-5">
          <div className="flex items-center gap-2 text-border">
            <span className="ruta-punteada h-1 flex-1" />
            <Plane className="size-3.5 text-ctb-orange rotate-45" />
            <span className="ruta-punteada h-1 flex-1" />
          </div>
        </div>

        <div className="p-5 pt-4 flex items-end justify-between gap-4">
          <div className="min-w-0">
            <p className="text-[11px] font-medium uppercase tracking-[0.14em] text-muted-foreground">Comercial</p>
            <p className="font-heading text-xl font-semibold truncate mt-0.5">Hola, {nombre}</p>
          </div>
          {perfil?.ciudad_zona && (
            <div className="text-right shrink-0">
              <p className="text-[11px] font-medium uppercase tracking-[0.14em] text-muted-foreground">Zona</p>
              <p className="font-heading text-xl font-semibold text-primary mt-0.5">{perfil.ciudad_zona}</p>
            </div>
          )}
        </div>
      </div>
    </header>
  )
}
