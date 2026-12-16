import { useGestionApi } from '~/composables/useGestionApi'
import { useSessionStore } from '~/stores/session'
import { ApiError } from '~/utils/api-error'
import type { AvisoServicio, CatalogosServicio, ClienteServicio, CrearAlertaServicio, DetalleSolicitudServicio, DocumentoServicio, NuevaAlertaServicio, PaginaServicio, SolicitudServicio, VinculoDocumentoServicio } from '~/types/servicios-complementarios'

const BASE = '/gestion/servicios-complementarios'
const solicitud = (id: string) => `${BASE}/solicitudes/${encodeURIComponent(id)}`
const documento = (id: string, documentoId: string) => `${solicitud(id)}/documentos/${encodeURIComponent(documentoId)}`

export function useServiciosComplementariosApi() {
  const api = useGestionApi()
  const sesion = useSessionStore()
  const config = useRuntimeConfig()

  // El transporte compartido no admite cuerpo en DELETE; esta ruta requiere confirmar: true.
  async function eliminarDocumento(id: string, documentoId: string): Promise<void> {
    if (sesion.token && !sesion.verificarVigencia()) throw new ApiError(401, 'La sesión venció.')
    try {
      await $fetch<unknown>(`${documento(id, documentoId)}/eliminar`, {
        baseURL: config.public.apiBase,
        method: 'DELETE',
        headers: sesion.token ? { Authorization: `Bearer ${sesion.token}` } : {},
        body: { confirmar: true },
        retry: 0,
      })
    }
    catch (error) {
      const respuesta = error as { response?: { status?: number, _data?: { message?: string | string[] } } }
      const status = respuesta.response?.status ?? 0
      const mensaje = respuesta.response?._data?.message
      throw new ApiError(status, Array.isArray(mensaje) ? mensaje.join('; ') : mensaje ?? (status ? `Error ${status}` : 'No se pudo conectar con Gestión.'))
    }
  }

  return {
    catalogos: () => api.get<CatalogosServicio>(`${BASE}/catalogos`),
    clientesDisponibles: (query: { page: number, limit: number, q?: string }) => api.get<PaginaServicio<ClienteServicio>>(`${BASE}/clientes-disponibles`, { query }),
    solicitudes: (query: { page: number, limit: number, q?: string, servicio_id?: number, estatus_id?: number }) => api.get<PaginaServicio<SolicitudServicio>>(`${BASE}/solicitudes`, { query }),
    crear: (body: { cliente_id: string, servicio_id: number }) => api.post<SolicitudServicio>(`${BASE}/solicitudes`, body),
    crearPersonalizado: (body: { cliente_id: string, nombre: string, descripcion: string }) => api.post<SolicitudServicio>(`${BASE}/solicitudes/servicio-personalizado`, body),
    detalle: (id: string) => api.get<DetalleSolicitudServicio>(solicitud(id)),
    seguimiento: (id: string, body: { estatus_id?: number, accion_a_realizar?: string | null, fecha_compromiso?: string | null, observaciones?: string | null }) => api.patch<SolicitudServicio>(`${solicitud(id)}/seguimiento`, body),
    cambiarServicio: (id: string, servicio_id: number) => api.post<SolicitudServicio>(`${solicitud(id)}/cambio-servicio`, { servicio_id, confirmar: true }),
    baja: (id: string) => api.patch<SolicitudServicio>(`${solicitud(id)}/baja`, { confirmar: true }),
    documentos: (id: string) => api.get<VinculoDocumentoServicio[]>(`${solicitud(id)}/documentos`),
    vincularDocumento: (id: string, documento_id: string) => api.post<{ id: string, servicio_tramite_id: string, documento_id: string, creado_el: string }>(`${solicitud(id)}/documentos`, { documento_id }),
    subirDocumento: (id: string, data: FormData) => api.post<VinculoDocumentoServicio>(`${solicitud(id)}/documentos/subir`, data),
    editarDocumento: (id: string, documentoId: string, data: FormData) => api.patch<DocumentoServicio & { limpieza_archivo_anterior_pendiente?: boolean }>(documento(id, documentoId), data),
    descargarDocumento: (id: string, documentoId: string, nombre: string) => api.descargar(`${documento(id, documentoId)}/descargar`, nombre),
    eliminarDocumento,
    desvincularDocumento: (id: string, documentoId: string) => api.delete<unknown>(documento(id, documentoId)),
    agenda: (id: string) => api.get<AvisoServicio[]>(`${solicitud(id)}/agenda`),
    crearAlerta: (id: string, body: CrearAlertaServicio) => api.post<NuevaAlertaServicio>(`${solicitud(id)}/alertas`, body),
  }
}
