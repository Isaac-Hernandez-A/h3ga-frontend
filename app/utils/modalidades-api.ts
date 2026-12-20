import type { ModalidadId, EstadoModalidad, EstadoGeneral } from '~/types/modalidades'
import type { AplicacionBackend, CatalogosModalidades, ClienteBackend, ModalidadBackend, SeguimientoBackend } from '~/types/modalidades-api'
import { pasosModalidad } from '~/utils/modalidades-estado-general'

export const modalidadBackend: Record<ModalidadId, ModalidadBackend> = { m10: 'modalidad_10', m40: 'modalidad_40', m40r: 'modalidad_40_retroactiva' }
export const modalidadVista: Record<ModalidadBackend, ModalidadId> = { modalidad_10: 'm10', modalidad_40: 'm40', modalidad_40_retroactiva: 'm40r' }
export const nombreCompletoModalidades = (cliente: ClienteBackend) => [cliente.nombre, cliente.apellido_paterno, cliente.apellido_materno].filter(Boolean).join(' ')
export const fechaCivil = (valor: string | null | undefined) => valor?.slice(0, 10) ?? ''
export function fechaVisible(valor: string | null | undefined): string {
  const dia = fechaCivil(valor)
  return /^\d{4}-\d{2}-\d{2}$/.test(dia) ? new Date(`${dia}T12:00:00`).toLocaleDateString('es-MX') : 'No disponible'
}

export function estadoVisual(seguimiento: SeguimientoBackend): EstadoModalidad | null {
  const nombre = seguimiento.estatus?.nombre
  return pasosModalidad.includes(nombre as typeof pasosModalidad[number]) ? nombre as EstadoModalidad : null
}
export function etiquetaSeguimiento(seguimiento: SeguimientoBackend): string {
  return seguimiento.estatus?.nombre ?? 'No disponible'
}
export function estatusSeleccionables(catalogos: CatalogosModalidades | null) {
  return catalogos?.estatus.filter(estatus => estatus.categoria !== 'no_aplica' && estatus.nombre.trim().toLowerCase() !== 'no aplica') ?? []
}
export function estadoGeneralAplicacion(aplicacion: AplicacionBackend | null): EstadoGeneral | null {
  return aplicacion?.estado_general ?? null
}
export function primeraCitaAplicacion(aplicacion: AplicacionBackend | null): string {
  return aplicacion?.modalidades.map(s => fechaCivil(s.fecha_cita_imss)).filter(Boolean).sort()[0] ?? ''
}
