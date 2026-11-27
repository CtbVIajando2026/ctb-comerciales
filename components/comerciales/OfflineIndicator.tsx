"use client"

import { WifiOff } from "lucide-react"
import { useEnLinea } from "@/hooks/useEnLinea"

export function OfflineIndicator() {
  const enLinea = useEnLinea()
  if (enLinea) return null

  return (
    <div role="status" className="bg-warning text-white text-xs font-semibold py-1.5 px-4 flex items-center justify-center sticky top-0 z-50 animate-in slide-in-from-top">
      <WifiOff className="w-3.5 h-3.5 mr-2 animate-pulse" />
      Sin conexión. Las visitas se guardarán en el celular y se enviarán solas.
    </div>
  )
}
