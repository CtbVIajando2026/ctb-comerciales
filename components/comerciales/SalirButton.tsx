"use client"

import { useRouter } from "next/navigation"
import { LogOut } from "lucide-react"
import { createClient } from "@/lib/supabase/client"

/** Cierra la sesión de verdad (antes el menú solo abría /login y la sesión seguía activa). */
export function SalirButton() {
  const router = useRouter()

  const salir = async () => {
    await createClient().auth.signOut()
    router.push('/login')
    router.refresh()
  }

  return (
    <button
      onClick={salir}
      className="flex items-center gap-3 w-full px-3 h-9 text-sm text-muted-foreground hover:text-destructive rounded-lg hover:bg-muted transition-colors"
    >
      <LogOut className="size-[18px]" />
      Cerrar sesión
    </button>
  )
}
