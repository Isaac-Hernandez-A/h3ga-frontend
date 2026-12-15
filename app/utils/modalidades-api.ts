import type { ModalidadId, EstadoModalidad, EstadoGeneral } from '~/types/modalidades'
import type { AplicacionBackend, ClienteBackend, ModalidadBackend, SeguimientoBackend } from '~/types/modalidades-api'
import { estadoGeneral, pasosModalidad } from '~/utils/modalidades-estado-general'

export const modalidadBackend: Record<ModalidadId, ModalidadBackend> = { m10: 'modalidad_10', m40: 'modalidad_40', m40r: 'modalidad_40_retroactiva' }
export const modalidadVista: Record<ModalidadBackend, ModalidadId> = { modalidad_10: 'm10', modalidad_40: 'm40', modalidad_40_retroactiva: 'm40r' }
export const modalidadesIds: ModalidadId[] = ['m10', 'm40', 'm40r']
export const nombreCompletoModalidades = (cliente: ClienteBackend) => [cliente.nombre, cliente.apellido_paterno, cliente.apellido_materno].filter(Boolean).join(' ')
export const fechaCivil = (valor: string | null | undefined) => valor?.slice(0, 10) ?? ''
export function fechaVisible(valor: string | null | undefined): string {
  const dia = fechaCivil(valor)
  return /^\d{4}-\d{2}-\d{2}$/.test(dia) ? new Date(`${dia}T12:00:00`).toLocaleDateString('es-MX') : 'No disponible'
}

// El backend tiene cinco fases. Solo el estatus Finalizado está documentado como Concluido.
export function estadoVisual(seguimiento: SeguimientoBackend): EstadoModalidad | null {
  if (seguimiento.estatus?.categoria === 'excepcion' || ['Bloqueado', 'Cancelado', 'Detenido'].includes(seguimiento.estatus?.nombre ?? '')) return null
  if (seguimiento.estatus?.nombre === 'Finalizado') return 'Concluido'
  if (seguimiento.estatus && !['Por iniciar', 'En proceso cliente', 'En proceso asesor', 'En proceso Instituto'].includes(seguimiento.estatus.nombre)) return null
  const fase = seguimiento.fase?.nombre
  return pasosModalidad.includes(fase as typeof pasosModalidad[number]) ? fase as EstadoModalidad : null
}
export function etiquetaSeguimiento(seguimiento: SeguimientoBackend): string {
  return estadoVisual(seguimiento) ?? seguimiento.estatus?.etiqueta ?? seguimiento.estatus?.nombre ?? seguimiento.fase?.nombre ?? 'No disponible'
}
export function estadoGeneralAplicacion(aplicacion: AplicacionBackend | null): EstadoGeneral | null {
  if (!aplicacion?.modalidades.length) return null
  const estados = aplicacion.modalidades.map(estadoVisual)
  return estados.every((estado): estado is EstadoModalidad => estado !== null) ? estadoGeneral(estados as EstadoModalidad[]) : null
}
export function primeraCitaAplicacion(aplicacion: AplicacionBackend | null): string {
  return aplicacion?.modalidades.map(s => fechaCivil(s.fecha_cita_imss)).filter(Boolean).sort()[0] ?? ''
}
