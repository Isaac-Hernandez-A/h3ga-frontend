import type { ConsultaFormatos, DependenciaFormato, EstadoCatalogo, FormatoInstitucional, OrdenFormato, TipoFormato } from '~/types/formato-institucional'
import { presentarFormato } from '~/utils/formatos-presentacion'
import { mensajeErrorFormatos } from '~/utils/formatos-error'
import { useFormatosApi } from '~/composables/useFormatosApi'

export function useCatalogoFormatos(biblioteca: boolean) {
  const api = useFormatosApi()
  const estado = ref<EstadoCatalogo>('loading')
  const error = ref('')
  const errorMas = ref('')
  const cargandoMas = ref(false)
  const registros = ref<FormatoInstitucional[]>([])
  const total = ref(0)
  const totalPaginas = ref(0)
  const pagina = ref(1)
  const porPagina = 8
  const busqueda = ref('')
  const tipo = ref<TipoFormato | ''>('')
  const orden = ref<OrdenFormato>('recientes')
  const desde = ref('')
  const hasta = ref('')
  const soloNuevos = ref(false)
  const dependenciaId = ref<number | null>(null)
  const dependencias = ref<DependenciaFormato[]>([])
  const estadoDependencias = ref<EstadoCatalogo>('loading')
  const errorDependencias = ref('')
  const conteos = ref<Record<TipoFormato | 'todos', number>>({ todos: 0, pdf: 0, word: 0, enlace: 0 })
  let secuencia = 0
  let temporizador: ReturnType<typeof setTimeout> | null = null

  function query(paginaSolicitada = pagina.value, tipoSolicitado = tipo.value): ConsultaFormatos {
    return {
      buscar: busqueda.value.trim() || undefined,
      tipo: tipoSolicitado || undefined,
      dependencia_id: dependenciaId.value ?? undefined,
      desde: desde.value || undefined,
      hasta: hasta.value || undefined,
      orden: orden.value,
      nuevos: biblioteca && soloNuevos.value ? true : undefined,
      pagina: paginaSolicitada,
      limite: porPagina,
    }
  }

  async function cargar(agregar = false) {
    if (temporizador) clearTimeout(temporizador)
    const turno = ++secuencia
    if (desde.value && hasta.value && desde.value > hasta.value) {
      estado.value = 'error'
      error.value = 'La fecha inicial no puede ser posterior a la final.'
      registros.value = []
      total.value = 0
      totalPaginas.value = 0
      return
    }
    if (agregar) { cargandoMas.value = true; errorMas.value = '' }
    else { cargandoMas.value = false; estado.value = 'loading'; error.value = ''; if (biblioteca) conteos.value = { todos: 0, pdf: 0, word: 0, enlace: 0 } }
    if (!agregar) registros.value = []
    try {
      const respuesta = await (biblioteca ? api.biblioteca(query()) : api.listar(query()))
      if (turno !== secuencia) return
      const nuevos = respuesta.datos.map(presentarFormato)
      registros.value = agregar ? [...registros.value, ...nuevos] : nuevos
      total.value = respuesta.paginacion.total
      totalPaginas.value = respuesta.paginacion.totalPaginas
      estado.value = 'ready'
      if (biblioteca && !agregar) void cargarConteos(turno)
    }
    catch (e) {
      if (turno !== secuencia) return
      const mensaje = mensajeErrorFormatos(e, 'No se pudieron consultar los formatos.')
      if (agregar) { pagina.value--; errorMas.value = mensaje }
      else { registros.value = []; total.value = 0; totalPaginas.value = 0; estado.value = 'error'; error.value = mensaje }
    }
    finally { if (turno === secuencia) cargandoMas.value = false }
  }

  async function cargarConteos(turno: number) {
    try {
      const base = query(1, '')
      const tipos: TipoFormato[] = ['pdf', 'word', 'enlace']
      const respuestas = await Promise.all([api.biblioteca({ ...base, limite: 1 }), ...tipos.map(tipo => api.biblioteca({ ...base, tipo, limite: 1 }))])
      if (turno !== secuencia) return
      conteos.value = { todos: respuestas[0]!.paginacion.total, pdf: respuestas[1]!.paginacion.total, word: respuestas[2]!.paginacion.total, enlace: respuestas[3]!.paginacion.total }
    }
    catch { /* Los conteos son accesorios; la consulta principal sigue visible. */ }
  }

  async function cargarDependencias() {
    estadoDependencias.value = 'loading'
    errorDependencias.value = ''
    try {
      dependencias.value = await api.dependencias()
      estadoDependencias.value = 'ready'
      if (dependenciaId.value !== null && !dependencias.value.some(d => d.id === dependenciaId.value)) dependenciaId.value = null
    }
    catch (e) {
      dependencias.value = []
      estadoDependencias.value = 'error'
      errorDependencias.value = mensajeErrorFormatos(e, 'No se pudieron consultar las dependencias.')
    }
  }

  function programar() {
    if (temporizador) clearTimeout(temporizador)
    temporizador = setTimeout(() => { pagina.value = 1; void cargar() }, 300)
  }
  watch([busqueda, tipo, orden, desde, hasta, soloNuevos, dependenciaId], programar)
  onMounted(() => { void cargar(); void cargarDependencias() })
  onBeforeUnmount(() => { secuencia++; if (temporizador) clearTimeout(temporizador) })

  function limpiar() {
    busqueda.value = ''
    tipo.value = ''
    orden.value = 'recientes'
    desde.value = ''
    hasta.value = ''
    soloNuevos.value = false
    dependenciaId.value = null
  }
  function cambiarPagina(numero: number) {
    if (numero < 1 || numero > totalPaginas.value || numero === pagina.value) return
    pagina.value = numero
    void cargar(biblioteca && numero > 1)
  }
  function refrescar() { pagina.value = 1; return cargar() }
  return { estado, error, errorMas, cargandoMas, registros, total, totalPaginas, pagina, porPagina, busqueda, tipo, orden, desde, hasta, soloNuevos, dependenciaId, dependencias, estadoDependencias, errorDependencias, cargarDependencias, conteos, cargar, cambiarPagina, refrescar, limpiar }
}
