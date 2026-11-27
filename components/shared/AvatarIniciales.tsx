import { cn } from "@/lib/utils"

// Tonos de la paleta CTB (azul, naranja, verde y neutros) para distinguir personas
const TONOS = [
  'bg-[#0a6bb3] text-white',
  'bg-[#f07d07] text-white',
  'bg-[#4f8f24] text-white',
  'bg-[#3d8fa8] text-white',
  'bg-[#5b6470] text-white',
  'bg-[#9a5b13] text-white',
]

function hash(texto: string) {
  let h = 0
  for (let i = 0; i < texto.length; i++) h = (h * 31 + texto.charCodeAt(i)) | 0
  return Math.abs(h)
}

/**
 * Avatar con las iniciales del nombre, dibujado en la propia app.
 * (Antes se usaba ui-avatars.com, que recibía el nombre de cada comercial.)
 */
export function AvatarIniciales({ nombre, className }: { nombre?: string | null, className?: string }) {
  const limpio = (nombre || '').trim()
  const partes = limpio.split(/\s+/).filter(Boolean)
  const iniciales = ((partes[0]?.[0] || '?') + (partes[1]?.[0] || '')).toUpperCase()
  return (
    <span
      role="img"
      aria-label={limpio || 'Comercial'}
      // El tono va al final para que prevalezca sobre fondos heredados (p. ej. bg-background)
      className={cn('grid place-items-center rounded-full font-heading font-semibold select-none', className, TONOS[hash(limpio) % TONOS.length])}
    >
      <span className="text-[0.95em] leading-none" aria-hidden>{iniciales}</span>
    </span>
  )
}
