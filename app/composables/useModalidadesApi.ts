import { useGestionApi } from "~/composables/useGestionApi";
import type {
  ActualizarModalidad,
  CatalogosModalidades,
  DetalleClienteBackend,
  DetalleModalidadBackend,
  DocumentoBackend,
  RespuestaClientes,
  SeguimientoBackend,
} from "~/types/modalidades-api";
import { modalidadBackend } from "~/utils/modalidades-api";
import type { ModalidadId } from "~/types/modalidades";

// La API unificada incluye el prefijo /api, igual que el resto de Gesti�n.
const BASE = "/gestion/modalidades";
export function useModalidadesApi() {
  const api = useGestionApi();
  const docBase = (
    clienteId: string,
    modalidad: ModalidadId,
    documentoId?: string,
  ) =>
    `${BASE}/clientes/${encodeURIComponent(clienteId)}/modalidades/${modalidadBackend[modalidad]}/documentos${documentoId ? `/${encodeURIComponent(documentoId)}` : ""}`;
  return {
    clientes: (query: {
      page: number;
      limit: number;
      q?: string;
      modalidad?: string;
      combinacion?: string;
      estatus_id?: number;
      fecha_desde?: string;
      fecha_hasta?: string;
    }) => api.get<RespuestaClientes>(`${BASE}/clientes`, { query }),
    catalogos: () => api.get<CatalogosModalidades>(`${BASE}/catalogos`),
    cliente: (id: string) =>
      api.get<DetalleClienteBackend>(
        `${BASE}/clientes/${encodeURIComponent(id)}`,
      ),
    modalidad: (id: string, modalidad: ModalidadId) =>
      api.get<DetalleModalidadBackend>(
        `${BASE}/clientes/${encodeURIComponent(id)}/modalidades/${modalidadBackend[modalidad]}`,
      ),
    actualizar: (
      id: string,
      modalidad: ModalidadId,
      cambios: ActualizarModalidad,
    ) =>
      api.patch<SeguimientoBackend>(
        `${BASE}/clientes/${encodeURIComponent(id)}/modalidades/${modalidadBackend[modalidad]}`,
        cambios,
      ),
    documentos: (clienteId: string, modalidad: ModalidadId) =>
      api.get<DocumentoBackend[]>(docBase(clienteId, modalidad)),
    subirDocumento: (
      clienteId: string,
      modalidad: ModalidadId,
      datos: FormData,
    ) => api.post<DocumentoBackend>(docBase(clienteId, modalidad), datos),
    editarDocumento: (
      clienteId: string,
      modalidad: ModalidadId,
      documentoId: string,
      data: FormData,
    ) =>
      api.patch<DocumentoBackend>(
        docBase(clienteId, modalidad, documentoId),
        data,
      ),
    obtenerDocumento: (
      clienteId: string,
      modalidad: ModalidadId,
      documentoId: string,
      nombre: string,
    ) =>
      api.obtenerArchivo(
        `${docBase(clienteId, modalidad, documentoId)}/visualizar`,
        nombre || "documento",
      ),
    descargarDocumento: (
      clienteId: string,
      modalidad: ModalidadId,
      documentoId: string,
      nombre: string,
    ) =>
      api.descargar(
        `${docBase(clienteId, modalidad, documentoId)}/descargar`,
        nombre || "documento",
      ),
    eliminarDocumento: async (
      clienteId: string,
      modalidad: ModalidadId,
      documentoId: string,
    ): Promise<void> => {
      await api.delete<unknown>(docBase(clienteId, modalidad, documentoId));
    },
  };
}
