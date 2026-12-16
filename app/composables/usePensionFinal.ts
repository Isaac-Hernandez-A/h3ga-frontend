import type { ClienteFinal, FaseId, EstadoFase, DocumentoFinal } from '~/types/pension-final'
import { clientesFinalMock } from '~/utils/pension-final-mock'

// Estado de demostración: vive en memoria y se reinicia al recargar.
export function usePensionFinal() {
  const clientes = useState<ClienteFinal[]>('pension-final-clientes-mock', () => structuredClone(clientesFinalMock))
  function cliente(id: string) { return clientes.value.find(c => c.id === id) }
  function actualizarFase(clienteId: string, faseId: FaseId, cambios: { estado: EstadoFase, accion: string, compromiso: string }) {
    const fase = cliente(clienteId)?.fases.find(f => f.id === faseId)
    if (fase) Object.assign(fase, cambios)
  }
  function agregarDocumento(clienteId: string, faseId: FaseId, documento: DocumentoFinal) {
    cliente(clienteId)?.fases.find(f => f.id === faseId)?.documentos.push(documento)
  }
  function quitarDocumento(clienteId: string, faseId: FaseId, documentoId: string) {
    const fase = cliente(clienteId)?.fases.find(f => f.id === faseId)
    if (fase) fase.documentos = fase.documentos.filter(d => d.id !== documentoId)
  }
  return { clientes, cliente, actualizarFase, agregarDocumento, quitarDocumento }
}
