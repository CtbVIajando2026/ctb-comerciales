import Image from "next/image"
import logo from "@/public/logo.png"

/** Logo de CTB optimizado por Next (el PNG original es grande; Next sirve el tamaño justo). */
export function LogoCTB({ className, alt = "CTB", tamano = 96, prioridad = false }: { className?: string, alt?: string, tamano?: number, prioridad?: boolean }) {
  return <Image src={logo} alt={alt} width={tamano} height={tamano} className={className} priority={prioridad} />
}
