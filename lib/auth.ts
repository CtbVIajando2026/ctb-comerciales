import { createClient } from '@/lib/supabase/server'

/**
 * Verifica que haya una sesión activa. Lanza error si no.
 * Usar al inicio de toda server action que use createAdminClient (service role),
 * porque las server actions se pueden invocar directamente vía POST.
 */
export async function requireUser() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) throw new Error('No autenticado')
  return { supabase, user }
}

/**
 * Verifica que el usuario en sesión tenga rol 'admin'. Lanza error si no.
 * Lee el rol de `usuarios_perfil` y, si no existe, de `usuarios` (tabla legacy),
 * igual que los layouts.
 */
export async function requireAdmin() {
  const { supabase, user } = await requireUser()

  const { data: perfil } = await supabase
    .from('usuarios_perfil')
    .select('rol')
    .eq('id', user.id)
    .maybeSingle()

  let rol = perfil?.rol
  if (!rol) {
    const { data: legacy } = await supabase
      .from('usuarios')
      .select('rol')
      .eq('id', user.id)
      .maybeSingle()
    rol = legacy?.rol
  }

  if (rol !== 'admin') throw new Error('No autorizado')
  return { supabase, user }
}
