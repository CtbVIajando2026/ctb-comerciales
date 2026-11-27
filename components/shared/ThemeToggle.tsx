"use client"

import { useTheme } from "next-themes"
import { Sun, Moon } from "lucide-react"
import { useEffect, useState } from "react"

export function ThemeToggle({ className }: { className?: string }) {
  const { resolvedTheme, setTheme } = useTheme()
  const [mounted, setMounted] = useState(false)

  // Evitar desajuste de hidratación: el tema solo se conoce en el cliente
  useEffect(() => {
    setMounted(true)
  }, [])

  if (!mounted) {
    return <div className={`size-10 ${className || ''}`} aria-hidden />
  }

  const oscuro = resolvedTheme === "dark"
  return (
    <button
      onClick={() => setTheme(oscuro ? "light" : "dark")}
      className={`grid place-items-center size-10 rounded-full border border-border bg-card hover:bg-muted transition-colors ${className || ''}`}
      aria-label={oscuro ? "Cambiar a modo claro" : "Cambiar a modo oscuro"}
    >
      {oscuro ? <Sun className="size-[18px] text-ctb-orange" /> : <Moon className="size-[18px] text-foreground/70" />}
    </button>
  )
}
