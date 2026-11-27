"use client"

import { useState } from "react"
import { Button } from "@/components/ui/button"
import { Loader2, MapPin } from "lucide-react"

interface CheckInButtonProps {
  onCheckIn: () => Promise<void>
  disabled?: boolean
}

/** Botón principal para iniciar la visita (check-in con GPS). */
export function CheckInButton({ onCheckIn, disabled }: CheckInButtonProps) {
  const [loading, setLoading] = useState(false)

  const handleConfirm = async () => {
    setLoading(true)
    try {
      await onCheckIn()
    } finally {
      setLoading(false)
    }
  }

  return (
    <Button
      onClick={handleConfirm}
      disabled={disabled || loading}
      className="w-full h-14 rounded-xl text-base font-semibold gap-2 shadow-sm"
    >
      {loading ? <Loader2 className="size-5 animate-spin" /> : <MapPin className="size-5" />}
      {loading ? "Registrando ubicación…" : "Iniciar visita"}
    </Button>
  )
}
