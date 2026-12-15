<script setup lang="ts">
import type { DocumentoGestion } from '~/types/gestion-documental-detalle'
import { useGestionDetalle } from '~/composables/useGestionDetalle'
import { fechaLocalISO, formatearFechaCorta } from '~/utils/fechas'
import { normalizarTexto } from '~/utils/texto'
import GestionPerfil from '~/components/gestion-documental/GestionPerfil.vue'
import { nextTick } from 'vue'
import {
  AlertDialogRoot,
  AlertDialogPortal,
  AlertDialogOverlay,
  AlertDialogContent,
  AlertDialogTitle,
  AlertDialogDescription,
  AlertDialogCancel,
  AlertDialogAction,
} from 'reka-ui'

const POR_PAGINA_DOCUMENTOS = 3

definePageMeta({ titulo: 'Gestión Documental' })
const eliminar = ref<DocumentoGestion | null>(null)
const eliminarAbierto = computed({
  get: () => eliminar.value !== null,
  set: v => { if (!v) eliminar.value = null },
})

// PENDIENTE DE BACKEND: DELETE /gestion/documental/envios/{id} no existe (responde 404 «Cannot DELETE»).
// Mientras tanto el botón «Eliminar documento» de la tabla de envíos no se muestra. Al agregar la ruta, pon esto en true.
const ELIMINAR_ENVIO_DISPONIBLE = false

const eliminacionEnvioAbierta = ref(false)
const envioAEliminar = ref<{ id: string; nombre: string } | null>(null)

function confirmarEliminacionEnvio(row: { id: string; nombre: string }) {
  envioAEliminar.value = row
  eliminacionEnvioAbierta.value = true
}

async function eliminarEnvio() {
  if (!envioAEliminar.value) return

  try {
    await api.delete(`/gestion/documental/envios/${envioAEliminar.value.id}`)

    toast.add({
      title: 'Documento eliminado',
      description: 'El envío se eliminó correctamente.',
      color: 'success',
    })

    eliminacionEnvioAbierta.value = false
    envioAEliminar.value = null
    await cargar()
  } catch (e) {
    toast.add({
      title: 'No se pudo eliminar el documento',
      description: e instanceof Error ? e.message : 'Ocurrió un error al eliminar el documento.',
      color: 'error',
    })
  }
}

async function eliminarDocumento() {
  const documento = eliminar.value

  if (!documento || limiteActivo()) return

  try {
    await api.delete(`/gestion/documental/documentos/${documento.id}`)

    eliminar.value = null

    toast.add({
      title: 'Documento eliminado',
      description: 'El documento se eliminó correctamente.',
      color: 'success',
    })

    await cargar()
  }
  catch (e) {
    const limitado = registrarLimite(e)

    toast.add({
      title: limitado
        ? 'Se alcanzó el límite de solicitudes'
        : 'No se pudo eliminar el documento',
      description: e instanceof Error ? e.message : undefined,
      color: 'error',
    })
  }
}
const route = useRoute()
const id = computed(() => String(route.params.id ?? ''))
const { cliente, detalle, institucional, tareas, tareasPendientes, etapasCliente, fasesCliente, avanceGlobal, afore, estado, estadoDetalle, estadoInstitucional, estadoTareas, estadoEtapas, error, errorTareas, nombreAsesor, cargar, api, segundosEspera, registrarLimite, limiteActivo, envios, estadoEnvios, errorEnvios } = useGestionDetalle(id)
const busqueda = ref('')
const filtro = ref('')
const pagina = ref(1)
const subirAbierto = ref(false)
const editar = ref<DocumentoGestion | null>(null)
const editarAbierto = computed({ get: () => editar.value !== null, set: v => { if (!v) editar.value = null } })
const observaciones = ref('')
const archivo = ref<File | null>(null)
const archivoError = ref('')
const archivoInput = ref<HTMLInputElement | null>(null)
const envioPendienteId = ref<string | null>(null)
interface TipoDocumento {
  id: number
  nombre: string
}

const tiposDocumento = ref<TipoDocumento[]>([])
const cargandoTipos = ref(false)

const opcionesTipoDocumento = computed(() =>
  tiposDocumento.value.map(tipo => ({
    label: tipo.nombre,
    value: tipo.id,
  }))
)



const archivoEdicion = ref<File | null>(null)
const archivoEdicionInput = ref<HTMLInputElement | null>(null)
const archivoEdicionError = ref('')
const faseEdicionId = ref<string>()
const tareaEdicionId = ref<string>()
const tipoEdicionId = ref<number>()
const guardandoEdicion = ref(false)
const opcionesTareaEdicion = computed(() =>
  tareas.value
    .filter(t =>
      t.etapa_tramite_id === faseEdicionId.value &&
      t.estatus !== 'validada' &&
      t.estatus !== 'cancelada'
    )
    .map(t => ({
      label: t.titulo,
      value: t.id,
    }))
)

function puedeEditarEnvio(envioId: string): boolean {
  const envio = envios.value.find(e => e.id === envioId)

  if (!envio) return false

  const estado = envio.estatus_envio_documento?.nombre
    ?.trim()
    .toLocaleLowerCase('es') ?? ''

  return (
    !envio.estatus_envio_documento?.es_final &&
    estado !== 'cancelado' &&
    estado !== 'validado'
  )
}

function abrirEdicionEnvio(envio: {
  id: string
  nombre: string
  tipo: string
  versionId: string
  tarea: string
}) {
  const actual = envios.value.find(e => e.id === envio.id)

if (!actual || !puedeEditarEnvio(envio.id)) return

  faseEdicionId.value = tareas.value.find(t => t.id === actual.tarea_id)?.etapa_tramite_id ?? undefined
  tareaEdicionId.value = actual.tarea_id ?? undefined
  tipoEdicionId.value = actual.tipo_documento_id
  envioEditando.value = { ...envio }
  archivoEdicion.value = null
  archivoEdicionError.value = ''
}


async function actualizarEnvio() {
  if (
    !envioEditando.value ||
    guardandoEdicion.value ||
    limiteActivo() ||
    archivoEdicionError.value
  ) return

  const envioId = envioEditando.value.id
const actual = envios.value.find(e => e.id === envioId)

if (!actual) return

if (!puedeEditarEnvio(envioId)) {
  toast.add({
    title: 'Documento cerrado',
    description: 'Este envío ya no permite modificaciones.',
    color: 'error',
  })
  return
}

  // Validar la fase seleccionada
  if (!faseEdicionId.value) {
    toast.add({
      title: 'Selecciona una fase',
      color: 'warning',
    })
    return
  }

  // Validar la tarea seleccionada
  if (!tareaEdicionId.value) {
    toast.add({
      title: 'Selecciona una tarea',
      color: 'warning',
    })
    return
  }

  // Validar el tipo de documento
  if (!tipoEdicionId.value) {
    toast.add({
      title: 'Selecciona un tipo de documento',
      color: 'warning',
    })
    return
  }

  const tarea = tareas.value.find(
    t => t.id === tareaEdicionId.value
  )

  if (
    !tarea ||
    tarea.etapa_tramite_id !== faseEdicionId.value ||
    tarea.estatus === 'validada' ||
    tarea.estatus === 'cancelada'
  ) {
    toast.add({
      title: 'La tarea seleccionada no es válida',
      color: 'warning',
    })
    return
  }

  // Detectar los metadatos modificados
  const cambios: {
    tarea_id?: string
    tipo_documento_id?: number
  } = {}

  if (tareaEdicionId.value !== actual.tarea_id) {
    cambios.tarea_id = tareaEdicionId.value
  }

  if (tipoEdicionId.value !== actual.tipo_documento_id) {
    cambios.tipo_documento_id = tipoEdicionId.value
  }

  const metadatosModificados = Object.keys(cambios).length > 0
  const archivoNuevo = archivoEdicion.value

  // No realizar peticiones si no hay cambios
  if (!metadatosModificados && !archivoNuevo) {
    edicionEnvioAbierta.value = false
    return
  }

  guardandoEdicion.value = true
  let metadatosGuardados = false

  try {
    // 1. Actualizar los metadatos del envío
    if (metadatosModificados) {
      await api.patch(
        `/gestion/documental/envios/${envioId}`,
        cambios
      )

      metadatosGuardados = true
    }

    // 2. Crear una nueva versión si hay un archivo nuevo
    if (archivoNuevo) {
      const formulario = new FormData()

      formulario.append('archivo', archivoNuevo)

      await api.post(
        `/gestion/documental/envios/${envioId}/versiones`,
        formulario
      )
    }

    toast.add({
      title: 'Documento actualizado',
      description: 'Los cambios se guardaron correctamente.',
      color: 'success',
    })

    envioEditando.value = null
    archivoEdicion.value = null
    archivoEdicionError.value = ''

    await cargar()

  } catch (e) {
    const limitado = registrarLimite(e)

    toast.add({
      title: metadatosGuardados
        ? 'Actualización parcial'
        : limitado
          ? 'Se alcanzó el límite de solicitudes'
          : 'No se pudo actualizar el documento',

      description: metadatosGuardados
        ? 'Los metadatos se guardaron, pero no se pudo completar la actualización del archivo.'
        : e instanceof Error
          ? e.message
          : 'Ocurrió un error al actualizar el documento.',

      color: 'error',
    })

    if (metadatosGuardados) {
      await cargar()
    }

  } finally {
    guardandoEdicion.value = false
  }
}



function elegirArchivoEdicion(event: Event) {
  const input = event.target as HTMLInputElement
  const seleccionado = input.files?.[0] ?? null

  archivoEdicionError.value = ''

  if (!seleccionado) return
  archivoEdicion.value = null

  const extensionesPermitidas = ['.pdf', '.docx', '.jpg', '.jpeg', '.png']
  const extension = seleccionado.name
    .slice(seleccionado.name.lastIndexOf('.'))
    .toLowerCase()

  if (!extensionesPermitidas.includes(extension)) {
    archivoEdicionError.value = 'Formato no permitido. Selecciona PDF, DOCX, JPG o PNG.'
    input.value = ''
    return
  }

  if (seleccionado.size > 10 * 1024 * 1024) {
    archivoEdicionError.value = 'El archivo supera el tamaño máximo de 10 MiB.'
    input.value = ''
    return
  }

  archivoEdicion.value = seleccionado
}

function quitarArchivoEdicion() {
  archivoEdicion.value = null
  archivoEdicionError.value = ''
  if (archivoEdicionInput.value) {
    archivoEdicionInput.value.value = ''
  }
}

async function cargarTiposDocumento() {
  cargandoTipos.value = true

  try {
    const respuesta = await api.get<TipoDocumento[]>(
      '/catalogos/tipos-documento'
    )

    tiposDocumento.value = Array.isArray(respuesta) ? respuesta : []
  }
  catch (e) {
    const limitado = registrarLimite(e)

    toast.add({
      title: limitado
        ? 'Se alcanzó el límite de solicitudes'
        : 'No se pudieron cargar los tipos de documento',
      color: 'error',
    })
  }
  finally {
    cargandoTipos.value = false
  }
}

async function enviarDocumento() {
  if (guardandoDocumento.value || limiteActivo()) return

  // Validar campos obligatorios
  if (!faseSeleccionadaId.value) {
    toast.add({
      title: 'Selecciona una fase',
      color: 'warning',
    })
    return
  }

  if (!tareaSeleccionadaId.value) {
    toast.add({
      title: 'Selecciona una tarea',
      color: 'warning',
    })
    return
  }

  if (!tipoDocumentoId.value) {
    toast.add({
      title: 'Selecciona un tipo de documento',
      color: 'warning',
    })
    return
  }

  if (!archivo.value || archivoError.value) {
    toast.add({
      title: 'Selecciona un archivo válido',
      color: 'warning',
    })
    return
  }

  const tarea = tareasDisponibles.value.find(
    t => t.id === tareaSeleccionadaId.value
  )

  if (!tarea || tarea.etapa_tramite_id !== faseSeleccionadaId.value) {
    toast.add({
      title: 'La tarea no corresponde a la fase seleccionada',
      color: 'error',
    })
    return
  }

  guardandoDocumento.value = true

  try {
    // Primero se crea el envío, si todavía no existe.
    if (!envioPendienteId.value) {
      const envio = await api.post<{ id: string }>(
        '/gestion/documental/envios',
        {
          tarea_id: tarea.id,
          titulo: tarea.titulo,
          tipo_documento_id: tipoDocumentoId.value,
        },
      )

      envioPendienteId.value = envio.id
    }

    // Después se carga el archivo como primera versión del envío.
    const datos = new FormData()
    datos.append('archivo', archivo.value)

    await api.post(
      `/gestion/documental/envios/${envioPendienteId.value}/versiones`,
      datos,
    )

    toast.add({
      title: 'Documento enviado',
      description: 'El archivo se envió correctamente para revisión.',
      color: 'success',
    })

    // Limpiar formulario
    envioPendienteId.value = null
    archivo.value = null
    archivoError.value = ''
    if (archivoInput.value) archivoInput.value.value = ''

    faseSeleccionadaId.value = undefined
    tareaSeleccionadaId.value = undefined
    tipoDocumentoId.value = undefined

    subirAbierto.value = false

    await cargar()
  }
  catch (e) {
    const limitado = registrarLimite(e)

    toast.add({
      title: limitado
        ? 'Se alcanzó el límite de solicitudes'
        : 'No se pudo enviar el documento',
      description: e instanceof Error
        ? e.message
        : 'Ocurrió un error al procesar el envío.',
      color: 'error',
    })
  }
  finally {
    guardandoDocumento.value = false
  }
}




const tipoDocumentoId = ref<number | undefined>()
const tareaSeleccionadaId = ref<string>()
const faseSeleccionadaId = ref<string>()

const guardandoDocumento = ref(false)

const nombreCliente = computed(() =>
  [
    cliente.value?.nombre,
    cliente.value?.apellido_paterno,
    cliente.value?.apellido_materno,
  ].filter(Boolean).join(' ')
)

const tareasDisponibles = computed(() =>
  tareasPendientes.value.filter(t =>
    t.estatus !== 'validada' && t.estatus !== 'cancelada'
  )
)

const tareasPorFase = computed(() =>
  tareasDisponibles.value.filter(
    t => t.etapa_tramite_id === faseSeleccionadaId.value
  )
)

const opcionesFase = computed(() =>
  fasesCliente.value.map(f => ({
    label: f.nombre,
    value: f.id,
  }))
)

const opcionesTarea = computed(() =>
  tareasPorFase.value.map(t => ({
    label: t.titulo,
    value: t.id,
  }))
)

watch(faseSeleccionadaId, () => {
  tareaSeleccionadaId.value = undefined
})

const vista = ref<string | null>(null)
const vistaMime = ref('')
const vistaNombre = ref('')
const documentoVisualizado = ref<DocumentoGestion | null>(null)
const MIME_DOCX = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'

const docxContainer = ref<HTMLElement | null>(null)
let vistaTurno = 0
const vistaAbierta = computed({ get: () => vista.value !== null, set: v => { if (!v) cerrarVista() } })
const filasEnvios = computed(() =>
  envios.value.flatMap((envio) => {
    const version = [...(envio.versiones_documento || [])]
      .sort((a, b) => b.numero_version - a.numero_version)[0]

    if (!version) return []

    return [{
      id: envio.id,
      nombre: version.nombre_archivo_original || envio.titulo,
      fecha: version.fecha_carga,
      tipo: envio.tipo_documento?.nombre || 'No disponible',
      estado: envio.estatus_envio_documento?.nombre || 'Pendiente',
      versionId: version.id,
      tarea: tareas.value.find(t => t.id === envio.tarea_id)?.titulo || 'No disponible',

    }]
  }).sort((a, b) =>
    new Date(b.fecha).getTime() - new Date(a.fecha).getTime()
  )
)

const envioEditando = ref<{
  id: string
  nombre: string
  tipo: string
  versionId: string
  tarea: string
} | null>(null)

const edicionEnvioAbierta = computed({
  get: () => envioEditando.value !== null,
  set: (abierto) => {
    if (!abierto && !guardandoEdicion.value) envioEditando.value = null
  },
})



const documentoEnvioVisualizado = ref<{
  nombre: string
  versionId: string
  observaciones: string
  tarea: string
} | null>(null)

async function descargarVersion(versionId: string, nombre: string) {
  if (limiteActivo()) return

  try {
    const resultado = await api.obtenerArchivo(
      `/gestion/documental/versiones/${versionId}/descargar`,
      nombre || 'Documento'
    )

    const url = URL.createObjectURL(resultado.blob)
    const enlace = document.createElement('a')
    enlace.href = url
    enlace.download = nombre || resultado.nombre || 'Documento'
    document.body.appendChild(enlace)
    enlace.click()
    enlace.remove()
    window.setTimeout(() => URL.revokeObjectURL(url), 1000)
  } catch (e) {
    toast.add({
      title: 'No se pudo descargar el documento',
      description: e instanceof Error
  ? e.message
  : 'Ocurrió un error al descargar el documento.',
      color: 'error'
    })
  }
}


async function visualizarVersion(versionId: string, nombre: string) {
  if (limiteActivo()) return

  cerrarVista()
  const turno = vistaTurno

  try {
    const resultado = await api.obtenerArchivo(
      `/gestion/documental/versiones/${versionId}/descargar`,
      nombre || 'Documento'
    )

    if (turno !== vistaTurno) return

    const blob = resultado.blob
    const nombreArchivo = nombre || resultado.nombre || 'Documento'
    const extension = nombreArchivo.split('.').pop()?.toLowerCase()

    const esDocx =
      blob.type === MIME_DOCX ||
      extension === 'docx'

    const esVistaPrevia =
      ['application/pdf', 'image/png', 'image/jpeg'].includes(blob.type)

    if (!esDocx && !esVistaPrevia) {
      toast.add({
        title: 'Vista previa no disponible',
        description: 'Puedes descargar este formato, pero no visualizarlo aquí.',
        color: 'warning',
      })
      return
    }

    documentoEnvioVisualizado.value = {
      nombre: nombreArchivo,
      versionId,
      observaciones: envios.value.flatMap(e => e.versiones_documento).find(v => v.id === versionId)?.comentario ?? '',
      tarea: tareas.value.find(t => t.id === envios.value.find(e => e.versiones_documento.some(v => v.id === versionId))?.tarea_id)?.titulo || 'No disponible',
    }

    vistaNombre.value = nombreArchivo
    vistaMime.value = esDocx ? MIME_DOCX : blob.type
    vista.value = URL.createObjectURL(blob)

    if (esDocx) {
  await nextTick()

  if (turno !== vistaTurno || !docxContainer.value) return

  const { renderAsync } = await import('docx-preview')

  docxContainer.value.innerHTML = ''

  await renderAsync(
    blob,
    docxContainer.value,
    undefined,
    {
      breakPages: true,
      inWrapper: true,
    },
  )
}

  } catch (e) {
    toast.add({
      title: 'No se pudo visualizar el documento',
      description: e instanceof Error
        ? e.message
        : 'Ocurrió un error al abrir el documento.',
      color: 'error',
    })
  }
}
const filtrados = computed(() =>
  filasEnvios.value.filter(d =>
    (!filtro.value || d.estado === filtro.value) &&
    normalizarTexto(d.nombre).includes(normalizarTexto(busqueda.value))
  )
)

const estadosTabla = computed(() =>
  [...new Set(filasEnvios.value.map(d => d.estado))]
)

const paginas = computed(() =>
  Math.max(1, Math.ceil(filtrados.value.length / POR_PAGINA_DOCUMENTOS))
)

const visibles = computed(() =>
  filtrados.value.slice(
    (pagina.value - 1) * POR_PAGINA_DOCUMENTOS,
    pagina.value * POR_PAGINA_DOCUMENTOS
  )
)
const columnas = [
  { accessorKey: 'nombre', header: 'Documento' },
  { accessorKey: 'fecha', header: 'Creado el' },
  { accessorKey: 'tipo', header: 'Tipo' },
  { accessorKey: 'estado', header: 'Estado' },
  {
    accessorKey: 'acciones',
    header: 'Acciones',
    meta: {
      class: {
        th: 'w-0 whitespace-nowrap',
        td: 'w-0 whitespace-nowrap',
      },
    },
  }
]
const fasesPorId = computed(() => new Map(fasesCliente.value.map(etapa => [etapa.id, etapa.nombre])))
const faseTarea = (tarea: { etapa_tramite_id?: string | null }) => tarea.etapa_tramite_id ? fasesPorId.value.get(tarea.etapa_tramite_id) ?? null : null
const fecha = (v: string | null | undefined) => v ? formatearFechaCorta(fechaLocalISO(v)) : 'No disponible'
const mensaje = computed(() => error.value === 404 ? 'Cliente no encontrado o fuera de tu alcance.' : error.value === 403 ? 'No tienes permiso para consultar este expediente.' : error.value === 401 ? 'La sesión de Gestión venció o no es válida.' : error.value === 429 ? 'Se alcanzó el límite de solicitudes.' : 'No se pudo cargar el expediente.')
const mensajeSecundario = (codigo: number | null, seccion: string) => codigo === 401 ? 'La sesión de Gestión venció o no es válida.' : codigo === 403 ? `No tienes permiso para consultar ${seccion}.` : codigo === 429 ? 'Se alcanzó el límite de solicitudes.' : `No se pudieron consultar ${seccion}.`
const toast = useToast()
watch([busqueda, filtro], () => {
  pagina.value = 1
})
watch(paginas, (total) => { if (pagina.value > total) pagina.value = total })
watch(id, () => {
  busqueda.value = ''
  filtro.value = ''
  pagina.value = 1
  editar.value = null
  subirAbierto.value = false
  cerrarVista()
})
//function abrirEdicion(d: DocumentoGestion) { editar.value = d; referencia.value = d.numero_referencia ?? ''; observaciones.value = d.observaciones ?? '' }

function elegirArchivo(e: Event) {
  const input = e.target as HTMLInputElement
  const seleccionado = input.files?.[0] ?? null

  archivo.value = seleccionado

  archivoError.value = seleccionado && (
    seleccionado.size > 10 * 1024 * 1024
    || ![
      'application/pdf',
      'image/png',
      'image/jpeg',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    ].includes(seleccionado.type)
  )
    ? 'Selecciona un PDF, DOCX, JPG o PNG de hasta 10 MiB.'
    : ''

  if (archivoError.value) {
    archivo.value = null
    input.value = ''
  }
}

function cerrarVista() { vistaTurno++; if (vista.value) URL.revokeObjectURL(vista.value); vista.value = null; vistaNombre.value = '' }

async function descargarDocumento(d: DocumentoGestion) {
  if (limiteActivo()) return

  try {
    const resultado = await api.obtenerArchivo(
      `/gestion/documental/documentos/${d.id}/descargar`,
      d.nombre_archivo_original ?? 'Documento',
    )

    const url = URL.createObjectURL(resultado.blob)
    const enlace = document.createElement('a')

    enlace.href = url
    enlace.download = d.nombre_archivo_original ?? resultado.nombre ?? 'Documento'

    document.body.appendChild(enlace)
    enlace.click()
    enlace.remove()

    // Liberar la URL después de iniciar la descarga
    window.setTimeout(() => URL.revokeObjectURL(url), 1000)

  } catch (e) {
    const limitado = registrarLimite(e)

    toast.add({
      title: limitado
        ? 'Se alcanzó el límite de solicitudes'
        : 'No se pudo descargar el documento',
      color: 'error',
    })
  }
}

watch(cliente, (v) => { if (!v) { editar.value = null; subirAbierto.value = false; cerrarVista() } }, { flush: 'sync' })
onBeforeUnmount(cerrarVista)

onMounted(() => {
  void cargarTiposDocumento()
})
</script>

<template>
  <section class="space-y-5">
    <div class="flex flex-wrap items-center justify-between">
      <UButton to="/gestion-documental" icon="i-lucide-undo-2" color="neutral" variant="ghost">Regresar</UButton>
      <UButton
        :to="`/clientes/${id}/archivos`" data-ver-archivos icon="i-lucide-files" color="neutral" variant="outline">Ver archivos</UButton>
    </div>
    <p data-aclaracion-documentos class="rounded-lg bg-white px-4 py-3 text-sm text-neutral-600 shadow-sm">Aquí ves los envíos de documentos por tarea del asesor. El expediente y los documentos del cliente, con su folio y estatus, están en Clientes (Ver archivos).</p>
    <p v-if="segundosEspera > 0" role="status" class="rounded-lg bg-amber-50 p-3 text-sm text-amber-800">Se alcanzó el
      límite de solicitudes. Puedes reintentar en {{ segundosEspera }} segundos.</p>
    <p v-if="estado === 'pending'" role="status" class="py-12 text-center">Cargando expediente…</p>
    <div v-else-if="estado === 'error'" role="alert" class="rounded-xl bg-white p-8 text-center">
      <p>{{ mensaje }}</p>
      <UButton class="mt-3" color="neutral" variant="outline" :disabled="segundosEspera > 0" @click="cargar">Reintentar
      </UButton>
    </div>
    <div v-else-if="cliente" class="grid grid-cols-1 items-start gap-6 xl:grid-cols-12">
      <div class="xl:col-span-5">
        <GestionPerfil
:cliente="cliente" :detalle="detalle" :institucional="institucional" :asesor="nombreAsesor"
          :afore="afore" :etapas-cliente="etapasCliente" :avance-global="avanceGlobal" :estado-etapas="estadoEtapas"
          :estado-institucional="estadoInstitucional" />
        <p
v-if="estadoDetalle === 'pending' || estadoInstitucional === 'pending'" role="status"
          class="mt-2 text-sm text-neutral-600">Cargando datos adicionales…</p>
        <p
v-else-if="estadoDetalle === 'error' || estadoInstitucional === 'error'" role="alert"
          class="mt-2 text-sm text-neutral-600">Algunos datos del cliente no están disponibles. <button
            class="underline disabled:opacity-50" :disabled="segundosEspera > 0" @click="cargar">Reintentar</button></p>
      </div>
      <div class="min-w-0 space-y-6 xl:col-span-7">
        <section class="rounded-xl bg-white p-5 shadow-sm lg:col-span-8">
          <div class="flex flex-wrap items-center justify-between gap-3">
            <h2 class="flex items-center gap-2 font-display text-2xl font-semibold text-profundo-700">
              <UIcon name="i-lucide-folder-clock" class="size-7" />Archivos subidos para revisión
            </h2>
            <div class="flex flex-wrap gap-2">

              <UButton icon="i-lucide-plus" color="neutral" variant="outline" @click="subirAbierto = true">Añadir
                documentos</UButton>
            </div>
          </div>
          <p class="mt-2 text-sm text-neutral-600">Consulta los documentos enviados para su revisión y seguimiento.
          </p>
          <div class="mt-4 flex flex-wrap items-end gap-3">
            <label class="text-sm">
  Estado
  <select v-model="filtro" class="ml-2 rounded border border-neutral-300 p-2">
    <option value="">Todos</option>
    <option
  v-for="estadoOpcion in estadosTabla"
  :key="estadoOpcion"
  :value="estadoOpcion"
>
  {{ estadoOpcion }}
</option>
  </select>
</label>

            <!--label class="text-sm">
              Fase
              <select v-model="fase" :disabled="!fases.length"
                class="ml-2 rounded border border-neutral-300 p-2 disabled:opacity-50">
                <option value="">Todas</option>
                <option v-for="nombre in fases" :key="nombre" :value="nombre">
                  {{ nombre }}
                </option>
              </select>
            </label-->
            <UInput
  v-model="busqueda"
  icon="i-lucide-search"
  class="min-w-[200px] flex-1"
  placeholder="Buscar documento"
  aria-label="Buscar documento"
/>
</div>

<p v-if="estadoEnvios === 'pending'" role="status" class="py-8 text-center">
  Cargando archivos enviados…
</p>

<div v-else-if="estadoEnvios === 'error'" role="alert" class="py-8 text-center">
  {{ mensajeSecundario(errorEnvios, 'los envíos') }}
  <button
    class="underline disabled:opacity-50"
    :disabled="segundosEspera > 0"
    @click="cargar"
  >
    Reintentar
  </button>
</div>

<p v-else-if="!envios.length" class="py-8 text-center text-neutral-600">
  No hay archivos enviados para revisión.
</p>

<p v-else-if="!filtrados.length" class="py-8 text-center text-neutral-600">
  No se encontraron archivos enviados.
</p>

<div v-else class="mt-4 rounded-lg border border-neutral-200">
  <UTable
    :data="visibles"
    :columns="columnas"
    :ui="{ root: 'overflow-visible', base: 'w-full table-auto', th: 'whitespace-normal px-2 text-center', td: 'whitespace-normal break-words px-2' }"
  >

  <template #nombre-cell="{ row }">
  <button
    type="button"
    class="min-w-0 max-w-full inline-flex items-center gap-2 text-left text-marca-600 underline decoration-transparent hover:decoration-current"
    @click="visualizarVersion(row.original.versionId, row.original.nombre)"
  >
    <UIcon name="i-lucide-file-text" class="size-5 shrink-0" />
    <span class="break-all min-w-0 flex-1">
      {{ row.original.nombre || 'Nombre no disponible' }}
    </span>
  </button>
</template>

  <template #fecha-cell="{ row }">
    {{ fecha(row.original.fecha) }}
  </template>

  <template #tipo-cell="{ row }">
    {{ row.original.tipo }}
  </template>

  <template #fase-cell>
    No disponible
  </template>

  <template #estado-cell="{ row }">
  <UBadge
    variant="subtle"
    :color="
      ['validado', 'validada'].includes(normalizarTexto(row.original.estado))
        ? 'success'
        : ['cancelado', 'cancelada'].includes(normalizarTexto(row.original.estado))
          ? 'error'
          : ['pendiente'].includes(normalizarTexto(row.original.estado))
            ? 'warning'
            : ['no validado', 'no validada'].includes(normalizarTexto(row.original.estado))
              ? 'info'
              : 'neutral'
    "
  >
    {{ row.original.estado }}
  </UBadge>
</template>

 <template #acciones-cell="{ row }">
  <div class="flex w-full items-center justify-center gap-1 whitespace-nowrap flex-col">
    <UButton
  icon="i-lucide-edit"
  color="neutral"
  variant="ghost"
  aria-label="Editar documento"
  :disabled="
    limiteActivo() ||
    !puedeEditarEnvio(row.original.id)
  "
  :title="
    puedeEditarEnvio(row.original.id)
      ? 'Editar documento'
      : 'El documento está cerrado y no admite modificaciones'
  "
  @click="abrirEdicionEnvio(row.original)"
/>
    <UButton
      icon="i-lucide-download"
      color="neutral"
      variant="ghost"
      aria-label="Descargar documento"
      :disabled="segundosEspera > 0"
      @click="descargarVersion(row.original.versionId, row.original.nombre)"
    />
    <UButton
  v-if="ELIMINAR_ENVIO_DISPONIBLE"
  icon="i-lucide-trash-2"
  color="error"
  variant="ghost"
  aria-label="Eliminar documento"
  :disabled="
    limiteActivo() ||
    !puedeEditarEnvio(row.original.id)
  "
  @click="confirmarEliminacionEnvio(row.original)"
/>
  </div>
</template>

</UTable>
          </div>
          <div
v-if="estadoEnvios === 'success' && filtrados.length"
            class="mt-4 flex items-center justify-center gap-3">
            <UButton color="neutral" variant="outline" :disabled="pagina <= 1" @click="pagina--">Anterior</UButton><span
              class="sr-only">Página {{ pagina }} de {{ paginas }}</span><span
aria-current="page"
              class="rounded-md bg-marca-500 px-3 py-2 font-semibold text-white">{{ pagina }}</span>
            <UButton color="neutral" variant="outline" :disabled="pagina >= paginas" @click="pagina++">Siguiente
            </UButton>
          </div>
        </section>


        <section data-pendientes-recabar class="overflow-hidden rounded-lg bg-white">
          <h2
            class="flex items-center gap-3 border-b border-neutral-300 px-5 py-4 font-display text-2xl font-semibold text-profundo-700">
            <UIcon name="i-lucide-folder" class="size-6 shrink-0" />
            Documentos Pendientes por Recabar
          </h2>

          <p v-if="estadoTareas === 'pending'" role="status" class="px-5 py-4">
            Cargando documentos pendientes…
          </p>

          <p v-else-if="estadoTareas === 'error'" role="alert" class="px-5 py-4">
            {{ mensajeSecundario(errorTareas, 'los documentos pendientes') }}
            <button class="underline disabled:opacity-50" :disabled="segundosEspera > 0" @click="cargar">
              Reintentar
            </button>
          </p>

          <p v-else-if="!tareasPendientes.length" class="px-5 py-4 text-acento-600">
            No hay documentos pendientes por recabar.
          </p>

          <div v-else>
            <details
v-for="tarea in tareasPendientes" :key="tarea.id"
              class="group border-b border-neutral-300 last:border-b-0">
              <summary
                class="flex cursor-pointer list-none items-center gap-3 px-5 py-4 [&::-webkit-details-marker]:hidden">
                <UIcon name="i-lucide-file-text" class="size-6 shrink-0 text-marca-600" />

                <span class="min-w-0 flex-1 break-words text-lg text-marca-600">
                  {{ tarea.titulo }}
                </span>

                <span class="shrink-0 text-xs text-neutral-600">
                  Enviado: {{ fecha(tarea.creado_en) }}
                </span>

                <UIcon
name="i-lucide-chevron-down"
                  class="size-5 shrink-0 text-neutral-400 transition-transform duration-200 group-open:rotate-180" />
              </summary>

              <div class="space-y-2 bg-marca-100 px-5 py-4 text-sm text-profundo-700">
                <p class="whitespace-pre-wrap">
                  Descripción: {{ tarea.instrucciones }}
                </p>

                <p v-if="faseTarea(tarea)">
                  Fase: {{ faseTarea(tarea) }}
                </p>
              </div>
            </details>
          </div>
        </section>

      </div>
    </div>
    <AlertDialogRoot v-model:open="eliminacionEnvioAbierta">
  <AlertDialogPortal>
    <AlertDialogOverlay class="fixed inset-0 z-50 bg-black/50" />

    <AlertDialogContent
      class="fixed left-1/2 top-1/2 z-50 w-[calc(100%-2rem)] max-w-md
             -translate-x-1/2 -translate-y-1/2 rounded-lg
             bg-white dark:bg-gray-900 p-6 shadow-xl"
    >
      <div class="flex items-center gap-3 mb-4">
        <UIcon
          name="i-lucide-triangle-alert"
          class="size-6 text-error"
        />
        <AlertDialogTitle class="text-lg font-semibold">
          ¿Eliminar documento?
        </AlertDialogTitle>
      </div>

      <AlertDialogDescription class="text-sm text-gray-500 mb-6">
        ¿Estás seguro de que deseas eliminar
        <strong>{{ envioAEliminar?.nombre }}</strong>?
        Esta acción puede ser irreversible.
      </AlertDialogDescription>

      <div class="flex justify-end gap-2">
        <AlertDialogCancel as-child>
          <UButton
            color="neutral"
            variant="outline"
            @click="envioAEliminar = null"
          >
            Cancelar
          </UButton>
        </AlertDialogCancel>

        <AlertDialogAction as-child>
          <UButton
            color="error"
            icon="i-lucide-trash-2"
            @click="eliminarEnvio"
          >
            Sí, eliminar
          </UButton>
        </AlertDialogAction>
      </div>
    </AlertDialogContent>
  </AlertDialogPortal>
</AlertDialogRoot>
    <UModal
  v-model:open="subirAbierto"
  title="Subir documento"
  description="Completa los datos para relacionar el archivo con el expediente."
>
  <template #body>
    <div class="space-y-4">

      <UFormField label="Cliente">
        <UInput
          :model-value="nombreCliente"
          disabled
          class="w-full"
        />
      </UFormField>

      <UFormField label="Fase" required>
        <USelect
          v-model="faseSeleccionadaId"
          :items="opcionesFase"
          placeholder="Selecciona una fase"
          class="w-full"
        />
      </UFormField>

      <UFormField label="Tarea relacionada" required>
        <USelect
          v-model="tareaSeleccionadaId"
          :items="opcionesTarea"
          placeholder="Selecciona una tarea"
          :disabled="!faseSeleccionadaId || !opcionesTarea.length"
          class="w-full"
        />
      </UFormField>

      <UFormField label="Tipo de documento" required>
        <USelect
          v-model="tipoDocumentoId"
          :items="opcionesTipoDocumento"
          value-key="value"
          label-key="label"
          placeholder="Selecciona un tipo de documento"
          class="w-full"
        />
      </UFormField>

      <UFormField label="Archivo (opcional)">
  <div class="space-y-3">

    <!-- Área clicable para seleccionar el archivo -->
    <label
      for="archivo-documento"
      class="flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-neutral-300 bg-neutral-50 px-6 py-8 text-center transition hover:border-marca-500 hover:bg-marca-50"
    >
      <UIcon
        name="i-lucide-cloud-upload"
        class="mb-3 size-12 text-marca-600"
      />

      <span class="font-semibold text-profundo-700">
        Haz clic aquí para seleccionar tu archivo
      </span>

      <span class="mt-1 text-sm text-neutral-500">
        PDF, DOCX, JPG o PNG
      </span>

      <span class="mt-1 text-xs text-neutral-400">
        Tamaño máximo: 10 MiB
      </span>

      <input
        id="archivo-documento"
        ref="archivoInput"
        type="file"
        accept=".pdf,.docx,.jpg,.jpeg,.png"
        class="sr-only"
        @change="elegirArchivo"
      >
    </label>

    <!-- Nombre del archivo seleccionado -->
    <div
      v-if="archivo"
      class="flex items-center gap-3 rounded-lg border border-neutral-200 bg-white p-3"
    >
      <UIcon
        name="i-lucide-file-check"
        class="size-6 shrink-0 text-green-600"
      />

      <span class="min-w-0 flex-1 break-all text-sm text-neutral-700">
        {{ archivo.name }}
      </span>

      <UButton
        type="button"
        color="error"
        variant="ghost"
        icon="i-lucide-x"
        aria-label="Quitar archivo seleccionado"
        @click="archivo = null; archivoError = ''; if (archivoInput) archivoInput.value = ''"
      />
    </div>

    <p
      v-if="archivoError"
      class="text-sm text-red-700"
    >
      {{ archivoError }}
    </p>

  </div>
</UFormField>

    </div>
  </template>

  <template #footer>
    <div class="flex w-full justify-end gap-2">
      <UButton
        color="neutral"
        variant="outline"
        :disabled="guardandoDocumento"
        @click="subirAbierto = false"
      >
        Cancelar
      </UButton>

      <UButton
        :loading="guardandoDocumento"
        :disabled="
    segundosEspera > 0 ||
    guardandoDocumento ||
    cargandoTipos"
        icon="i-lucide-send"
        class="w-fit"
        @click="enviarDocumento"
      >
        Enviar
      </UButton>
    </div>
  </template>
</UModal>


<UModal
  v-model:open="edicionEnvioAbierta"
  title="Editar documento"
  description="Modifica los datos del envío o selecciona un archivo nuevo."
>
  <template #body>
    <div class="space-y-4">

      <UFormField label="Cliente">
        <UInput
          :model-value="nombreCliente"
          disabled
          class="w-full"
        />
      </UFormField>

      <UFormField label="Fase" required>
        <USelect
          v-model="faseEdicionId"
          :items="opcionesFase"
          placeholder="Selecciona una fase"
          class="w-full"
          @update:model-value="tareaEdicionId = undefined"
        />
      </UFormField>

      <UFormField label="Tarea relacionada" required>
        <USelect
          v-model="tareaEdicionId"
          :items="opcionesTareaEdicion"
          placeholder="Selecciona una tarea"
          :disabled="!faseEdicionId || !opcionesTareaEdicion.length"
          class="w-full"
        />
      </UFormField>
      

      <UFormField label="Tipo de documento" required>
        <USelect
          v-model="tipoEdicionId"
          :items="opcionesTipoDocumento"
          value-key="value"
          label-key="label"
          placeholder="Selecciona un tipo de documento"
          class="w-full"
        />
      </UFormField>

      <UFormField label="Archivo" required>
        <div class="space-y-3">

          <div
            v-if="!archivoEdicion"
            class="flex items-center gap-3 rounded-lg border border-neutral-200 bg-white p-3"
          >
            <UIcon
              name="i-lucide-file-check"
              class="size-6 shrink-0 text-green-600"
            />
            <span class="min-w-0 flex-1 break-all text-sm text-neutral-700">
              {{ envioEditando?.nombre || 'Archivo actual no disponible' }}
            </span>
          </div>

          <label
            for="archivo-edicion-documento"
            class="flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-neutral-300 bg-neutral-50 px-6 py-8 text-center transition hover:border-marca-500 hover:bg-marca-50"
          >
            <UIcon
              name="i-lucide-cloud-upload"
              class="mb-3 size-12 text-marca-600"
            />

            <span class="font-semibold text-profundo-700">
              Haz clic para seleccionar tu archivo
            </span>

            <span class="mt-1 text-sm text-neutral-500">
              PDF, DOCX, JPG o PNG
            </span>

            <span class="mt-1 text-xs text-neutral-400">
              Tamaño máximo: 10 MiB
            </span>

            <input
              id="archivo-edicion-documento"
              ref="archivoEdicionInput"
              type="file"
              accept=".pdf,.docx,.jpg,.jpeg,.png"
              class="sr-only"
              @change="elegirArchivoEdicion"
            >
          </label>

          <div
            v-if="archivoEdicion"
            class="flex items-center gap-3 rounded-lg border border-neutral-200 bg-white p-3"
          >
            <UIcon
              name="i-lucide-file-check"
              class="size-6 shrink-0 text-green-600"
            />

            <span class="min-w-0 flex-1 break-all text-sm text-neutral-700">
              {{ archivoEdicion.name }}
            </span>

            <UButton
              type="button"
              color="error"
              variant="ghost"
              icon="i-lucide-x"
              aria-label="Quitar archivo nuevo"
              @click="quitarArchivoEdicion"
            />
          </div>

          <p
            v-if="archivoEdicionError"
            class="text-sm text-red-700"
          >
            {{ archivoEdicionError }}
          </p>
        </div>
      </UFormField>

    </div>
  </template>

  <template #footer>
    <div class="flex w-full justify-end gap-2">
      <UButton
        color="neutral"
        variant="outline"
        :disabled="guardandoEdicion"
        @click="edicionEnvioAbierta = false"
      >
        Cancelar
      </UButton>

      <UButton
        icon="i-lucide-save"
        :loading="guardandoEdicion"
  :disabled="
    guardandoEdicion ||
    !!archivoEdicionError ||
    segundosEspera > 0
  "
  @click="actualizarEnvio"
      >
        Actualizar
      </UButton>
    </div>
  </template>
</UModal>

    <UModal
v-model:open="editarAbierto" title="Editar documento"
      description="La edición de metadatos estará disponible en una próxima integración."><template #body>
        <div v-if="editar" class="space-y-4">
          <p>Documento: {{ editar.nombre_archivo_original || 'No disponible' }}</p>
          <p>Tipo: {{ editar.tipo_documento?.nombre || 'No disponible' }}</p>
          <p>Fase: {{ editar.etapa_tramite?.etapas_proceso?.nombre || 'No disponible' }}</p>
          <p data-referencia-solo-lectura>Número de referencia: {{ editar.numero_referencia || 'No disponible' }}</p>
          <UFormField label="Observaciones">
            <UTextarea v-model="observaciones" :maxlength="4000" class="w-full" />
          </UFormField>
        </div>
      </template><template #footer>
        <UButton color="neutral" variant="outline" @click="editar = null">Cancelar</UButton>
        <UButton disabled>Guardar cambios</UButton>
      </template>
    </UModal>
    <UModal
v-model:open="vistaAbierta" :title="vistaNombre" description="Vista previa del documento"
      :ui="{ content: 'sm:max-w-4xl' }">
      <template #body>
        <div class="flex min-h-0 flex-col gap-3">
          <!-- Tarea relacionada -->
          <p class="text-sm text-neutral-600">
  Tarea relacionada:
  <span class="font-semibold text-profundo-700">
    {{ documentoEnvioVisualizado?.tarea || 'No disponible' }}
  </span>
</p>

          <!-- Observaciones -->
          <section class="shrink-0 rounded-lg border border-neutral-200 bg-neutral-50 px-4 py-3">
            <div class="flex items-center gap-2">
              <UIcon name="i-lucide-message-square-text" class="size-4 text-profundo-600" />
              <h3 class="text-sm font-semibold text-profundo-800">
                Observaciones
              </h3>
            </div>

            <p class="mt-1 whitespace-pre-line text-sm text-neutral-600">
              {{ documentoEnvioVisualizado?.observaciones || 'Sin observaciones registradas' }}
            </p>
          </section>

          <!-- Visor del documento -->

          <!-- Imágenes -->
          <img
v-if="vista && vistaMime.startsWith('image/')" :src="vista" :alt="vistaNombre"
            class="mx-auto max-h-[60vh] max-w-full">

          <!-- Word DOCX -->
          <div v-else-if="vista && vistaMime === MIME_DOCX" ref="docxContainer" class="docx-preview-container" />

          <!-- PDF -->
          <iframe
v-else-if="vista && vistaMime === 'application/pdf'" :src="vista" :title="vistaNombre"
            class="h-[60vh] w-full" />

        </div>
      </template>
      <template #footer>
  <div class="flex w-full justify-center">
    <UButton
      v-if="documentoEnvioVisualizado"
      class="flex w-fit"
      :disabled="segundosEspera > 0"
      @click="descargarVersion(
        documentoEnvioVisualizado.versionId,
        documentoEnvioVisualizado.nombre
      )"
    >
      Descargar
    </UButton>

    <UButton
      v-else-if="documentoVisualizado"
      class="flex w-fit"
      :disabled="segundosEspera > 0"
      @click="descargarDocumento(documentoVisualizado)"
    >
      Descargar
    </UButton>
  </div>
</template>
    </UModal>
    <UModal
v-model:open="eliminarAbierto" title="Eliminar documento"
      description="Confirma si deseas eliminar este archivo.">
      <template #body>
        <p>
          ¿Estás seguro de eliminar
          <strong>{{ eliminar?.nombre_archivo_original }}</strong>?
        </p>
      </template>

      <template #footer>
        <UButton color="neutral" variant="outline" @click="eliminar = null">
          Cancelar
        </UButton>

        <UButton color="error" @click="eliminarDocumento">
          Eliminar
        </UButton>
      </template>
    </UModal>
  </section>
</template>
<style scoped>
/* Aquí van los estilos del visor DOCX */
.docx-preview-container {
  position: relative;
  isolation: isolate;
  z-index: 0;
  width: 100%;
  max-height: 60vh;
  min-height: 300px;
  overflow: auto;
  background: #e5e7eb;
  border-radius: 0.5rem;
}

.docx-preview-container :deep(.docx-wrapper) {
  display: flex;
  flex-direction: column;
  align-items: center;
  width: 100%;
  background: #e5e7eb;
  padding: 24px 12px;
}

.docx-preview-container :deep(.docx-wrapper > section.docx) {
  flex: none;
  margin: 0 auto 16px;
  background: white;
  box-shadow: 0 1px 4px rgb(0 0 0 / 15%);
}
</style>
