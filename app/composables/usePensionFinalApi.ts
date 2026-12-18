import { useGestionApi } from '~/composables/useGestionApi'
import type {
  CreateProcesoFinalDocumentoDtoApi,
  ProcesoFinalClienteDetalleApi,
  ProcesoFinalClientesQueryApi,
  ProcesoFinalClientesRespuestaApi,
  ProcesoFinalCobranzaApi,
  ProcesoFinalCompromisoApi,
  ProcesoFinalDatosInstitucionalesApi,
  ProcesoFinalDocumentoApi,
  ProcesoFinalEtapaApi,
  ProcesoFinalIndicadoresApi,
  TipoDocumentoCatalogoApi,
  UpdateProcesoFinalDocumentoDtoApi,
  UpdateProcesoFinalEtapaDtoApi,
  UpsertProcesoFinalDatosInstitucionalesDtoApi,
} from '~/types/pension-final-api'
import { construirFormDataDocumento, construirQueryClientes, construirRutasProcesoFinal } from '~/utils/pension-final-api'

export function usePensionFinalApi() {
  const api = useGestionApi()
  const rutas = construirRutasProcesoFinal()

  return {
    // Clientes e indicadores
    clientes: (params: ProcesoFinalClientesQueryApi = {}) =>
      api.get<ProcesoFinalClientesRespuestaApi>(rutas.clientes(), { query: construirQueryClientes(params) }),

    indicadores: () =>
      api.get<ProcesoFinalIndicadoresApi>(rutas.indicadores()),

    cliente: (clienteId: string) =>
      api.get<ProcesoFinalClienteDetalleApi>(rutas.cliente(clienteId)),

    // Compromisos
    compromisos: () =>
      api.get<ProcesoFinalCompromisoApi[]>(rutas.compromisos()),

    compromisosCliente: (clienteId: string) =>
      api.get<ProcesoFinalCompromisoApi[]>(rutas.compromisosCliente(clienteId)),

    // Seguimiento
    etapa: (clienteId: string, etapaTramiteId: string) =>
      api.get<ProcesoFinalEtapaApi>(rutas.etapa(clienteId, etapaTramiteId)),

    actualizarEtapa: (clienteId: string, etapaTramiteId: string, dto: UpdateProcesoFinalEtapaDtoApi) =>
      api.patch<ProcesoFinalEtapaApi>(rutas.etapa(clienteId, etapaTramiteId), dto),

    // Datos institucionales
    datosInstitucionales: (clienteId: string, etapaTramiteId: string) =>
      api.get<ProcesoFinalDatosInstitucionalesApi | null>(rutas.etapaDatosInstitucionales(clienteId, etapaTramiteId)),

    guardarDatosInstitucionales: (
      clienteId: string,
      etapaTramiteId: string,
      dto: UpsertProcesoFinalDatosInstitucionalesDtoApi,
    ) => api.put<ProcesoFinalDatosInstitucionalesApi>(rutas.etapaDatosInstitucionales(clienteId, etapaTramiteId), dto),

    // Documentos
    documentos: (clienteId: string, etapaTramiteId: string) =>
      api.get<ProcesoFinalDocumentoApi[]>(rutas.etapaDocumentos(clienteId, etapaTramiteId)),

    crearDocumento: (dto: CreateProcesoFinalDocumentoDtoApi, file: File) =>
      api.post<ProcesoFinalDocumentoApi>(rutas.documentos(), construirFormDataDocumento({ ...dto, file })),

    documento: (documentoId: string) =>
      api.get<ProcesoFinalDocumentoApi>(rutas.documento(documentoId)),

    actualizarDocumento: (
      documentoId: string,
      dto: UpdateProcesoFinalDocumentoDtoApi,
      file?: File | null,
    ) => api.patch<ProcesoFinalDocumentoApi>(rutas.documento(documentoId), construirFormDataDocumento({ ...dto, file: file ?? undefined })),

    eliminarDocumento: (documentoId: string) =>
      api.delete<void>(rutas.documento(documentoId)),

    visualizarDocumento: (documentoId: string, nombreSugerido = 'documento') =>
      api.obtenerArchivo(rutas.documentoVisualizar(documentoId), nombreSugerido),

    descargarDocumento: (documentoId: string, nombreSugerido = 'documento') =>
      api.descargar(rutas.documentoDescargar(documentoId), nombreSugerido),

    // Cobranza
    cobranzaFinal: (clienteId: string) =>
      api.get<ProcesoFinalCobranzaApi>(rutas.cobranzaFinal(clienteId)),

    // Catálogo compartido verificado (GET /catalogos/tipos-documento). Útil para selector de documentos.
    tiposDocumento: () =>
      api.get<TipoDocumentoCatalogoApi[]>('/catalogos/tipos-documento'),
  }
}
