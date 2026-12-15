import type { ClienteModalidad, DocumentoModalidad, EstadoGeneral, ModalidadId, SeguimientoModalidad } from '~/types/modalidades'
import { clientesModalidades, documentosIniciales } from './datos'
import { estadoGeneral } from '~/utils/modalidades-estado-general'
export { estadoGeneral, pasosModalidad } from '~/utils/modalidades-estado-general'

export function estadoCliente(cliente: ClienteModalidad): EstadoGeneral {
  return estadoGeneral(cliente.modalidades.map(id => cliente.seguimiento[id]!.estado))
}

export function primeraCita(cliente: ClienteModalidad): string {
  return cliente.modalidades.map(id => cliente.seguimiento[id]?.cita ?? '').filter(Boolean).sort()[0] ?? ''
}

interface EstadoDemo { clientes: ClienteModalidad[], documentos: DocumentoModalidad[] }

export function useEstadoModalidades() {
  const estado = useState<EstadoDemo>('modalidades-demo-v2', () => ({
    clientes: structuredClone(clientesModalidades),
    documentos: clientesModalidades.flatMap(cliente => documentosIniciales(cliente.id, cliente.modalidades)),
  }))
  function guardarSeguimiento(clienteId: string, modalidad: ModalidadId, seguimiento: SeguimientoModalidad) {
    const cliente = estado.value.clientes.find(item => item.id === clienteId)
    if (cliente?.modalidades.includes(modalidad)) cliente.seguimiento[modalidad] = { ...seguimiento }
  }
  return { estado, guardarSeguimiento }
}
