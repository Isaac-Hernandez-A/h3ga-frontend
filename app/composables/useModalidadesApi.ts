
import { useGestionApi } from '~/composables/useGestionApi'
import type { CatalogosModalidades, DetalleClienteBackend, DetalleModalidadBackend, RespuestaClientes } from '~/types/modalidades-api'
import { modalidadBackend } from '~/utils/modalidades-api'
import type { ModalidadId } from '~/types/modalidades'

// La API unificada incluye el prefijo /api, igual que el resto de Gestión.
const BASE = '/gestion/modalidades'
export function useModalidadesApi() {
  const api = useGestionApi()
  return {
    clientes: (query: { page: number, limit: number, q?: string, modalidad?: string, combinacion?: string, estatus_id?: number, fecha_desde?: string, fecha_hasta?: string }) => api.get<RespuestaClientes>(`${BASE}/clientes`, { query }),
    catalogos: () => api.get<CatalogosModalidades>(`${BASE}/catalogos`),
    cliente: (id: string) => api.get<DetalleClienteBackend>(`${BASE}/clientes/${encodeURIComponent(id)}`),
    modalidad: (id: string, modalidad: ModalidadId) => api.get<DetalleModalidadBackend>(`${BASE}/clientes/${encodeURIComponent(id)}/modalidades/${modalidadBackend[modalidad]}`),
  }
}
