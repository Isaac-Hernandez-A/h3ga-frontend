import { ApiError } from '~/utils/api-error'

export function mensajeErrorFormatos(error: unknown, respaldo: string): string {
  if (!(error instanceof ApiError)) return respaldo
  if (error.status === 401) return 'La sesión de Gestión venció. Inicia sesión de nuevo.'
  if (error.status === 403) return 'No tienes permiso para realizar esta acción.'
  if (error.status === 0) return 'No se pudo conectar con el servidor de Gestión.'
  return error.mensaje || respaldo
}
