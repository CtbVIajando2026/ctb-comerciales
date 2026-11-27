import { NextResponse } from 'next/server'
import { requireUser } from '@/lib/auth'

const MAX_BYTES = 10 * 1024 * 1024 // 10 MB (Whisper admite hasta 25 MB; un dictado normal pesa mucho menos)
const MAX_POR_MINUTO = 10

// Límite best-effort por usuario. En Vercel cada instancia tiene su propia memoria,
// así que no es un límite global exacto, pero frena el uso abusivo en ráfaga.
const usos = new Map<string, number[]>()

function excedeLimite(userId: string) {
  const ahora = Date.now()
  const recientes = (usos.get(userId) || []).filter(t => ahora - t < 60_000)
  if (recientes.length >= MAX_POR_MINUTO) {
    usos.set(userId, recientes)
    return true
  }
  recientes.push(ahora)
  usos.set(userId, recientes)
  return false
}

export async function POST(req: Request) {
  let userId: string
  try {
    const { user } = await requireUser()
    userId = user.id
  } catch {
    return NextResponse.json({ error: 'No autenticado' }, { status: 401 })
  }

  if (excedeLimite(userId)) {
    return NextResponse.json({ error: 'Demasiadas solicitudes. Espera un minuto.' }, { status: 429 })
  }

  // Rechazar antes de leer el cuerpo si el tamaño declarado ya excede el límite
  // (+64 KB de margen para las cabeceras multipart)
  const declarado = Number(req.headers.get('content-length') || 0)
  if (declarado > MAX_BYTES + 64 * 1024) {
    return NextResponse.json({ error: 'El audio es demasiado largo.' }, { status: 413 })
  }

  try {
    const formData = await req.formData()
    const file = formData.get('file')

    if (!file || !(file instanceof Blob)) {
      return NextResponse.json({ error: 'No file provided' }, { status: 400 })
    }
    if (file.size > MAX_BYTES) {
      return NextResponse.json({ error: 'El audio es demasiado largo.' }, { status: 413 })
    }
    // iOS graba en audio/mp4 y a veces lo reporta como video/mp4
    if (file.type && !file.type.startsWith('audio/') && !file.type.startsWith('video/mp4') && !file.type.startsWith('video/webm')) {
      return NextResponse.json({ error: 'Formato de audio no soportado.' }, { status: 415 })
    }

    const openAiFormData = new FormData()
    openAiFormData.append('file', file)
    openAiFormData.append('model', 'whisper-1')
    openAiFormData.append('language', 'es')

    const response = await fetch('https://api.openai.com/v1/audio/transcriptions', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${process.env.OPENAI_API_KEY}`,
      },
      body: openAiFormData as any,
    })

    if (!response.ok) {
      const errorData = await response.json()
      console.error('OpenAI error:', errorData)
      return NextResponse.json({ error: errorData }, { status: response.status })
    }

    const data = await response.json()
    return NextResponse.json({ text: data.text })
  } catch (error) {
    console.error('Transcription error:', error)
    return NextResponse.json({ error: 'Failed to transcribe audio' }, { status: 500 })
  }
}
