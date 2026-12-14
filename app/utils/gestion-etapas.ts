// Categorías de estatus_tramite que representan trabajo vigente: pendiente ("Por iniciar") y
// en_proceso ("En proceso ..."). "completado", "no_aplica" y "excepcion" no cuentan como activas.
export function esEstatusActivo(categoria: string | null | undefined): boolean {
  return categoria === 'pendiente' || categoria === 'en_proceso'
}

// Estados visibles de una etapa asignada. Salen de la categoría real del catálogo de estatus,
// no del número de paso ni de la posición de la etapa.
export type EstadoEtapaGestion = 'pendiente' | 'por_iniciar' | 'finalizado'

export interface EtapaGestionVisible {
  id: string
  numero_paso: number
  nombre: string
  estado: EstadoEtapaGestion
}

export const ETIQUETA_ESTADO_ETAPA: Record<EstadoEtapaGestion, string> = {
  pendiente: 'Pendiente',
  por_iniciar: 'Por iniciar',
  finalizado: 'Finalizado',
}

export const COLOR_ESTADO_ETAPA: Record<EstadoEtapaGestion, 'success' | 'warning' | 'neutral'> = {
  pendiente: 'warning',
  por_iniciar: 'neutral',
  finalizado: 'success',
}

// "No aplica" y las excepciones (bloqueado, cancelado, detenido) no forman parte de las etapas
// asignadas al proceso del cliente. Las completadas sí se muestran como Finalizado. El estado
// visible sale solo de la categoría real del catálogo, nunca del número o la posición del paso.
export function estadoEtapaVisible(categoria: string | null | undefined): EstadoEtapaGestion | null {
  if (categoria === 'completado') return 'finalizado'
  if (categoria === 'en_proceso') return 'pendiente'
  if (categoria === 'pendiente') return 'por_iniciar'
  return null
}

// Estados de tarea que siguen representando trabajo por recabar. Una tarea validada o cancelada
// ya concluyó y no debe contar ni en la tarjeta ni en el detalle.
export const ESTADOS_TAREA_PENDIENTE = ['pendiente', 'en_proceso', 'en_revision', 'correcciones'] as const

export function esTareaPendiente(estatus: string | null | undefined): boolean {
  return !!estatus && (ESTADOS_TAREA_PENDIENTE as readonly string[]).includes(estatus)
}

export const ETIQUETA_ESTADO_TAREA: Record<string, string> = {
  pendiente: 'Pendiente',
  en_proceso: 'En proceso',
  en_revision: 'En revisión',
  correcciones: 'Correcciones',
  validada: 'Validada',
  cancelada: 'Cancelada',
}
