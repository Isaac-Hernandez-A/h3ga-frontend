import { ApiError } from '~/utils/api-error'
import type { ClienteServicio } from '~/types/servicios-complementarios'

export function nombreClienteServicio(cliente: ClienteServicio): string {
  return [cliente.nombre, cliente.apellido_paterno, cliente.apellido_materno].filter(Boolean).join(' ')
}

export function fechaServicio(fecha: string | null | undefined): string {
  if (!fecha) return 'Sin fecha'
  const valor = new Date(fecha)
  return Number.isNaN(valor.getTime()) ? 'Sin fecha' : new Intl.DateTimeFormat('es-MX', { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'UTC' }).format(valor)
}

export function fechaCivilServicio(fecha: string | null | undefined): string {
  return fecha?.slice(0, 10) ?? ''
}

export function normalizarEstadoServicio(nombre: string): string {
  return nombre.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim()
}

export function colorEstadoServicio(nombre: string): 'neutral' | 'info' | 'warning' | 'success' | 'error' {
  const valor = normalizarEstadoServicio(nombre)
  return valor === 'cancelado' ? 'error' : valor === 'finalizado' ? 'success' : valor === 'en proceso instituto' ? 'warning' : valor.startsWith('en proceso') ? 'info' : 'neutral'
}

export function mensajeErrorServicio(error: unknown): string {
  if (!(error instanceof ApiError)) return 'No se pudo completar la operación.'
  if (error.status === 401) return 'La sesión venció. Inicia sesión nuevamente.'
  if (error.status === 403) return 'No tienes permiso para realizar esta acción.'
  if (error.status === 404) return 'El recurso no existe o está fuera de tu alcance.'
  if (error.status === 409) return error.mensaje || 'La operación entra en conflicto con el estado actual.'
  if (error.status === 413) return 'El archivo supera el tamaño permitido.'
  if (error.status === 503) return 'No se pudo confirmar la operación de almacenamiento. Revisa el estado antes de reintentar.'
  return error.mensaje
}
