import type { EstadoGeneral, EstadoModalidad } from '~/types/modalidades'

export const pasosModalidad = ['Por iniciar', 'En proceso cliente', 'En proceso asesor', 'En proceso Instituto', 'Finalizado'] as const

// Regla visual alineada al backend 4.0.5 (estado_general calculado por backend; este helper queda para datos locales).
export function estadoGeneral(estados: EstadoModalidad[]): EstadoGeneral {
  if (estados.length > 0 && estados.every(estado => estado === 'Cancelado')) return 'CANCELADO'
  if (estados.length > 0 && estados.every(estado => estado === 'Finalizado' || estado === 'Cancelado') && estados.some(estado => estado === 'Finalizado')) return 'FINALIZADO'
  if (estados.length > 0 && estados.every(estado => estado === 'Por iniciar')) return 'PENDIENTE'
  if (estados.length > 0) return 'EN PROCESO'
  return 'PENDIENTE'
}
