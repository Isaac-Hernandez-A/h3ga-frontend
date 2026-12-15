import type { DocumentoCliente, TipoDocumento } from '~/types/expediente'

// Documentos del expediente: listar, descargar con el token y subir (multipart).
export function useDocumentos() {
  const api = useApi()

  return {
    listar: (clienteId: string) => api.get<DocumentoCliente[]>(`/clientes/${clienteId}/documentos`),
    tipos: () => api.get<TipoDocumento[]>('/catalogos/tipos-documento'),
    // El cuerpo es un FormData con tipo_documento_id, archivo y, opcional, observaciones. El folio (numero_referencia) lo genera el backend.
    subir: (clienteId: string, datos: FormData) => api.post<DocumentoCliente>(`/clientes/${clienteId}/documentos`, datos),
    // Revisión parcial: estatus y observaciones (el folio es de solo lectura).
    revisar: (clienteId: string, documentoId: string, datos: Record<string, unknown>) => api.patch<DocumentoCliente>(`/clientes/${clienteId}/documentos/${documentoId}`, datos),
    // Marca el documento como recibido (estatus «si»). Sin cuerpo y repetible: marcar uno ya recibido no cambia nada.
    marcarRecibido: (clienteId: string, documentoId: string) => api.patch<DocumentoCliente>(`/clientes/${clienteId}/documentos/${documentoId}/recibido`),
    // Para la vista previa: el contenido del archivo sin guardarlo.
    obtenerArchivo: (clienteId: string, documento: DocumentoCliente) =>
      api.obtenerArchivo(`/clientes/${clienteId}/documentos/${documento.id}/descargar`, documento.nombre_archivo_original),
    descargar: (clienteId: string, documento: DocumentoCliente) =>
      api.descargar(`/clientes/${clienteId}/documentos/${documento.id}/descargar`, documento.nombre_archivo_original),
  }
}
