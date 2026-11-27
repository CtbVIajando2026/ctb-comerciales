/**
 * Valida la fecha de una justificación: formato YYYY-MM-DD y dentro de ±30 días
 * respecto a `hoyEC` (fecha de hoy en Ecuador, YYYY-MM-DD). Devuelve el mensaje
 * de error o null si es válida.
 */
export function validarFechaJustificacion(fecha: string, hoyEC: string): string | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(fecha)) return "Fecha inválida"
  const diffDias = (Date.parse(`${fecha}T00:00:00Z`) - Date.parse(`${hoyEC}T00:00:00Z`)) / 86_400_000
  if (Number.isNaN(diffDias) || diffDias < -30 || diffDias > 30) {
    return "La fecha debe estar dentro de los últimos o próximos 30 días"
  }
  return null
}
