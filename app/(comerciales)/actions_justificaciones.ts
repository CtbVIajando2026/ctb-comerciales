'use server'

import { createClient } from '@/lib/supabase/server'
import { revalidatePath } from 'next/cache'

export async function crearJustificacion(data: { fecha: string, tipo: string, descripcion: string }) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) throw new Error("No autenticado")

  // Validar fecha: formato YYYY-MM-DD y dentro de un rango razonable
  // (hasta 30 días atrás y 30 adelante, en hora de Ecuador)
  if (!/^\d{4}-\d{2}-\d{2}$/.test(data.fecha)) return { success: false, error: "Fecha inválida" }
  const hoyEC = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Guayaquil' }).format(new Date())
  const diffDias = (Date.parse(`${data.fecha}T00:00:00Z`) - Date.parse(`${hoyEC}T00:00:00Z`)) / 86_400_000
  if (Number.isNaN(diffDias) || diffDias < -30 || diffDias > 30) {
    return { success: false, error: "La fecha debe estar dentro de los últimos o próximos 30 días" }
  }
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
