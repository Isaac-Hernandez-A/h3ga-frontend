import { useGestionApi } from '~/composables/useGestionApi'
import { useGestionSessionStore } from '~/stores/gestion-session'
import { useBackendActivoStore } from '~/stores/backend-activo'
import { ApiError } from '~/utils/api-error'
import { useEsperaGestion } from '~/composables/useEsperaGestion'
import { esTareaPendiente, estadoEtapaVisible } from '~/utils/gestion-etapas'
import type { EtapaGestionVisible } from '~/utils/gestion-etapas'
import type { DatosInstitucionalesGestion, DetalleClienteGestion, DocumentoGestion, EnvioGestion, ExpedienteGestion, TareaGestion } from '~/types/gestion-documental-detalle'
import type { AforeGestion, AsignacionGestion, EtapasClienteGestion, EstatusGestion } from '~/types/gestion-documental-api'



type Estado = 'pending' | 'success' | 'error'
export function useGestionDetalle(id: Ref<string>) {
  const api = useGestionApi()
  const sesion = useGestionSessionStore()
  const backend = useBackendActivoStore()
  const espera = useEsperaGestion()
  const cliente = ref<ExpedienteGestion | null>(null)
  const detalle = ref<DetalleClienteGestion | null>(null)
  const institucional = ref<DatosInstitucionalesGestion | null>(null)
  const documentos = ref<DocumentoGestion[]>([])
  const envios = ref<EnvioGestion[]>([])
  const tareas = ref<TareaGestion[]>([])
  // null = no se pudieron consultar; [] = se consultaron y no hay etapas asignadas al proceso.
  const etapasCliente = ref<EtapaGestionVisible[] | null>(null)
  // Nombres de todas las etapas del cliente, incluso las concluidas o excluidas, para etiquetar
  // las tareas por su fase aunque ya no se muestren como etapa actual.
  const fasesCliente = ref<{ id: string, nombre: string }[]>([])
  const avanceGlobal = ref<number | null>(null)
  const afore = ref<string | null>(null)
  const asesorAsignado = ref<string | null>(null)
  const estado = ref<Estado>('pending')
  const estadoDocumentos = ref<Estado>('pending')
  const estadoTareas = ref<Estado>('pending')
  const estadoDetalle = ref<Estado>('pending')
  const estadoInstitucional = ref<Estado>('pending')
  const estadoEtapas = ref<Estado>('pending')
  const errorDocumentos = ref<number | null>(null)
  const errorTareas = ref<number | null>(null)
  const errorInstitucional = ref<number | null>(null)
  const error = ref<number | null>(null)
const estadoEnvios = ref<Estado>('pending')
const errorEnvios = ref<number | null>(null)

  let secuencia = 0
  let montado = false
  let timer: ReturnType<typeof setTimeout> | undefined
  const esAsesor = computed(() => sesion.rol === 'asesor')
  const esAuxiliar = computed(() => sesion.rol === 'auxiliar administrativo')
  const nombreAsesor = computed(() => esAsesor.value && sesion.usuario ? [sesion.usuario.nombre, sesion.usuario.apellido_paterno, sesion.usuario.apellido_materno].filter(Boolean).join(' ') : asesorAsignado.value)
  // Misma regla que el conteo de la tarjeta del listado.
  const tareasPendientes = computed(() => tareas.value.filter(tarea => esTareaPendiente(tarea.estatus)))

  function limpiar() {
    cliente.value = null
    detalle.value = null
    institucional.value = null
    documentos.value = []
    envios.value = []
    tareas.value = []
    etapasCliente.value = null
    fasesCliente.value = []
    avanceGlobal.value = null
    afore.value = null
    asesorAsignado.value = null
    estado.value = estadoDetalle.value = estadoDocumentos.value = estadoEnvios.value = estadoTareas.value = estadoInstitucional.value = estadoEtapas.value = 'pending'
    error.value = null
    errorDocumentos.value = null
    errorTareas.value = null
    errorInstitucional.value = null
    errorEnvios.value = null
  }

  async function cargar() {
    if (espera.bloqueado()) {
      if (!cliente.value) { error.value = 429; estado.value = 'error' }
      return
    }
    const turno = ++secuencia
    const clienteId = id.value
    limpiar()
    if (backend.activo !== 'gestion' || !sesion.token || !sesion.verificarVigencia()) { error.value = 401; estado.value = 'error'; return }
    if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(clienteId)) { error.value = 404; estado.value = 'error'; return }
    try {
      const principal = await api.get<ExpedienteGestion | null>(`/gestion/documental/clientes/${clienteId}/expediente`)
      if (turno !== secuencia) return
      if (!principal || principal.id !== clienteId) { error.value = 404; estado.value = 'error'; return }
      cliente.value = principal
      estado.value = 'success'
    }
    catch (e) {
      if (turno !== secuencia) return
      espera.registrar(e)
      error.value = e instanceof ApiError ? e.status : 0
      estado.value = 'error'
      return
    }
    let catalogoAfores: AforeGestion[] = []
    const docs = api.get<DocumentoGestion[]>(`/gestion/documental/clientes/${clienteId}/documentos`).then((v) => {
      if (!Array.isArray(v)) throw new Error('Respuesta documental inválida')
      if (turno === secuencia) { documentos.value = v; estadoDocumentos.value = 'success' }
    }).catch((e: unknown) => { if (turno === secuencia) { espera.registrar(e); errorDocumentos.value = e instanceof ApiError ? e.status : 0; estadoDocumentos.value = 'error' } })
    const enviosDocumentales = api.get<EnvioGestion[]>(`/gestion/documental/clientes/${clienteId}/envios`).then((v: EnvioGestion[]) => {
  if (!Array.isArray(v)) throw new Error('Respuesta de envíos documentales inválida')
  if (turno === secuencia) {
    envios.value = v
    estadoEnvios.value = 'success'
  }
}).catch((e: unknown) => {
  if (turno === secuencia) {
    espera.registrar(e)
    errorEnvios.value = e instanceof ApiError ? e.status : 0
    estadoEnvios.value = 'error'
  }
})
      const informacion = api.get<DetalleClienteGestion>(`/ruta/clientes/${clienteId}`).then((v) => {
      if (!v || v.id !== clienteId) throw new Error('Respuesta de cliente inválida')
      if (turno === secuencia) { detalle.value = v; estadoDetalle.value = 'success' }
    }).catch((e: unknown) => { if (turno === secuencia) { espera.registrar(e); estadoDetalle.value = 'error' } })
    const datosInstitucionales = api.get<DatosInstitucionalesGestion>(`/gestion/documental/clientes/${clienteId}/datos-institucionales`).then((v) => {
      if (!v || v.cliente_id !== clienteId) throw new Error('Respuesta institucional inválida')
      if (turno === secuencia) { institucional.value = v; estadoInstitucional.value = 'success' }
    }).catch((e: unknown) => { if (turno === secuencia) { espera.registrar(e); errorInstitucional.value = e instanceof ApiError ? e.status : 0; estadoInstitucional.value = 'error' } })
    const afores = api.get<AforeGestion[]>('/catalogos/afores').then((v) => {
      if (turno === secuencia && Array.isArray(v)) catalogoAfores = v
    }).catch((e: unknown) => { if (turno === secuencia) espera.registrar(e) })
    // Las etapas ya incluyen el nombre del catálogo; el estatus solo aporta su categoría.
    const etapas = Promise.all([
      api.get<EtapasClienteGestion>(`/clientes/${clienteId}/etapas`),
      api.get<EstatusGestion[]>('/catalogos/estatus'),
    ]).then(([respuesta, estatus]) => {
      if (turno !== secuencia) return
      if (!respuesta || !Array.isArray(respuesta.etapas) || !Array.isArray(estatus)) throw new Error('Respuesta de etapas inválida')
      const categorias = new Map(estatus.map(e => [e.id, e.categoria]))
      fasesCliente.value = respuesta.etapas.map(e => ({ id: e.id, nombre: e.nombre }))
      etapasCliente.value = respuesta.etapas
        .flatMap((etapa) => {
          const estado = estadoEtapaVisible(categorias.get(etapa.estatus_id))
          if (!estado) return []
          return [{ id: etapa.id, numero_paso: etapa.numero_paso, nombre: etapa.nombre, estado }]
        })
        .sort((a, b) => a.numero_paso - b.numero_paso)
      avanceGlobal.value = typeof respuesta.avance_global === 'number' ? respuesta.avance_global : null
      estadoEtapas.value = 'success'
    }).catch((e: unknown) => { if (turno === secuencia) { espera.registrar(e); etapasCliente.value = null; estadoEtapas.value = 'error' } })
    // El expediente y el F0 solo traen asesor_id; para el auxiliar su nombre se resuelve con la asignación.
    const asignacion = esAuxiliar.value
      ? api.get<AsignacionGestion[]>('/gestion/auxiliares/asignaciones').then((v) => {
        if (turno !== secuencia) return
        if (!Array.isArray(v)) throw new Error('Respuesta de asignaciones inválida')
        const asesor = v.find(a => a.clientes?.id === clienteId)?.clientes?.asesor
        asesorAsignado.value = asesor ? [asesor.nombre, asesor.apellido_paterno, asesor.apellido_materno].filter(Boolean).join(' ') : null
      }).catch((e: unknown) => { if (turno === secuencia) espera.registrar(e) })
      : Promise.resolve()
    // El cliente limita ambos roles; el auxiliar envía también su propio ID para solicitar solo
    // sus tareas dentro de ese cliente. El filtrado local se conserva como defensa de pertenencia.
    const consultaTareas: Record<string, string> = { cliente_id: clienteId }
    if (esAuxiliar.value && sesion.usuario?.id) consultaTareas.auxiliar_id = sesion.usuario.id
    const consulta = esAuxiliar.value && !sesion.usuario?.id
      ? Promise.reject(new ApiError(403, 'No se pudo identificar al auxiliar para consultar sus tareas.'))
      : api.get<TareaGestion[]>('/gestion/auxiliares/tareas', { query: consultaTareas })
    const pendientes = consulta.then((v) => {
      if (!Array.isArray(v)) throw new Error('Respuesta de tareas inválida')
      if (turno === secuencia) {
        tareas.value = v.filter(t => t.cliente_id === clienteId && (!esAuxiliar.value || t.auxiliar_id === sesion.usuario?.id))
        estadoTareas.value = 'success'
      }
    }).catch((e: unknown) => { if (turno === secuencia) { espera.registrar(e); errorTareas.value = e instanceof ApiError ? e.status : 0; estadoTareas.value = 'error' } })
    await Promise.all([docs, enviosDocumentales, informacion, datosInstitucionales, afores, etapas, asignacion, pendientes])
    if (turno !== secuencia) return
    const aforeId = detalle.value?.afore_id
    afore.value = aforeId == null ? null : catalogoAfores.find(a => a.id === aforeId)?.nombre ?? null
  }

  watch(() => [id.value, backend.activo, sesion.token, sesion.usuario?.id, sesion.rol], () => {
    secuencia++
    limpiar()
    clearTimeout(timer)
    if (montado) timer = setTimeout(() => {
      if (espera.bloqueado()) { error.value = 429; estado.value = 'error' }
      else void cargar()
    }, 0)
  }, { flush: 'sync' })
  onMounted(() => { montado = true; void cargar() })
  onBeforeUnmount(() => { montado = false; secuencia++; clearTimeout(timer) })
  return { cliente, detalle, institucional, documentos, tareas, tareasPendientes, etapasCliente, fasesCliente, avanceGlobal, afore, estado, estadoDetalle, estadoInstitucional, estadoDocumentos, estadoTareas, estadoEtapas, error, errorDocumentos, errorInstitucional, errorTareas, esAsesor, esAuxiliar, nombreAsesor, cargar, api, segundosEspera: espera.segundos, registrarLimite: espera.registrar, limiteActivo: espera.bloqueado, envios, estadoEnvios, errorEnvios }
}
