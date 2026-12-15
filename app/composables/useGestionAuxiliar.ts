import { useGestionApi } from '~/composables/useGestionApi'
import { useGestionSessionStore } from '~/stores/gestion-session'
import { useEsperaGestion } from '~/composables/useEsperaGestion'
import { ApiError } from '~/utils/api-error'
import {
  accionesTarea,
  clientesDeAuxiliar,
  consolidarDocumentos,
  contarAsignacionesActivas,
  contarTareasPendientes,
  iniciales,
  nombreCompleto,
  resumirAuxiliares,
} from '~/utils/gestion-auxiliar'
import type {
  AsignacionAuxiliarGestion,
  EnvioDocumentoClienteGestion,
  EtapasClienteAuxiliarGestion,
  EstatusTareaAuxiliar,
  TareaAuxiliarGestion,
  UsuarioAuxiliarGestion,
  AccionRevisionEnvio,
} from '~/types/gestion-auxiliar-api'
import type {
  AuxiliarResumen,
  ClienteAuxiliarAsignado,
  ClienteOpcionAuxiliar,
  DocumentoEnvioAuxiliar,
  FaseAuxiliar,
  OpcionAuxiliar,
} from '~/types/gestion-auxiliar'
import type { ClienteGestionF0 } from '~/types/gestion-documental-api'

type Estado = 'pending' | 'success' | 'error'
type PestanaAuxiliar = 'clientes' | 'tareas' | 'documentos'
type FiltroAuxiliares = 'todos' | 'con-clientes' | 'sin-clientes'

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

function estadoDeError(error: unknown): number {
  return error instanceof ApiError ? error.status : 0
}

export function useGestionAuxiliar() {
  const api = useGestionApi()
  const sesion = useGestionSessionStore()
  const espera = useEsperaGestion()

  const asignaciones = ref<AsignacionAuxiliarGestion[]>([])
  const tareas = ref<TareaAuxiliarGestion[]>([])
  const usuariosAuxiliares = ref<UsuarioAuxiliarGestion[]>([])
  const clientesAsesor = ref<ClienteGestionF0[]>([])
  const auxiliarSeleccionadoId = ref<string | null>(null)
  const busqueda = ref('')
  const filtro = ref<FiltroAuxiliares>('todos')
  const pestana = ref<PestanaAuxiliar>('clientes')

  const estado = ref<Estado>('pending')
  const error = ref<number | null>(null)
  const estadoClientes = ref<Estado>('pending')
  const errorClientes = ref<number | null>(null)
  const estadoDisponibles = ref<Estado>('pending')
  const errorDisponibles = ref<number | null>(null)

  // Se guardan los envíos crudos y la vista se deriva; así la fase y la descripción se
  // actualizan cuando llegan las etapas o las tareas sin repetir las consultas documentales.
  const enviosRaw = ref<EnvioDocumentoClienteGestion[]>([])
  const estadoDocumentos = ref<'idle' | Estado>('idle')
  const errorDocumentos = ref<number | null>(null)
  const documentosParciales = ref<{ clienteId: string, clienteNombre: string }[]>([])
  const fasesPorCliente = ref<Record<string, FaseAuxiliar[]>>({})

  let secuencia = 0
  let secuenciaDocumentos = 0
  let secuenciaFases = 0
  let montado = false
  let temporizadorRecarga: ReturnType<typeof setTimeout> | undefined

  const esAsesor = computed(() => sesion.rol === 'asesor')
  const esAuxiliar = computed(() => sesion.rol === 'auxiliar administrativo')

  const auxiliares = computed<AuxiliarResumen[]>(() => {
    if (esAuxiliar.value) {
      const usuario = sesion.usuario
      if (!usuario) return []
      return [{
        id: usuario.id,
        nombre: nombreCompleto(usuario) || 'Auxiliar sin nombre',
        correo: usuario.correo_electronico,
        iniciales: iniciales(nombreCompleto(usuario)),
        clientes: contarAsignacionesActivas(asignaciones.value, usuario.id),
        tareasPendientes: contarTareasPendientes(tareas.value, usuario.id),
        vinculado: true,
        activo: true,
      }]
    }
    return resumirAuxiliares(usuariosAuxiliares.value, asignaciones.value, tareas.value)
  })

  // "Mis auxiliares" conserva a quienes ya tuvieron una asignación, aunque esté inactiva.
  // Así un auxiliar sin clientes activos sigue visible con sus conteos reales.
  const auxiliaresVisibles = computed(() => esAuxiliar.value
    ? auxiliares.value
    : auxiliares.value.filter(auxiliar => auxiliar.vinculado))

  const auxiliaresFiltrados = computed(() => {
    const texto = busqueda.value.trim().toLocaleLowerCase('es')
    return auxiliaresVisibles.value.filter((auxiliar) => {
      if (texto && !auxiliar.nombre.toLocaleLowerCase('es').includes(texto)) return false
      if (filtro.value === 'con-clientes' && auxiliar.clientes === 0) return false
      if (filtro.value === 'sin-clientes' && auxiliar.clientes > 0) return false
      return true
    })
  })

  const auxiliarSeleccionado = computed<AuxiliarResumen | null>(() =>
    auxiliaresVisibles.value.find(auxiliar => auxiliar.id === auxiliarSeleccionadoId.value) ?? null,
  )

  const asignacionesSeleccionadas = computed(() =>
    asignaciones.value.filter(asignacion => asignacion.auxiliar_id === auxiliarSeleccionadoId.value),
  )

  const clientesSeleccionados = computed<ClienteAuxiliarAsignado[]>(() =>
    clientesDeAuxiliar(asignaciones.value, auxiliarSeleccionadoId.value ?? '', true),
  )

  const clientesActivos = computed(() => clientesSeleccionados.value.filter(cliente => cliente.activo))

  const tareasSeleccionadas = computed(() =>
    tareas.value
      .filter(tarea => tarea.auxiliar_id === auxiliarSeleccionadoId.value)
      .slice()
      .sort((a, b) => new Date(b.creado_en).getTime() - new Date(a.creado_en).getTime()),
  )

  const clientesDisponiblesParaAsignar = computed<ClienteOpcionAuxiliar[]>(() =>
    clientesDisponiblesParaAuxiliar(auxiliarSeleccionadoId.value),
  )

  function clientesDisponiblesParaAuxiliar(auxiliarId: string | null | undefined): ClienteOpcionAuxiliar[] {
    if (!auxiliarId) return []
    const activos = new Set(asignaciones.value
      .filter(asignacion => asignacion.auxiliar_id === auxiliarId && asignacion.activo)
      .map(asignacion => asignacion.cliente_id))
    return clientesAsesor.value
      .filter(cliente => !activos.has(cliente.id))
      .map(cliente => ({ id: cliente.id, nombre: nombreCompleto(cliente) || 'Cliente sin nombre' }))
      .sort((a, b) => a.nombre.localeCompare(b.nombre, 'es', { sensitivity: 'base' }))
  }

  const clientesParaTarea = computed<ClienteOpcionAuxiliar[]>(() =>
    clientesActivos.value.map(cliente => ({ id: cliente.clienteId, nombre: cliente.nombre })),
  )

  const auxiliaresParaVincular = computed<OpcionAuxiliar[]>(() => {
    const base = new Map<string, OpcionAuxiliar>()
    for (const auxiliar of auxiliares.value) base.set(auxiliar.id, { id: auxiliar.id, nombre: auxiliar.nombre })
    for (const usuario of usuariosAuxiliares.value) {
      base.set(usuario.id, { id: usuario.id, nombre: nombreCompleto(usuario) || 'Auxiliar sin nombre' })
    }
    return [...base.values()].sort((a, b) => a.nombre.localeCompare(b.nombre, 'es', { sensitivity: 'base' }))
  })

  // La bandeja solo muestra envíos creados por el auxiliar seleccionado. Los documentos sin
  // tarea también forman parte del historial; el backend decide cuáles ya son finales.
  const documentos = computed<DocumentoEnvioAuxiliar[]>(() => consolidarDocumentos(enviosRaw.value, {
    asignaciones: asignaciones.value,
    tareas: tareas.value,
    fasesPorCliente: fasesPorCliente.value,
    auxiliarId: auxiliarSeleccionadoId.value,
  }))

  function fasesDeCliente(clienteId: string | null | undefined): FaseAuxiliar[] {
    if (!clienteId) return []
    return fasesPorCliente.value[clienteId] ?? []
  }

  function limpiarDocumentos() {
    enviosRaw.value = []
    estadoDocumentos.value = 'idle'
    errorDocumentos.value = null
    documentosParciales.value = []
  }

  function limpiar() {
    asignaciones.value = []
    tareas.value = []
    usuariosAuxiliares.value = []
    clientesAsesor.value = []
    auxiliarSeleccionadoId.value = null
    estado.value = 'pending'
    error.value = null
    estadoClientes.value = 'pending'
    errorClientes.value = null
    estadoDisponibles.value = 'pending'
    errorDisponibles.value = null
    fasesPorCliente.value = {}
    limpiarDocumentos()
  }

  function seleccionarAuxiliar(id: string) {
    if (auxiliarSeleccionadoId.value === id) return
    auxiliarSeleccionadoId.value = id
  }

  async function cargar() {
    if (espera.bloqueado()) {
      estado.value = 'error'
      error.value = 429
      return
    }
    const turno = ++secuencia
    estado.value = 'pending'
    error.value = null
    errorClientes.value = null
    errorDisponibles.value = null
    estadoClientes.value = 'pending'
    estadoDisponibles.value = 'pending'
    limpiarDocumentos()
    secuenciaDocumentos++
    secuenciaFases++

    if (!sesion.token || !sesion.verificarVigencia() || (!esAsesor.value && !esAuxiliar.value)) {
      limpiar()
      error.value = 401
      estado.value = 'error'
      return
    }

    const solicitudes: Promise<unknown>[] = [
      api.get<AsignacionAuxiliarGestion[]>('/gestion/auxiliares/asignaciones'),
      api.get<TareaAuxiliarGestion[]>('/gestion/auxiliares/tareas', esAuxiliar.value && sesion.usuario?.id
        ? { query: { auxiliar_id: sesion.usuario.id } }
        : {}),
    ]
    if (esAsesor.value) {
      solicitudes.push(
        api.get<UsuarioAuxiliarGestion[]>('/gestion/auxiliares/disponibles'),
        api.get<ClienteGestionF0[]>('/ruta/clientes'),
      )
    }
    const resultados = await Promise.allSettled(solicitudes)
    if (turno !== secuencia) return
    const [asignacionesRes, tareasRes, disponiblesRes, clientesRes] = resultados

    if (!asignacionesRes || asignacionesRes.status === 'rejected' || !tareasRes || tareasRes.status === 'rejected') {
      const motivo = (asignacionesRes && asignacionesRes.status === 'rejected' ? asignacionesRes.reason : (tareasRes as PromiseRejectedResult).reason)
      espera.registrar(motivo)
      limpiar()
      error.value = estadoDeError(motivo)
      estado.value = 'error'
      return
    }

    if (!Array.isArray(asignacionesRes.value) || !Array.isArray(tareasRes.value)) {
      limpiar()
      error.value = 0
      estado.value = 'error'
      return
    }

    asignaciones.value = asignacionesRes.value
    tareas.value = tareasRes.value

    if (esAsesor.value && disponiblesRes) {
      if (disponiblesRes.status === 'fulfilled' && Array.isArray(disponiblesRes.value)) {
        usuariosAuxiliares.value = disponiblesRes.value
        estadoDisponibles.value = 'success'
      }
      else {
        usuariosAuxiliares.value = []
        errorDisponibles.value = disponiblesRes.status === 'rejected' ? estadoDeError(disponiblesRes.reason) : 0
        estadoDisponibles.value = 'error'
        if (disponiblesRes.status === 'rejected') espera.registrar(disponiblesRes.reason)
      }
    }

    if (esAsesor.value && clientesRes) {
      if (clientesRes.status === 'fulfilled' && Array.isArray(clientesRes.value)) {
        clientesAsesor.value = clientesRes.value
        estadoClientes.value = 'success'
      }
      else {
        clientesAsesor.value = []
        errorClientes.value = clientesRes.status === 'rejected' ? estadoDeError(clientesRes.reason) : 0
        estadoClientes.value = 'error'
        if (clientesRes.status === 'rejected') espera.registrar(clientesRes.reason)
      }
    }

    if (esAuxiliar.value) {
      estadoDisponibles.value = 'success'
      estadoClientes.value = 'success'
    }

    // Si la selección anterior dejó de existir (por ejemplo, se desactivó la última
    // asignación), se elige el primer auxiliar visible en lugar de mostrar un panel vacío.
    const visibles = auxiliaresVisibles.value
    if (!auxiliarSeleccionadoId.value || !visibles.some(auxiliar => auxiliar.id === auxiliarSeleccionadoId.value)) {
      auxiliarSeleccionadoId.value = visibles[0]?.id ?? null
    }
    estado.value = 'success'
    void cargarFasesSeleccionadas()
    if (pestana.value === 'documentos') void cargarDocumentos()
  }

  async function cargarAuxiliaresDisponibles() {
    if (!esAsesor.value) return
    if (espera.bloqueado()) {
      estadoDisponibles.value = 'error'
      errorDisponibles.value = 429
      return
    }
    estadoDisponibles.value = 'pending'
    try {
      const datos = await api.get<UsuarioAuxiliarGestion[]>('/gestion/auxiliares/disponibles')
      if (!Array.isArray(datos)) throw new Error('Respuesta de auxiliares inválida')
      usuariosAuxiliares.value = datos
      estadoDisponibles.value = 'success'
      errorDisponibles.value = null
    }
    catch (e) {
      espera.registrar(e)
      estadoDisponibles.value = 'error'
      errorDisponibles.value = estadoDeError(e)
    }
  }

  async function cargarClientesAsesor() {
    if (!esAsesor.value) return
    if (espera.bloqueado()) {
      estadoClientes.value = 'error'
      errorClientes.value = 429
      return
    }
    estadoClientes.value = 'pending'
    try {
      const datos = await api.get<ClienteGestionF0[]>('/ruta/clientes')
      if (!Array.isArray(datos)) throw new Error('Respuesta de clientes inválida')
      clientesAsesor.value = datos
      estadoClientes.value = 'success'
      errorClientes.value = null
    }
    catch (e) {
      espera.registrar(e)
      estadoClientes.value = 'error'
      errorClientes.value = estadoDeError(e)
    }
  }

  async function cargarFasesSeleccionadas() {
    const auxiliarId = auxiliarSeleccionadoId.value
    const turno = ++secuenciaFases
    if (!auxiliarId) return
    const clientes = [...new Set(asignaciones.value
      .filter(asignacion => asignacion.auxiliar_id === auxiliarId)
      .map(asignacion => asignacion.cliente_id))]
    if (clientes.length === 0) return
    const resultados = await Promise.allSettled(clientes.map(clienteId =>
      api.get<EtapasClienteAuxiliarGestion>(`/clientes/${clienteId}/etapas`),
    ))
    if (turno !== secuenciaFases) return
    const mapa = { ...fasesPorCliente.value }
    resultados.forEach((resultado, indice) => {
      const clienteId = clientes[indice]!
      if (resultado.status !== 'fulfilled' || !Array.isArray(resultado.value?.etapas)) {
        if (resultado.status === 'rejected') espera.registrar(resultado.reason)
        return
      }
      mapa[clienteId] = resultado.value.etapas
        .filter(etapa => UUID.test(etapa.id) && typeof etapa.nombre === 'string')
        .map(etapa => ({ id: etapa.id, nombre: etapa.nombre, numeroPaso: etapa.numero_paso }))
        .sort((a, b) => a.numeroPaso - b.numeroPaso)
    })
    fasesPorCliente.value = mapa
  }

  async function cargarFasesCliente(clienteId: string): Promise<FaseAuxiliar[]> {
    if (!UUID.test(clienteId)) throw new ApiError(400, 'El cliente no es válido.')
    const existentes = fasesPorCliente.value[clienteId]
    if (existentes) return existentes
    const respuesta = await api.get<EtapasClienteAuxiliarGestion>(`/clientes/${clienteId}/etapas`)
    if (!Array.isArray(respuesta?.etapas)) throw new Error('Respuesta de etapas inválida')
    const fases = respuesta.etapas
      .filter(etapa => UUID.test(etapa.id) && typeof etapa.nombre === 'string')
      .map(etapa => ({ id: etapa.id, nombre: etapa.nombre, numeroPaso: etapa.numero_paso }))
      .sort((a, b) => a.numeroPaso - b.numeroPaso)
    fasesPorCliente.value = { ...fasesPorCliente.value, [clienteId]: fases }
    return fases
  }

  async function cargarDocumentos() {
    const auxiliarId = auxiliarSeleccionadoId.value
    const turno = ++secuenciaDocumentos
    documentosParciales.value = []
    errorDocumentos.value = null
    if (!auxiliarId) {
      enviosRaw.value = []
      estadoDocumentos.value = 'success'
      return
    }
    estadoDocumentos.value = 'pending'
    // Se incluyen las asignaciones inactivas para conservar el historial documental; el
    // auxiliar solo recibe asignaciones activas del backend.
    const clientes = clientesDeAuxiliar(asignaciones.value, auxiliarId, true)
    if (clientes.length === 0) {
      enviosRaw.value = []
      estadoDocumentos.value = 'success'
      return
    }
    const resultados = await Promise.allSettled(clientes.map(cliente =>
      api.get<EnvioDocumentoClienteGestion[]>(`/gestion/documental/clientes/${cliente.clienteId}/envios`),
    ))
    if (turno !== secuenciaDocumentos) return
    const envios: EnvioDocumentoClienteGestion[] = []
    const fallidos: { clienteId: string, clienteNombre: string }[] = []
    let primerError: number | null = null
    resultados.forEach((resultado, indice) => {
      const cliente = clientes[indice]!
      if (resultado.status === 'fulfilled' && Array.isArray(resultado.value)) {
        envios.push(...resultado.value)
      }
      else {
        fallidos.push({ clienteId: cliente.clienteId, clienteNombre: cliente.nombre })
        if (resultado.status === 'rejected') {
          espera.registrar(resultado.reason)
          if (primerError === null) primerError = estadoDeError(resultado.reason)
        }
      }
    })
    enviosRaw.value = envios
    documentosParciales.value = fallidos
    errorDocumentos.value = primerError
    estadoDocumentos.value = fallidos.length === clientes.length && clientes.length > 0 ? 'error' : 'success'
  }

  function registrarOperacion(e: unknown) {
    espera.registrar(e)
    throw e
  }

  async function vincularAuxiliar(payload: { auxiliarId: string, clienteId: string }) {
    if (!esAsesor.value) throw new ApiError(403, 'Solo el asesor puede vincular auxiliares.')
    if (espera.bloqueado()) throw new ApiError(429, 'Se alcanzó el límite de solicitudes.')
    try {
      await api.post('/gestion/auxiliares/asignaciones', {
        cliente_id: payload.clienteId,
        auxiliar_id: payload.auxiliarId,
        activo: true,
      })
      await cargar()
      auxiliarSeleccionadoId.value = payload.auxiliarId
      pestana.value = 'clientes'
    }
    catch (e) {
      registrarOperacion(e)
    }
  }

  async function asignarCliente(clienteId: string) {
    const auxiliarId = auxiliarSeleccionadoId.value
    if (!auxiliarId) throw new ApiError(400, 'Selecciona un auxiliar antes de asignar un cliente.')
    await vincularAuxiliar({ auxiliarId, clienteId })
  }

  async function cambiarActivoAsignacion(asignacionId: string, activo: boolean) {
    if (!esAsesor.value) throw new ApiError(403, 'Solo el asesor puede activar o desactivar asignaciones.')
    if (espera.bloqueado()) throw new ApiError(429, 'Se alcanzó el límite de solicitudes.')
    try {
      await api.patch(`/gestion/auxiliares/asignaciones/${asignacionId}`, { activo })
      await cargar()
    }
    catch (e) {
      registrarOperacion(e)
    }
  }

  async function crearTarea(payload: {
    clienteId: string
    titulo: string
    descripcion: string
    etapaId?: string | null
  }) {
    const auxiliarId = auxiliarSeleccionadoId.value
    if (!auxiliarId) throw new ApiError(400, 'Selecciona un auxiliar antes de crear una tarea.')
    if (!esAsesor.value) throw new ApiError(403, 'Solo el asesor puede crear tareas.')
    if (espera.bloqueado()) throw new ApiError(429, 'Se alcanzó el límite de solicitudes.')
    try {
      await api.post('/gestion/auxiliares/tareas', {
        cliente_id: payload.clienteId,
        auxiliar_id: auxiliarId,
        titulo: payload.titulo.trim(),
        // El backend exige instrucciones no vacías; se conserva el texto visible de la tabla.
        instrucciones: payload.descripcion.trim() || 'Sin descripción',
        ...(payload.etapaId ? { etapa_tramite_id: payload.etapaId } : {}),
      })
      await cargar()
      pestana.value = 'tareas'
    }
    catch (e) {
      registrarOperacion(e)
    }
  }
  async function editarTarea(
    tareaId: string,
    cambios: {
      titulo?: string
      instrucciones?: string
      etapa_tramite_id?: string | null
    },
  ) {
    if (!esAsesor.value) {
      throw new ApiError(403, 'Solo el asesor puede editar tareas.')
    }

    if (espera.bloqueado()) {
      throw new ApiError(429, 'Se alcanzó el límite de solicitudes.')
    }

    const payload = {
      ...(cambios.titulo !== undefined
        ? { titulo: cambios.titulo.trim() }
        : {}),
      ...(cambios.instrucciones !== undefined
        ? { instrucciones: cambios.instrucciones.trim() }
        : {}),
      ...(cambios.etapa_tramite_id !== undefined
        ? { etapa_tramite_id: cambios.etapa_tramite_id }
        : {}),
    }

    if (!Object.keys(payload).length) {
      throw new ApiError(400, 'No hay cambios para guardar.')
    }

    try {
      await api.patch(
        `/gestion/auxiliares/tareas/${tareaId}`,
        payload,
      )

      await cargar()
    }
    catch (e) {
      registrarOperacion(e)
    }
  }

  async function eliminarTarea(tareaId: string) {
    if (!esAsesor.value) {
      throw new ApiError(403, 'Solo el asesor puede eliminar tareas.')
    }

    if (espera.bloqueado()) {
      throw new ApiError(429, 'Se alcanzó el límite de solicitudes.')
    }

    try {
      await api.delete(`/gestion/auxiliares/tareas/${tareaId}`)

      await cargar()
    }
    catch (e) {
      registrarOperacion(e)
    }
  }
  async function cambiarEstadoTarea(tareaId: string, estatus: EstatusTareaAuxiliar) {
    if (!esAsesor.value && !esAuxiliar.value) throw new ApiError(403, 'Rol sin acceso a tareas.')
    if (espera.bloqueado()) throw new ApiError(429, 'Se alcanzó el límite de solicitudes.')
    try {
      await api.patch(`/gestion/auxiliares/tareas/${tareaId}/estado`, { estatus })
      await cargar()
    }
    catch (e) {
      registrarOperacion(e)
    }
  }

  async function revisarEnvio(
    envioId: string,
    resultado: AccionRevisionEnvio,
    comentario?: string,
  ) {
    if (!esAsesor.value) {
      throw new ApiError(403, 'Solo el asesor puede revisar documentos.')
    }

    if (espera.bloqueado()) {
      throw new ApiError(429, 'Se alcanzó el límite de solicitudes.')
    }

    try {
      if (resultado === 'cancelado') {
        await api.patch(
          `/gestion/auxiliares/envios/${envioId}/revision`,
          { resultado: 'cancelado' },
        )
      }
      else if (resultado === 'no_validado') {
        await api.patch(
          `/gestion/auxiliares/envios/${envioId}/revision`,
          {
            resultado: 'no_validado',
            comentario: comentario?.trim() ?? '',
          },
        )
      }
      else {
        await api.patch(
          `/gestion/auxiliares/envios/${envioId}/revision`,
          { resultado: 'validado' },
        )
      }

      await cargar()
    }
    catch (e) {
      registrarOperacion(e)
    }
  }

  async function guardarObservaciones(
    envioId: string,
    comentario: string
  ) {
    if (!esAsesor.value) {
      throw new ApiError(
        403,
        'Solo el asesor puede guardar observaciones.'
      )
    }

    if (espera.bloqueado()) {
      throw new ApiError(
        429,
        'Se alcanzó el límite de solicitudes.'
      )
    }

    try {
      const respuesta = await api.patch<{
        id: string
        comentario: string
      }>(
        `/gestion/auxiliares/envios/${envioId}/observaciones`,
        {
          comentario: comentario.trim(),
        }
      )

      return respuesta
    }
    catch (e) {
      espera.registrar(e)
      throw e
    }
  }

  async function descargarDocumento(versionId: string, nombre: string) {
    if (!UUID.test(versionId)) throw new ApiError(400, 'La versión del documento no es válida.')
    try {
      return await api.descargar(`/gestion/documental/versiones/${versionId}/descargar`, nombre)
    }
    catch (e) {
      registrarOperacion(e)
    }
  }

  function opcionesTarea(tarea: TareaAuxiliarGestion) {
    return accionesTarea(sesion.rol, tarea.estatus)
  }

  
watch(() => [sesion.token, sesion.usuario?.id, sesion.rol], () => {
  secuencia++
  secuenciaDocumentos++
  secuenciaFases++
  limpiar()

  if (temporizadorRecarga !== undefined) {
    clearTimeout(temporizadorRecarga)
    temporizadorRecarga = undefined
  }

  if (montado) {
    temporizadorRecarga = setTimeout(() => {
      temporizadorRecarga = undefined
      if (montado) void cargar()
    }, 0)
  }
}, { flush: 'sync' })


  watch(auxiliarSeleccionadoId, () => {
    limpiarDocumentos()
    void cargarFasesSeleccionadas()
    if (pestana.value === 'documentos') void cargarDocumentos()
  })

  watch(pestana, async (valor) => {
    if (valor === 'documentos' && estadoDocumentos.value !== 'pending') {
      // La tabla muestra la fase de la tarea; se asegura de tener las etapas antes de pintar.
      if (Object.keys(fasesPorCliente.value).length === 0) await cargarFasesSeleccionadas()
      void cargarDocumentos()
    }
    if (valor === 'tareas' && Object.keys(fasesPorCliente.value).length === 0) void cargarFasesSeleccionadas()
  })

  onMounted(() => {
    montado = true
    void cargar()
  })
  

onBeforeUnmount(() => {
  montado = false

  if (temporizadorRecarga !== undefined) {
    clearTimeout(temporizadorRecarga)
    temporizadorRecarga = undefined
  }

  secuencia++
  secuenciaDocumentos++
  secuenciaFases++
})


  return {
    // Estado principal
    asignaciones,
    tareas,
    usuariosAuxiliares,
    clientesAsesor,
    auxiliares,
    auxiliaresVisibles,
    auxiliaresFiltrados,
    auxiliarSeleccionado,
    auxiliarSeleccionadoId,
    busqueda,
    filtro,
    pestana,
    estado,
    error,
    estadoClientes,
    errorClientes,
    estadoDisponibles,
    errorDisponibles,
    esAsesor,
    esAuxiliar,
    // Datos derivados del auxiliar seleccionado
    asignacionesSeleccionadas,
    clientesSeleccionados,
    clientesActivos,
    clientesDisponiblesParaAsignar,
    clientesDisponiblesParaAuxiliar,
    clientesParaTarea,
    tareasSeleccionadas,
    auxiliaresParaVincular,
    // Documentos
    documentos,
    estadoDocumentos,
    errorDocumentos,
    documentosParciales,
    fasesPorCliente,
    // Acciones
    cargar,
    cargarAuxiliaresDisponibles,
    cargarClientesAsesor,
    cargarFasesCliente,
    cargarDocumentos,
    seleccionarAuxiliar,
    vincularAuxiliar,
    asignarCliente,
    cambiarActivoAsignacion,
    crearTarea,
    cambiarEstadoTarea,
    revisarEnvio,
    descargarDocumento,
    opcionesTarea,
    fasesDeCliente,
editarTarea,
eliminarTarea,
    segundosEspera: espera.segundos,
    limiteActivo: espera.bloqueado,
    guardarObservaciones,
  }
}
