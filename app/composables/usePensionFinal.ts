import { ref, watch } from 'vue'
import { usePensionFinalApi } from '~/composables/usePensionFinalApi'
import { adaptarClienteListado, adaptarIndicadores } from '~/utils/pension-final-api'
import type { ClienteListadoUi } from '~/utils/pension-final-api'
import { ApiError } from '~/utils/api-error'
import { clientesFinalMock } from '~/utils/pension-final-mock'
import type { ClienteFinal, FaseId, EstadoFase, DocumentoFinal } from '~/types/pension-final'

export type FiltroFaseListado = 'todos' | 'imss' | 'afore' | 'sar92'
export type OrdenListadoBackend = 'recientes' | 'antiguos'
export type OrdenListadoUi = 'Más recientes' | 'Más antiguos'

// La UI conserva sus opciones y las conecta al parámetro `orden` del backend.
export const ORDEN_LISTADO_OPCIONES = ['Más recientes', 'Más antiguos'] as const
export const ORDEN_UI_A_BACKEND: Record<OrdenListadoUi, OrdenListadoBackend> = {
  'Más recientes': 'recientes',
  'Más antiguos': 'antiguos',
}

export function ordenBackendDesdeUi(valor: string): OrdenListadoBackend {
  return ORDEN_UI_A_BACKEND[valor as OrdenListadoUi] ?? 'recientes'
}



export const FILTRO_FASE_ETAPA_PASO: Record<Exclude<FiltroFaseListado, 'todos'>, number> = {
  imss: 8,
  afore: 9,
  sar92: 10,
}

export interface IndicadoresListadoUi {
  etapasPorIniciar: number
  etapasEnProceso: number
  etapasFinalizadas: number
  etapasRestringidas: number
  etapasConAccionesVencidas: number
  clientesConCompromisosProgramados: number
}

export function mensajeErrorListado(error: unknown): string {
  if (error instanceof ApiError) {
    if (error.status === 401) return 'Tu sesión expiró. Inicia sesión nuevamente.'
    if (error.status === 403) return 'No tienes permiso para consultar Pensión Final.'
    if (error.status === 429) return 'Demasiadas solicitudes. Intenta nuevamente en unos momentos.'
    if (error.status === 0) return 'No se pudo conectar con el servidor.'
    return error.message || 'No se pudo cargar el listado.'
  }
  return 'No se pudo cargar el listado.'
}

export function usePensionFinalListado() {
  const api = usePensionFinalApi()

  const clientes = ref<ClienteListadoUi[]>([])
  const indicadores = ref<IndicadoresListadoUi | null>(null)
  const cargando = ref(false)
  const cargandoIndicadores = ref(false)
  const error = ref<string | null>(null)
  const errorIndicadores = ref<string | null>(null)
  const pagina = ref(1)
  const limit = ref(8)
  const total = ref(0)
  const totalPages = ref(1)
  const busqueda = ref('')
  const busquedaDebounced = ref('')
  const fase = ref<FiltroFaseListado>('todos')
  const orden = ref<OrdenListadoUi>('Más recientes')

  let solicitudListado = 0
  let solicitudIndicadores = 0
  let debounceTimer: ReturnType<typeof setTimeout> | null = null
  let suspendWatch = false

  function setBusqueda(valor: string) {
    busqueda.value = valor
    if (debounceTimer) clearTimeout(debounceTimer)
    debounceTimer = setTimeout(() => {
      busquedaDebounced.value = valor
    }, 350)
  }

  function limpiarFiltros() {
    if (debounceTimer) { clearTimeout(debounceTimer); debounceTimer = null }
    suspendWatch = true
    busqueda.value = ''
    busquedaDebounced.value = ''
    fase.value = 'todos'
    orden.value = 'Más recientes'
    pagina.value = 1
    suspendWatch = false
    void cargarListado()
  }

  async function cargarIndicadores() {
    const actual = ++solicitudIndicadores
    cargandoIndicadores.value = true
    errorIndicadores.value = null
    try {
      const data = await api.indicadores()
      if (actual !== solicitudIndicadores) return
      indicadores.value = adaptarIndicadores(data)
    } catch (e) {
      if (actual !== solicitudIndicadores) return
      indicadores.value = null
      errorIndicadores.value = mensajeErrorListado(e)
    } finally {
      if (actual === solicitudIndicadores) cargandoIndicadores.value = false
    }
  }

  async function cargarListado() {
    const actual = ++solicitudListado
    cargando.value = true
    error.value = null
    try {
      const data = await api.clientes({
        page: pagina.value,
        limit: limit.value,
        q: busquedaDebounced.value.trim() || undefined,
        etapa_paso: fase.value === 'todos' ? undefined : FILTRO_FASE_ETAPA_PASO[fase.value],
        orden: ordenBackendDesdeUi(orden.value),
      })
      if (actual !== solicitudListado) return
      clientes.value = data.data.map(adaptarClienteListado)
      total.value = data.pagination.total
      totalPages.value = Math.max(1, data.pagination.totalPages)
      if (data.pagination.page !== pagina.value) {
        suspendWatch = true
        pagina.value = data.pagination.page
        suspendWatch = false
      }
    } catch (e) {
      if (actual !== solicitudListado) return
      clientes.value = []
      total.value = 0
      totalPages.value = 1
      error.value = mensajeErrorListado(e)
    } finally {
      if (actual === solicitudListado) cargando.value = false
    }
  }

  watch(busquedaDebounced, () => {
    if (suspendWatch) return
    if (pagina.value !== 1) { pagina.value = 1; return }
    void cargarListado()
  })

  watch([fase, orden], () => {
    if (suspendWatch) return
    if (pagina.value !== 1) { pagina.value = 1; return }
    void cargarListado()
  })

  watch(pagina, () => {
    if (suspendWatch) return
    void cargarListado()
  })

  return {
    clientes,
    indicadores,
    cargando,
    cargandoIndicadores,
    error,
    errorIndicadores,
    pagina,
    limit,
    total,
    totalPages,
    busqueda,
    busquedaDebounced,
    fase,
    orden,
    setBusqueda,
    limpiarFiltros,
    cargarIndicadores,
    cargarListado,
  }
}

// Estado de demostración para detalle (mock). Se conserva para no romper [id].vue mientras no se integre.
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
