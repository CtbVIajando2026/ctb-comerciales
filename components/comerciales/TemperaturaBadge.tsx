import { cn } from "@/lib/utils"

interface TemperaturaBadgeProps {
  temperatura: 'activa' | 'tibia' | 'fria' | string | null | undefined
}

const ESTILOS: Record<string, { label: string, punto: string, texto: string }> = {
  activa: { label: 'Activa', punto: 'bg-[var(--temp-activa)]', texto: 'text-[var(--temp-activa)]' },
  tibia: { label: 'Tibia', punto: 'bg-[var(--temp-tibia)]', texto: 'text-[var(--temp-tibia)]' },
  fria: { label: 'Fría', punto: 'bg-[var(--temp-fria)]', texto: 'text-[var(--temp-fria)]' },
}

/** Estado de relación con la agencia: punto de color + texto, discreto. Sin dato no muestra nada. */
export function TemperaturaBadge({ temperatura }: TemperaturaBadgeProps) {
  const estilo = temperatura ? ESTILOS[temperatura] : undefined
  if (!estilo) return null

  return (
    <span className={cn('inline-flex items-center gap-1 text-[11px] font-medium shrink-0', estilo.texto)}>
      <span className={cn('size-1.5 rounded-full', estilo.punto)} />
      {estilo.label}
    </span>
  )
}
