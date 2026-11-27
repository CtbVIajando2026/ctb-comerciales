import { NextRequest, NextResponse } from 'next/server'

/**
 * Valida que la petición venga del cron de Vercel (header `Authorization: Bearer <CRON_SECRET>`).
 * Falla cerrado: si CRON_SECRET no está configurado, rechaza todo.
 * Devuelve una respuesta de error, o null si está autorizado.
 */
export function verificarCron(req: NextRequest): NextResponse | null {
  const cronSecret = process.env.CRON_SECRET
  if (!cronSecret) {
    console.error('CRON_SECRET no está configurado; se rechaza la petición.')
    return NextResponse.json({ error: 'Cron no configurado' }, { status: 500 })
  }
  if (req.headers.get('authorization') !== `Bearer ${cronSecret}`) {
    return NextResponse.json({ error: 'No autorizado' }, { status: 401 })
  }
  return null
}
