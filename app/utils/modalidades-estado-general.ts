import type { EstadoGeneral, EstadoModalidad } from '~/types/modalidades'
export const pasosModalidad = ['Prospecto', 'Documentación', 'En análisis', 'Cotización', 'Autorizado', 'Concluido'] as const

// Regla visual aprobada en la etapa 1.1.
export function estadoGeneral(estados: EstadoModalidad[]): EstadoGeneral {
  if (estados.some(estado => estado === 'No procede' || estado === 'No interesado')) return 'CANCELADO'
  if (estados.length > 0 && estados.every(estado => estado === 'Concluido')) return 'FINALIZADO'
  if (estados.includes('Concluido') || estados.includes('Prospecto')) return 'EN PROCESO'
  if (estados.includes('En análisis')) return 'PENDIENTE'
  return 'EN PROCESO'
}
