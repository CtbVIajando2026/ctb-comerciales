import { NextResponse } from 'next/server'
import { createAdminClient } from '@/lib/supabase/server'
import { requireAdmin } from '@/lib/auth'

export async function GET() {
  try {
    await requireAdmin()
  } catch {
    return NextResponse.json({ error: 'No autorizado' }, { status: 403 })
  }

  const supabase = await createAdminClient()
  const { data: users } = await supabase.from('usuarios').select('id, nombre')
  const { data: gamificacion } = await supabase.from('comercial_gamificacion').select('*')

  return NextResponse.json({
    gamificacion,
    usersCount: users?.length || 0
  })
}
