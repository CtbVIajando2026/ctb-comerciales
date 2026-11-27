'use server'

import { createClient, createAdminClient } from '@/lib/supabase/server'
import { revalidatePath } from 'next/cache'
import { calcularDistanciaMetros, UMBRAL_ALERTA_GPS_M } from '@/lib/geolocation'
import { enHorarioLaboralEcuador } from '@/lib/timeTracking'

// --- AGENCIAS Y CONTACTOS ---

export async function buscarAgencias(query: string) {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('agencias')
    .select('*')
    .ilike('nombre', `%${query}%`)
    .eq('activa', true)
    .limit(10)
    
  if (error) {
    console.error("Error buscando agencias:", error)
    return []
  }
  return data || []
}

export async function obtenerContactos(agenciaId: string) {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('agencia_contactos')
    .select('*')
    .eq('agencia_id', agenciaId)
    .eq('activo', true)
    
  if (error) {
    console.error("Error obteniendo contactos:", error)
    return []
  }
  return data || []
}

export async function crearContacto(agenciaId: string, nombre: string, cargo?: string, telefono?: string, email?: string, cumpleanos?: string) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return null // el formulario muestra el aviso; lanzar aquí lo dejaba trabado

  const { data, error } = await supabase
    .from('agencia_contactos')
    .insert({
      agencia_id: agenciaId,
      nombre,
      cargo: cargo || 'Staff',
      telefono: telefono || null,
      email: email || null,
      fecha_cumpleanos: cumpleanos ? new Date(cumpleanos).toISOString() : null,
      agregado_por: user.id
    })
    .select()
    .single()

  if (error) {
    console.error("Error creando contacto:", error)
    return null
  }
  return data
}

// --- VISITAS (CHECK-IN / CHECK-OUT) ---

export async function iniciarVisita(data: {
  agencia_id: string,
  contacto_id?: string | null,
  gps_lat?: number | null,
  gps_lng?: number | null,
  timer_programado_min?: number | null
}) {
  try {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return { success: false, error: "No autenticado" }

    // Evitar múltiples visitas abiertas (limit(1) para no fallar si ya hubiera más de una)
    const { data: abiertas } = await supabase
      .from('visitas')
      .select('id')
      .eq('comercial_id', user.id)
      .eq('estado', 'abierta')
      .limit(1)

    if (abiertas && abiertas.length > 0) {
      return { success: false, error: "Ya tienes una visita en curso. Debes finalizarla antes de iniciar otra." }
    }

    let distanciaCheckin: number | null = null;
    let alertaFraudeCheckin = false;

    if (data.gps_lat != null && data.gps_lng != null) {
      const { data: agencia } = await supabase
        .from('agencias')
        .select('gps_lat_referencia, gps_lng_referencia, gps_lat_registro, gps_lng_registro')
        .eq('id', data.agencia_id)
        .single()
        
      if (agencia) {
        const latAgencia = agencia.gps_lat_referencia || agencia.gps_lat_registro
        const lngAgencia = agencia.gps_lng_referencia || agencia.gps_lng_registro
        if (latAgencia && lngAgencia) {
          distanciaCheckin = calcularDistanciaMetros(data.gps_lat, data.gps_lng, Number(latAgencia), Number(lngAgencia))
          if (distanciaCheckin > UMBRAL_ALERTA_GPS_M) {
            alertaFraudeCheckin = true
          }
        } else {
          // La agencia no tiene coordenadas: se aprenden del primer check-in
          // (el trigger SQL que lo hacía no existe en producción)
          const { error: errAprender } = await supabase
            .from('agencias')
            .update({
              gps_lat_referencia: data.gps_lat,
              gps_lng_referencia: data.gps_lng,
              gps_referencia_fuente: 'visita_auto',
              updated_at: new Date().toISOString()
            })
            .eq('id', data.agencia_id)
          if (errAprender) console.error("No se pudieron aprender las coordenadas de la agencia:", errAprender.message)
        }
      }
    }

    const { data: visita, error } = await supabase
      .from('visitas')
      .insert({
        comercial_id: user.id,
        agencia_id: data.agencia_id,
        contacto_id: data.contacto_id || null,
        gps_lat: data.gps_lat,
        gps_lng: data.gps_lng,
        distancia_checkin_metros: distanciaCheckin,
        alerta_fraude_checkin: alertaFraudeCheckin,
        timer_programado_min: data.timer_programado_min,
        estado: 'abierta'
      })
      .select()
      .single()

    if (error) {
      console.error("Error iniciando visita:", error)
      return { success: false, error: error.message }
    }

    revalidatePath('/comerciales/dashboard')
    return { success: true, data: visita }
  } catch (e: any) {
    console.error("Excepción en iniciarVisita:", e)
    return { success: false, error: e.message || "Ocurrió un error inesperado." }
  }
}

export async function obtenerCatalogoRegalos() {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('catalogo_regalos')
    .select('*')
    .eq('estado', true)
    .order('nombre')

  if (error) {
    console.error("Error obteniendo catalogo:", error)
    return []
  }
  return data || []
}

export async function cerrarVisita(visitaId: string, data: {
  gps_lat_checkout?: number | null,
  gps_lng_checkout?: number | null,
  temas: string[],
  temas_texto_libre?: string | null,
  observaciones?: string | null,
  proximo_paso?: string | null,
  proximo_paso_fecha?: string | null,
  hora_checkout_local?: string | null,
  entregas?: any[]
}) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) throw new Error("No autenticado")

  const entregas = data.entregas || []

  // Idempotencia: si la visita ya fue cerrada (doble clic, reintento offline),
  // no volver a sumar puntos ni registrar regalos.
  const { data: actual } = await supabase
    .from('visitas')
    .select('*')
    .eq('id', visitaId)
    .eq('comercial_id', user.id)
    .maybeSingle()

  if (!actual) throw new Error("Visita no encontrada")
  if (actual.estado !== 'abierta') {
    return { ...actual, meta_alcanzada: false, puntosGanados: 0, ya_cerrada: true }
  }

  let distanciaCheckout: number | null = null;
  let alertaFraudeCheckout = false;

  if (data.gps_lat_checkout != null && data.gps_lng_checkout != null) {
    const v = actual

    if (v?.agencia_id) {
      const { data: agencia } = await supabase
        .from('agencias')
        .select('gps_lat_referencia, gps_lng_referencia, gps_lat_registro, gps_lng_registro')
        .eq('id', v.agencia_id)
        .single()
        
      if (agencia) {
        const latAgencia = agencia.gps_lat_referencia || agencia.gps_lat_registro
        const lngAgencia = agencia.gps_lng_referencia || agencia.gps_lng_registro
        if (latAgencia && lngAgencia) {
          distanciaCheckout = calcularDistanciaMetros(data.gps_lat_checkout, data.gps_lng_checkout, Number(latAgencia), Number(lngAgencia))
          if (distanciaCheckout > UMBRAL_ALERTA_GPS_M) {
            alertaFraudeCheckout = true
          }
        }
      }
    }
  }

  const { data: visita, error } = await supabase
    .from('visitas')
    .update({
      gps_lat_checkout: data.gps_lat_checkout,
      gps_lng_checkout: data.gps_lng_checkout,
      distancia_checkout_metros: distanciaCheckout,
      alerta_fraude_checkout: alertaFraudeCheckout,
      temas: data.temas,
      temas_texto_libre: data.temas_texto_libre,
      observaciones: data.observaciones,
      proximo_paso: data.proximo_paso,
      proximo_paso_fecha: data.proximo_paso_fecha,
      hora_checkout: data.hora_checkout_local,
      estado: 'completada'
    })
    .eq('id', visitaId)
    .eq('comercial_id', user.id) // Seguridad extra
    .eq('estado', 'abierta') // Solo cierra una vez aunque lleguen dos peticiones a la vez
    .select()
    .maybeSingle()

  if (error) {
    console.error("Error cerrando visita:", error)
    throw new Error(error.message)
  }

  if (!visita) {
    // Otra petición la cerró justo antes: no duplicar puntos ni regalos
    return { ...actual, estado: 'completada', meta_alcanzada: false, puntosGanados: 0, ya_cerrada: true }
  }

  // Insertar entregas si las hay
  if (entregas.length > 0) {
    const agencia_id = actual.agencia_id
    
    if (agencia_id) {
      const entregasInsert = entregas.map((e: any) => ({
        comercial_id: user.id,
        agencia_id: agencia_id,
        visita_id: visitaId,
        tipo: e.tipo,
        descripcion: e.descripcion,
        cantidad: e.cantidad || null,
        costo: e.costo ? parseFloat(e.costo) : null
      }))
      
      const { error: entregasError } = await supabase
        .from('registro_regalos')
        .insert(entregasInsert)
        
      if (entregasError) {
        console.error("Error guardando entregas:", entregasError)
      }
    }
  }

  // Revisar Meta (Gamificación)
  const { data: meta } = await supabase
    .from('metas_comerciales')
    .select('visitas_diarias')
    .eq('comercial_id', user.id)
    .eq('activa', true)
    .single()
  const metaDiaria = meta?.visitas_diarias !== undefined ? meta.visitas_diarias : 8 // Meta fallback de 8

  const now = new Date()
  const formatter = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Guayaquil', year: 'numeric', month: '2-digit', day: '2-digit' })
  const ecDateStr = formatter.format(now)
  const inicioDiaEcuador = new Date(`${ecDateStr}T00:00:00-05:00`).toISOString()

  const { count } = await supabase
    .from('visitas')
    .select('*', { count: 'exact', head: true })
    .eq('comercial_id', user.id)
    .eq('estado', 'completada')
    .gte('hora_checkout', inicioDiaEcuador)

  // El bono se da una sola vez: en el cierre que hace llegar el conteo a la meta
  // (los cierres son idempotentes, así que el conteo sube de 1 en 1)
  const meta_alcanzada = metaDiaria > 0 && count === metaDiaria

  // --- NUEVA LÓGICA DE GAMIFICACIÓN ---
  let puntosGanados = 100; // Base
  
  if (alertaFraudeCheckout) {
    puntosGanados -= 50; // Penalización por fraude GPS
  }

  // Bono de calidad (observaciones y proximo paso dictados, sin fraude)
  const tieneObservaciones = data.observaciones && data.observaciones.trim().length > 10;
  const tieneProximoPaso = data.proximo_paso && data.proximo_paso !== 'none';
  if (tieneObservaciones && tieneProximoPaso && !alertaFraudeCheckout) {
    puntosGanados += 50;
  }

  // Bono de Viaje a Otra Ciudad
  try {
    const { data: userData } = await supabase.from('usuarios_perfil').select('ciudad_zona').eq('id', user.id).maybeSingle()
    const { data: agenciaData } = actual.agencia_id ? await supabase.from('agencias').select('ciudad').eq('id', actual.agencia_id).maybeSingle() : { data: null }
    
    const ciudadComercial = userData?.ciudad_zona?.trim().toLowerCase()
    const ciudadAgencia = agenciaData?.ciudad?.trim().toLowerCase()

    if (ciudadComercial && ciudadAgencia && ciudadComercial !== ciudadAgencia) {
      puntosGanados += 150;
    }
  } catch(e) {
    console.error("Error comprobando viaje:", e)
  }

  // Bono de meta diaria
  if (meta_alcanzada) {
    puntosGanados += 200;
  }

  // Actualizar comercial_gamificacion de forma atómica (función SQL con service role:
  // evita perder puntos con cierres simultáneos y reinicia los puntos cada mes).
  try {
    const admin = await createAdminClient()
    const { error: rpcError } = await admin.rpc('sumar_puntos_gamificacion', {
      p_comercial_id: user.id,
      p_puntos: puntosGanados,
      p_fecha: ecDateStr,
      p_meta_hoy: meta_alcanzada
    })

    if (rpcError) {
      // Fallback mientras la migración 20261127000000 no esté aplicada
      console.error("RPC sumar_puntos_gamificacion no disponible, usando fallback:", rpcError.message)
      await admin.from('comercial_gamificacion').upsert({ comercial_id: user.id }, { onConflict: 'comercial_id', ignoreDuplicates: true })
      const { data: gData } = await admin.from('comercial_gamificacion').select('*').eq('comercial_id', user.id).single()
      if (gData) {
        const sumaRacha = meta_alcanzada && gData.ultima_visita_fecha !== ecDateStr
        await admin.from('comercial_gamificacion').update({
          puntos_mes_actual: (gData.puntos_mes_actual || 0) + puntosGanados,
          xp_total: (gData.xp_total || 0) + puntosGanados,
          racha_dias: (gData.racha_dias || 0) + (sumaRacha ? 1 : 0),
          ultima_visita_fecha: sumaRacha ? ecDateStr : gData.ultima_visita_fecha
        }).eq('comercial_id', user.id)
      }
    }
  } catch (err) {
    console.error("Error actualizando gamificacion:", err)
  }

  revalidatePath('/comerciales/dashboard')
  return { ...visita, meta_alcanzada, puntosGanados }
}

export async function actualizarObservaciones(visitaId: string, observaciones: string) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) throw new Error("No autenticado")

  const { data, error } = await supabase
    .from('visitas')
    .update({ observaciones })
    .eq('id', visitaId)
    .eq('comercial_id', user.id)
    .select()
    .single()

  if (error) {
    console.error("Error actualizando observaciones:", error)
    throw new Error(error.message)
  }

  revalidatePath('/comerciales/dashboard')
  revalidatePath(`/comerciales/visitas/${visitaId}`)
  return data
}

export async function agregarRegaloAVisita(visitaId: string, tipo: string, descripcion: string, cantidad: number, costo?: string) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) throw new Error("No autenticado")

  const { data: v } = await supabase.from('visitas').select('agencia_id').eq('id', visitaId).single()
  if (!v) throw new Error("Visita no encontrada")

  const { data, error } = await supabase
    .from('registro_regalos')
    .insert({
      comercial_id: user.id,
      agencia_id: v.agencia_id,
      visita_id: visitaId,
      tipo,
      descripcion,
      cantidad: cantidad || 1,
      costo: costo ? parseFloat(costo) : null
    })
    .select()
    .single()

  if (error) {
    console.error("Error agregando regalo:", error)
    throw new Error(error.message)
  }

  revalidatePath(`/comerciales/visitas/${visitaId}`)
  return data
}

export async function iniciarActividad(
  titulo: string, 
  solicitante: string, 
  gps_lat?: number | null, 
  gps_lng?: number | null
) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) throw new Error("No autenticado")

  // Evitar múltiples visitas/actividades abiertas
  const { data: abiertas } = await supabase
    .from('visitas')
    .select('id')
    .eq('comercial_id', user.id)
    .eq('estado', 'abierta')
    .limit(1)

  if (abiertas && abiertas.length > 0) {
    throw new Error("Ya tienes una visita o actividad en curso. Debes finalizarla antes de iniciar otra.")
  }

  const { data, error } = await supabase
    .from('visitas')
    .insert({
      comercial_id: user.id,
      es_actividad: true,
      titulo_actividad: titulo,
      solicitante_actividad: solicitante,
      gps_lat: gps_lat,
      gps_lng: gps_lng,
      estado: 'abierta'
    })
    .select()
    .single()

  if (error) {
    console.error("Error iniciando actividad:", error)
    throw new Error(error.message)
  }

  revalidatePath('/comerciales/dashboard')
  return data
}

// --- DASHBOARD DATA ---

export async function obtenerMeticasDashboard() {
  try {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return null

    // 1. Obtener la meta
    let metaDiaria = 5
    try {
      const { data: meta } = await supabase
        .from('metas_comerciales')
        .select('visitas_diarias')
        .eq('comercial_id', user.id)
        .eq('activa', true)
        .maybeSingle()
      
      if (meta?.visitas_diarias !== undefined) {
        metaDiaria = meta.visitas_diarias
      }
    } catch (e) {
      console.error("[Dashboard] Error obteniendo meta:", e)
    }

    // 2. Visitas y actividades de hoy (desde las 00:00:00 en Ecuador) más la visita activa (incluso si fue ayer)
    let visitas: any[] = []
    const now = new Date()
    const formatter = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Guayaquil', year: 'numeric', month: '2-digit', day: '2-digit' })
    const ecDateStr = formatter.format(now)
    const inicioDiaEcuador = new Date(`${ecDateStr}T00:00:00-05:00`).toISOString()

    try {
      // Obtener la visita activa del comercial (sin límite de fecha)
      const { data: visitaActiva } = await supabase
        .from('visitas')
        .select(`
          id,
          es_actividad,
          titulo_actividad,
          hora_checkin,
          hora_checkout,
          estado,
          alerta_fraude_checkin,
          alerta_fraude_checkout,
          observaciones,
          temas,
          temas_texto_libre,
          gps_lat,
          gps_lng,
          gps_lat_checkout,
          gps_lng_checkout,
          agencia:agencias(nombre, temperatura)
        `)
        .eq('comercial_id', user.id)
        .eq('estado', 'abierta')
        // Si por datos antiguos hubiera más de una abierta, mostrar la más reciente
        // (maybeSingle con varias filas da error y la visita activa desaparecía)
        .order('hora_checkin', { ascending: false })
        .limit(1)
        .maybeSingle()

      // Obtener visitas completadas hoy
      const { data: visitasCompletadas } = await supabase
        .from('visitas')
        .select(`
          id,
          es_actividad,
          titulo_actividad,
          hora_checkin,
          hora_checkout,
          estado,
          alerta_fraude_checkin,
          alerta_fraude_checkout,
          observaciones,
          temas,
          temas_texto_libre,
          gps_lat,
          gps_lng,
          gps_lat_checkout,
          gps_lng_checkout,
          agencia:agencias(nombre, temperatura)
        `)
        .eq('comercial_id', user.id)
        .gte('created_at', inicioDiaEcuador)
        .eq('estado', 'completada')
        .order('created_at', { ascending: false })

      const completadas = visitasCompletadas || []
      visitas = visitaActiva ? [visitaActiva, ...completadas] : completadas
    } catch (e) {
      console.error("[Dashboard] Error obteniendo visitas:", e)
    }

    // 4. Justificación
    let justificacionHoy = false
    try {
      const { data: justificacion } = await supabase
        .from('justificaciones_comerciales')
        .select('id')
        .eq('comercial_id', user.id)
        .eq('fecha', ecDateStr)
        .maybeSingle()
      justificacionHoy = !!justificacion
    } catch (e) {
      console.error("[Dashboard] Error obteniendo justificación:", e)
    }

    // 5. Perfil
    let perfil = null
    try {
      const { data: perfilData } = await supabase
        .from('usuarios_perfil')
        .select('nombre_completo, ciudad_zona')
        .eq('id', user.id)
        .maybeSingle()
      perfil = perfilData
    } catch (e) {
      console.error("[Dashboard] Error obteniendo perfil:", e)
    }

    if (!perfil) {
      try {
        const { data: usuarioData } = await supabase
          .from('usuarios')
          .select('nombre, zona')
          .eq('id', user.id)
          .maybeSingle()

        if (usuarioData) {
          perfil = {
            nombre_completo: usuarioData.nombre,
            ciudad_zona: usuarioData.zona
          }
        }
      } catch (e) {
        console.error("[Dashboard] Error obteniendo usuario legacy:", e)
      }
    }

    return {
      visitas,
      meta: metaDiaria,
      justificacionHoy,
      perfil
    }
  } catch (error: any) {
    if (error && (error.digest === 'DYNAMIC_SERVER_USAGE' || error.message?.includes('Dynamic server usage'))) {
      throw error
    }
    console.error("[Dashboard] Critical error in obtenerMeticasDashboard:", error)
    return {
      visitas: [],
      meta: 5,
      justificacionHoy: false,
      perfil: null
    }
  }
}

export async function obtenerDirectorioEquipoComercial() {
  const supabase = await createClient()
  
  // 1. Obtener comerciales
  const { data: comerciales, error } = await supabase
    .from('usuarios_perfil')
    .select('id, nombre_completo, ciudad_zona, telefono, rol, activo')
    .eq('activo', true)
    .order('created_at', { ascending: false })

  if (error || !comerciales) return []

  // 2. Obtener metas activas
  const { data: metas } = await supabase
    .from('metas_comerciales')
    .select('comercial_id, visitas_diarias')
    .eq('activa', true)

  // 3. Obtener visitas completadas del año actual
  const now = new Date()
  const formatter = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Guayaquil', year: 'numeric' })
  const ecYearStr = formatter.format(now) // "YYYY"
  const inicioAnoEcuador = new Date(`${ecYearStr}-01-01T00:00:00-05:00`).toISOString()

  const { data: visitas } = await supabase
    .from('visitas')
    .select('comercial_id, es_actividad, created_at')
    .eq('estado', 'completada')
    .gte('created_at', inicioAnoEcuador)

  return comerciales.map(c => {
    const metaObj = metas?.find(m => m.comercial_id === c.id)
    const meta = metaObj?.visitas_diarias !== undefined ? metaObj.visitas_diarias : 0 // 0 = Libre
    
    const misVisitas = visitas?.filter(v => v.comercial_id === c.id) || []

    return {
      ...c,
      meta_diaria: meta,
      visitas_historial: misVisitas
    }
  })
}

export async function actualizarUbicacionTiempoReal(lat: number, lng: number) {
  // Doble control en el servidor: no guardar ubicaciones fuera de la jornada laboral
  if (!enHorarioLaboralEcuador()) return { success: false, error: "Fuera de horario laboral" }

  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) throw new Error("No autenticado")

  const { error } = await supabase
    .from('comercial_ubicaciones_live')
    .upsert({
      comercial_id: user.id,
      gps_lat: lat,
      gps_lng: lng,
      updated_at: new Date().toISOString()
    }, { onConflict: 'comercial_id' })

  if (error) {
    console.error("Error guardando ubicación en vivo:", error)
    return { success: false, error: error.message }
  }
  return { success: true }
}
