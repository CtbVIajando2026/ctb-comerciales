'use client'

import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Plane } from 'lucide-react'
import { createClient } from '@/lib/supabase/client'
import { LogoCTB } from "@/components/shared/LogoCTB"

export default function LoginPage() {
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const supabase = createClient()

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    setLoading(true)
    setError(null)
    
    // Forzar el cierre del teclado móvil desenfocando todos los campos
    if (document.activeElement instanceof HTMLElement) {
      document.activeElement.blur()
    }
    const inputs = e.currentTarget.querySelectorAll('input')
    inputs.forEach(input => input.blur())

    const formData = new FormData(e.currentTarget)
    const email = formData.get('email') as string
    const password = formData.get('password') as string

    const { data, error: authError } = await supabase.auth.signInWithPassword({
      email,
      password
    })
    
    if (authError) {
      setError(
        authError.message.toLowerCase().includes('invalid login')
          ? 'Correo o contraseña incorrectos.'
          : authError.message.toLowerCase().includes('email not confirmed')
            ? 'Tu correo aún no está confirmado. Avisa al administrador.'
            : 'No se pudo iniciar sesión. Revisa tu conexión e inténtalo otra vez.'
      )
      setLoading(false)
      return
    }

    if (data.user) {
      // Obtener el rol del usuario
      const { data: usuario, error: dbError } = await supabase
        .from('usuarios')
        .select('rol')
        .eq('id', data.user.id)
        .single()

      if (dbError) {
        setError("Error al verificar perfil de usuario.")
        setLoading(false)
        return
      }

      const rol = usuario?.rol

      // Timeout de 300ms para asegurar el cierre completo del teclado y reajuste del viewport
      setTimeout(() => {
        if (rol === 'admin') {
          window.location.href = '/admin'
        } else {
          window.location.href = '/comerciales/dashboard'
        }
      }, 300)
    } else {
      setError("No se pudo iniciar sesión.")
      setLoading(false)
    }
  }

  return (
    <main className="min-h-screen flex flex-col items-center justify-center bg-background px-5 py-10">
      <div className="w-full max-w-sm animate-in fade-in slide-in-from-bottom-2 duration-500">
        {/* Marca */}
        <div className="flex flex-col items-center text-center mb-8">
          <LogoCTB alt="CTB Mayorista de Turismo" className="h-24 w-24 object-contain" tamano={96} prioridad />
          <h1 className="font-heading text-2xl font-semibold mt-3">Módulo Comercial</h1>
          <p className="text-sm text-muted-foreground mt-1">Visitas, agencias y metas del equipo CTB</p>
        </div>

        {/* Tarjeta tipo pase */}
        <div className="bg-card rounded-2xl border border-border sombra-suave overflow-hidden">
          <form onSubmit={handleSubmit} className="p-6 space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="email" className="text-[13px]">Correo electrónico</Label>
              <Input
                id="email"
                name="email"
                type="email"
                inputMode="email"
                autoComplete="email"
                placeholder="nombre@ctb.com.ec"
                required
                className="h-12 rounded-xl text-base"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="password" className="text-[13px]">Contraseña</Label>
              <Input
                id="password"
                name="password"
                type="password"
                autoComplete="current-password"
                required
                className="h-12 rounded-xl text-base"
              />
            </div>

            {error && (
              <p role="alert" className="px-3.5 py-2.5 bg-destructive/5 text-destructive text-sm rounded-xl border border-destructive/20">
                {error}
              </p>
            )}

            <Button type="submit" className="w-full h-12 rounded-xl text-base font-semibold mt-1" disabled={loading}>
              {loading ? "Ingresando…" : "Ingresar"}
            </Button>
          </form>

          <div className="perforacion px-6">
            <div className="flex items-center gap-2 text-border">
              <span className="ruta-punteada h-1 flex-1" />
              <Plane className="size-3.5 text-ctb-orange rotate-45" />
              <span className="ruta-punteada h-1 flex-1" />
            </div>
          </div>
          <p className="px-6 py-4 text-center text-xs text-muted-foreground">
            ¿Olvidaste tu contraseña? Pídele al administrador que la restablezca.
          </p>
        </div>
      </div>
    </main>
  )
}
