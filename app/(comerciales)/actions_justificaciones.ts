'use server'

import { createClient } from '@/lib/supabase/server'
import { revalidatePath } from 'next/cache'
import { validarFechaJustificacion } from '@/lib/validaciones'

export async function crearJustificacion(data: { fecha: string, tipo: string, descripcion: string }) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) throw new Error("No autenticado")

  // Validar fecha: formato YYYY-MM-DD y dentro de ±30 días (hora de Ecuador)
  const hoyEC = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Guayaquil' }).format(new Date())
  const errorFecha = validarFechaJustificacion(data.fecha, hoyEC)
  if (errorFecha) return { success: false, error: errorFecha }
  if (!data.tipo?.trim()) return { success: false, error: "Selecciona el tipo de justificación" }

  const { error } = await supabase
    .from('justificaciones_comerciales')
    .insert({
      comercial_id: user.id,
      fecha: data.fecha,
      tipo: data.tipo,
      descripcion: data.descripcion
    })

  if (error) {
    console.error("Error creando justificación:", error)
    // Los mensajes de error de server actions se ocultan en producción: se devuelven explícitos
    if (error.code === '23505') {
      return { success: false, error: "Ya registraste una justificación de ese tipo para esa fecha." }
    }
    return { success: false, error: "No se pudo enviar la justificación. Intenta de nuevo." }
  }

  revalidatePath('/comerciales/dashboard')
  revalidatePath('/comerciales/mi-dia')
  return { success: true as const, error: null }
}
