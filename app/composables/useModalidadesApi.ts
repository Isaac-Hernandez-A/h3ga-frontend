import { useGestionApi } from "~/composables/useGestionApi";
import type {
  AplicacionBackend,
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
import { ApiError } from "~/utils/api-error";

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
    asignaciones: async (id: string): Promise<AplicacionBackend | null> => {
      const aplicacion = await api.get<AplicacionBackend | null | undefined | "">(
        `${BASE}/clientes/${encodeURIComponent(id)}/modalidades`,
      );
      // Ofetch devuelve una cadena vacía para un HTTP 200 sin contenido y undefined si no hay flujo de cuerpo.
      return aplicacion === "" || aplicacion === undefined ? null : aplicacion;
    },
    modalidad: (id: string, modalidad: ModalidadId) =>
      api.get<DetalleModalidadBackend>(
        `${BASE}/clientes/${encodeURIComponent(id)}/modalidades/${modalidadBackend[modalidad]}`,
      ),
    actualizar: async (
      id: string,
      modalidad: ModalidadId,
      cambios: ActualizarModalidad,
    ) => {
      const { estatus_id, avance_porcentaje, motivo_rechazo, fecha_cita_imss, ultimo_salario_diario_registrado } = cambios;
      if (avance_porcentaje !== undefined && (!Number.isInteger(avance_porcentaje) || avance_porcentaje < 0 || avance_porcentaje > 100)) {
        throw new ApiError(400, "El avance debe ser un entero de 0 a 100.");
      }
      const datos = Object.fromEntries(Object.entries({
        estatus_id, avance_porcentaje, motivo_rechazo, fecha_cita_imss, ultimo_salario_diario_registrado,
      }).filter(([, valor]) => valor !== undefined));
      return api.patch<SeguimientoBackend>(
        `${BASE}/clientes/${encodeURIComponent(id)}/modalidades/${modalidadBackend[modalidad]}`,
        datos,
      );
    },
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
