import { ApiError } from '~/utils/api-error'
import { normalizarTexto } from '~/utils/texto'
import { formatearFechaCorta } from '~/utils/fechas'
import type { ClienteDocumental } from '~/types/gestion-documental'
import type { TareaGestion } from '~/types/gestion-documental-detalle'
import type {
  AforeGestion,
  AsignacionGestion,
  ClienteGestionF0,
  DashboardGestion,
  EstatusGestion,
} from '~/types/gestion-documental-api'
import { esEstatusActivo, esTareaPendiente } from '~/utils/gestion-etapas'
import { useGestionSessionStore } from '~/stores/gestion-session'
import { useGestionApi } from '~/composables/useGestionApi'
import { useEsperaGestion } from '~/composables/useEsperaGestion'

const POR_PAGINA = 20

export function useGestionDocumental() {
  const api = useGestionApi()
  const sesion = useGestionSessionStore()
  const espera = useEsperaGestion()
  // Lista completa del alcance; la paginación y los filtros se aplican en el cliente.
  const registros = ref<ClienteDocumental[]>([])
  const clientes = ref<ClienteDocumental[]>([])
  const busqueda = ref('')
  const aforeId = ref('')
  const fechaDesde = ref('')
  const fechaHasta = ref('')
  // Nombre de una etapa real con trabajo activo; cadena vacía = todas.
  const etapaSeleccionada = ref('')
  const afores = ref<AforeGestion[]>([])
  const estadoAfores = ref<'pending' | 'success' | 'error'>('pending')
  const estadoEtapas = ref<'pending' | 'success' | 'error'>('pending')
  let secuenciaAfores = 0
  const fechaValida = (valor: string) => {
    if (!valor) return true
    if (!/^\d{4}-\d{2}-\d{2}$/.test(valor)) return false
    const fecha = new Date(`${valor}T00:00:00Z`)
    return !Number.isNaN(fecha.getTime()) && fecha.toISOString().slice(0, 10) === valor
  }
  const rangoInvalido = computed(() => !fechaValida(fechaDesde.value) || !fechaValida(fechaHasta.value) || !!(fechaDesde.value && fechaHasta.value && fechaDesde.value > fechaHasta.value))
  const pagina = ref(1)
  const total = ref(0)
  const totalPaginas = ref(0)
  const estado = ref<'pending' | 'success' | 'error'>('pending')
  const error = ref<'sesion' | 'permiso' | 'limite' | 'conexion' | 'general' | 'rango' | null>(null)
  const cargado = ref(false)
  let secuencia = 0
  let montado = false
  let temporizadorRecarga: ReturnType<typeof setTimeout> | undefined

  const esAuxiliar = computed(() => sesion.rol === 'auxiliar administrativo')
  // Solo las etapas que realmente tienen trabajo activo en algún cliente del alcance; se ordenan
  // por número de paso para conservar el orden real del catálogo.
  const etapasFiltro = computed(() => {
    const activas = new Map<number, string>()
    for (const cliente of registros.value) {
      if (!cliente.etapasActivas || !cliente.pasosActivos) continue
      cliente.pasosActivos.forEach((paso, indice) => {
        if (!activas.has(paso)) activas.set(paso, cliente.etapasActivas![indice] ?? `Etapa ${paso}`)
      })
    }
    return [...activas.entries()].sort(([a], [b]) => a - b).map(([, nombre]) => nombre)
  })
  const puedeFiltrarEtapas = computed(() => !esAuxiliar.value && estadoEtapas.value === 'success' && etapasFiltro.value.length > 0)
  const nombreAsesor = computed(() => sesion.usuario ? [sesion.usuario.nombre, sesion.usuario.apellido_paterno, sesion.usuario.apellido_materno].filter(Boolean).join(' ') : null)
  const nombreCompleto = (c: { nombre: string, apellido_paterno: string, apellido_materno?: string | null }) => [c.nombre, c.apellido_paterno, c.apellido_materno].filter(Boolean).join(' ').trim() || null

  function limpiarDatos() {
    registros.value = []
    clientes.value = []
    total.value = 0
    totalPaginas.value = 0
    cargado.value = false
  }

  function aplicarFiltros() {
    if (rangoInvalido.value) {
      total.value = 0
      totalPaginas.value = 0
      clientes.value = []
      pagina.value = 1
      if (cargado.value) { error.value = 'rango'; estado.value = 'error' }
      return
    }
    if (error.value === 'rango') {
      error.value = null
      if (cargado.value) estado.value = 'success'
    }
    const texto = normalizarTexto(busqueda.value.trim())
    const filtrados = registros.value.filter((c) => {
      if (texto && !normalizarTexto(c.nombre ?? '').includes(texto)) return false
      if (aforeId.value && String(c.aforeId ?? '') !== aforeId.value) return false
      const ingreso = c.fechaIngresoISO ?? null
      if (fechaDesde.value && (!ingreso || ingreso < fechaDesde.value)) return false
      if (fechaHasta.value && (!ingreso || ingreso > fechaHasta.value)) return false
      if (etapaSeleccionada.value && !(c.etapasActivas ?? []).includes(etapaSeleccionada.value)) return false
      return true
    })
    total.value = filtrados.length
    totalPaginas.value = Math.ceil(total.value / POR_PAGINA)
    pagina.value = Math.min(Math.max(1, pagina.value), totalPaginas.value || 1)
    clientes.value = filtrados.slice((pagina.value - 1) * POR_PAGINA, pagina.value * POR_PAGINA)
  }

  function mapearF0(c: ClienteGestionF0): ClienteDocumental {
    return {
      id: c.id,
      nombre: nombreCompleto(c),
      // El asesor solo ve clientes propios; el auxiliar recibe el asesor desde su asignación.
      asesor: esAuxiliar.value ? null : nombreAsesor.value,
      asesorId: c.asesor_id ?? null,
      aforeId: c.afore_id ?? null,
      afore: null,
      fechaIngreso: c.fecha_ingreso ? formatearFechaCorta(c.fecha_ingreso) : null,
      fechaIngresoISO: c.fecha_ingreso ? c.fecha_ingreso.slice(0, 10) : null,
      // Se completan al consultar las etapas; null = no se pudieron obtener.
      etapasActivas: null,
      pasosActivos: null,
      contacto: { telefono: c.telefono ?? null, correo: c.correo_electronico ?? null, whatsapp: null },
      // No existe un conteo masivo de documentos pendientes en el backend.
      documentosPendientes: null,
    }
  }

  // La asignación agrega el asesor y el nombre de la AFORE, que el F0 no incluye.
  function enriquecerConAsignacion(cliente: ClienteDocumental, asignacion: AsignacionGestion | undefined): ClienteDocumental {
    const c = asignacion?.clientes
    if (!c) return cliente
    return {
      ...cliente,
      asesor: c.asesor ? nombreCompleto(c.asesor) : cliente.asesor,
      asesorId: c.asesor_id ?? cliente.asesorId ?? null,
      aforeId: cliente.aforeId ?? c.afore_id ?? null,
      afore: c.afore?.nombre ?? cliente.afore,
    }
  }

  // Etapas del asesor en una sola lectura: /gestion/dashboard incluye el avance por cliente y el
  // catálogo de nombres. El auxiliar no recibe avance_por_cliente, así que sus etapas quedan nulas.
  async function cargarEtapas(turno: number) {
    if (esAuxiliar.value) { estadoEtapas.value = 'success'; return }
    estadoEtapas.value = 'pending'
    try {
      const [dashboard, estatus] = await Promise.all([
        api.get<DashboardGestion>('/gestion/dashboard'),
        api.get<EstatusGestion[]>('/catalogos/estatus'),
      ])
      if (turno !== secuencia) return
      if (!dashboard || !Array.isArray(dashboard.clientes_por_etapa) || !Array.isArray(dashboard.avance_por_cliente)) throw new Error('Respuesta de etapas inválida')
      if (!Array.isArray(estatus)) throw new Error('Catálogo de estatus inválido')
      const nombres = new Map(dashboard.clientes_por_etapa.map(e => [e.numero_paso, e.nombre]))
      const categorias = new Map(estatus.map(e => [e.id, e.categoria]))
      const avance = new Map(dashboard.avance_por_cliente.map(a => [a.cliente_id, a]))
      registros.value = registros.value.map((cliente) => {
        const etapas = avance.get(cliente.id)?.etapas
        // Si el cliente no aparece en el avance, su estado es desconocido (null). Si aparece con
        // una lista vacía o sin etapas activas, la respuesta es conocida: no tiene etapas vigentes.
        if (!etapas) return cliente
        const pasos = [...new Set(etapas
          .filter(e => e.estatus_id !== null && esEstatusActivo(categorias.get(e.estatus_id)))
          .map(e => e.numero_paso))].sort((a, b) => a - b)
        return {
          ...cliente,
          pasosActivos: pasos,
          etapasActivas: pasos.map(paso => nombres.get(paso) ?? `Etapa ${paso}`),
        }
      })
      estadoEtapas.value = 'success'
    }
    catch (e) {
      if (turno !== secuencia) return
      espera.registrar(e)
      estadoEtapas.value = 'error'
    }
  }

  // El conteo de "Tareas pendientes" sale de la misma fuente y del mismo criterio que la sección
  // "Documentos pendientes por recabar" del detalle. Una sola lectura para todos los clientes.
  async function cargarTareas(turno: number) {
    try {
      const tareas = await api.get<TareaGestion[]>('/gestion/auxiliares/tareas')
      if (turno !== secuencia) return
      if (!Array.isArray(tareas)) throw new Error('Respuesta de tareas inválida')
      const conteos = new Map<string, number>()
      for (const tarea of tareas) {
        if (!tarea || typeof tarea.cliente_id !== 'string' || !esTareaPendiente(tarea.estatus)) continue
        conteos.set(tarea.cliente_id, (conteos.get(tarea.cliente_id) ?? 0) + 1)
      }
      registros.value = registros.value.map(cliente => ({
        ...cliente,
        documentosPendientes: conteos.get(cliente.id) ?? 0,
      }))
    }
    catch (e) {
      if (turno !== secuencia) return
      espera.registrar(e)
      // Deja null: la consulta no se completó y no debe confundirse con cero tareas.
    }
  }

  async function cargarAfores() {
    const turno = ++secuenciaAfores
    afores.value = []
    estadoAfores.value = 'pending'
if (!sesion.token || !sesion.verificarVigencia() || espera.bloqueado()) { estadoAfores.value = 'error'; return }
    try {
      const datos = await api.get<AforeGestion[]>('/catalogos/afores')
      if (turno !== secuenciaAfores) return
      if (!Array.isArray(datos) || !datos.every(a => Number.isInteger(a.id) && a.id > 0 && typeof a.nombre === 'string')) throw new Error('Catálogo inválido')
      afores.value = datos
      estadoAfores.value = 'success'
    }
    catch (e) {
      if (turno !== secuenciaAfores) return
      espera.registrar(e)
      estadoAfores.value = 'error'
    }
  }

  async function cargar() {
    if (rangoInvalido.value) { error.value = 'rango'; estado.value = 'error'; return }
    if (espera.bloqueado()) { estado.value = 'error'; error.value = 'limite'; return }
    const turno = ++secuencia
    estado.value = 'pending'
    error.value = null
    registros.value = []
    clientes.value = []
    total.value = 0
    totalPaginas.value = 0
    pagina.value = 1
    estadoEtapas.value = 'pending'
    if (!sesion.token || !sesion.verificarVigencia()) {
      limpiarDatos()
      error.value = 'sesion'
      estado.value = 'error'
      return
    }
    const tokenConsulta = sesion.token
    try {
      if (sesion.rol === 'asesor') {
        const datos = await api.get<ClienteGestionF0[]>('/ruta/clientes')
        if (turno !== secuencia) return
        if (!Array.isArray(datos)) throw new Error('Respuesta de clientes inválida')
        registros.value = datos.map(mapearF0)
        await Promise.all([cargarEtapas(turno), cargarTareas(turno)])
      }
      else if (sesion.rol === 'auxiliar administrativo') {
        // El F0 autorizado aporta contacto, fecha y AFORE; la asignación agrega el asesor.
        const [f0, asignaciones] = await Promise.allSettled([
          api.get<ClienteGestionF0[]>('/ruta/clientes'),
          api.get<AsignacionGestion[]>('/gestion/auxiliares/asignaciones'),
        ])
        if (turno !== secuencia) return
        if (f0.status === 'rejected') throw f0.reason
        if (!Array.isArray(f0.value)) throw new Error('Respuesta de clientes inválida')
        let porCliente = new Map<string, AsignacionGestion>()
        if (asignaciones.status === 'fulfilled') {
          if (!Array.isArray(asignaciones.value)) throw new Error('Respuesta de asignaciones inválida')
          porCliente = new Map()
          for (const asignacion of asignaciones.value) {
            const clienteId = asignacion?.clientes?.id
            if (clienteId) porCliente.set(clienteId, asignacion)
          }
        }
        else espera.registrar(asignaciones.reason)
        registros.value = f0.value.map(cliente => enriquecerConAsignacion(mapearF0(cliente), porCliente.get(cliente.id)))
        estadoEtapas.value = 'success'
        await cargarTareas(turno)
      }
      else throw new ApiError(403, 'Rol sin acceso')
      if (turno !== secuencia) return
      cargado.value = true
      estado.value = 'success'
      aplicarFiltros()
    }
    catch (e) {
      if (turno !== secuencia) {
        // Una respuesta tardía no puede reemplazar resultados, pero un 429 de la misma
        // sesión sigue describiendo el límite de este listado.
        if (sesion.token === tokenConsulta && espera.registrar(e)) {
          secuencia++
          limpiarDatos()
          error.value = 'limite'
          estado.value = 'error'
        }
        return
      }
      espera.registrar(e)
      limpiarDatos()
      error.value = e instanceof ApiError ? ({ 401: 'sesion', 403: 'permiso', 429: 'limite', 0: 'conexion' } as const)[e.status as 0 | 401 | 403 | 429] ?? 'general' : 'general'
      estado.value = 'error'
    }
  }

  
watch(() => [sesion.token, sesion.usuario?.id, sesion.rol], () => {
  secuencia++
  limpiarDatos()
  secuenciaAfores++
  afores.value = []
  pagina.value = 1
  etapaSeleccionada.value = ''

  if (temporizadorRecarga !== undefined) {
    clearTimeout(temporizadorRecarga)
    temporizadorRecarga = undefined
  }

  if (montado) {
    temporizadorRecarga = setTimeout(() => {
      temporizadorRecarga = undefined

      if (montado) {
        void cargar()
        void cargarAfores()
      }
    }, 0)
  }
}, { flush: 'sync' })


  watch([busqueda, aforeId, fechaDesde, fechaHasta, etapaSeleccionada], () => {
    pagina.value = 1
    aplicarFiltros()
  }, { flush: 'sync' })

  // Si una recarga deja de ofrecer la etapa elegida, vuelve a "Todas" en lugar de ocultar todo.
  watch(etapasFiltro, (etapas) => {
    if (estadoEtapas.value === 'success' && etapaSeleccionada.value && !etapas.includes(etapaSeleccionada.value)) etapaSeleccionada.value = ''
  })

  function cambiarPagina(nueva: number) {
    if (nueva < 1 || nueva > totalPaginas.value || nueva === pagina.value) return
    pagina.value = nueva
    aplicarFiltros()
  }

  onMounted(() => { montado = true; void cargar(); void cargarAfores() })
  
  onBeforeUnmount(() => {
  montado = false

  if (temporizadorRecarga !== undefined) {
    clearTimeout(temporizadorRecarga)
    temporizadorRecarga = undefined
  }

  secuencia++
  secuenciaAfores++
})


  return {
    clientes,
    busqueda,
    aforeId,
    fechaDesde,
    fechaHasta,
    etapaSeleccionada,
    etapasFiltro,
    afores,
    estadoAfores,
    estadoEtapas,
    puedeFiltrarEtapas,
    cargarAfores,
    rangoInvalido,
    pagina,
    total,
    totalPaginas,
    estado,
    error,
    esAuxiliar,
    cargar,
    cambiarPagina,
    segundosEspera: espera.segundos,
  }
}
