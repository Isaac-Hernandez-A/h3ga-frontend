<script setup lang="ts">
import { useGestionAuxiliar } from '~/composables/useGestionAuxiliar'
import type { DocumentoEnvioAuxiliar } from '~/types/gestion-auxiliar'
import type { TareaAuxiliarGestion } from '~/types/gestion-auxiliar-api'
import { mensajeErrorOperacion } from '~/utils/gestion-auxiliar'
import AuxiliarResumenCard from '~/components/gestion-auxiliar/AuxiliarResumenCard.vue'
import AuxiliarPanelClientes from '~/components/gestion-auxiliar/AuxiliarPanelClientes.vue'
import AuxiliarPanelTareas from '~/components/gestion-auxiliar/AuxiliarPanelTareas.vue'
import AuxiliarPanelDocumentos from '~/components/gestion-auxiliar/AuxiliarPanelDocumentos.vue'
import VincularAuxiliarModal from '~/components/gestion-auxiliar/VincularAuxiliarModal.vue'
import AsignarClienteModal from '~/components/gestion-auxiliar/AsignarClienteModal.vue'
import NuevaTareaModal from '~/components/gestion-auxiliar/NuevaTareaModal.vue'
import EditarTareaModal from '~/components/gestion-auxiliar/EditarTareaModal.vue'
import RevisarEnvioModal from '~/components/gestion-auxiliar/RevisarEnvioModal.vue'

definePageMeta({ titulo: 'Gestión auxiliar' })

const {
  auxiliaresVisibles,
  auxiliaresFiltrados,
  auxiliarSeleccionado,
  auxiliarSeleccionadoId,
  busqueda,
  filtro,
  pestana,
  estado,
  error,
  errorClientes,
  errorDisponibles,
  esAsesor,
  esAuxiliar,
  clientesSeleccionados,
  clientesActivos,
  clientesDisponiblesParaAsignar,
  clientesDisponiblesParaAuxiliar,
  clientesParaTarea,
  tareasSeleccionadas,
  auxiliaresParaVincular,
  documentos,
  estadoDocumentos,
  errorDocumentos,
  documentosParciales,
  fasesPorCliente,
  cargar,
  cargarAuxiliaresDisponibles,
  cargarClientesAsesor,
  cargarDocumentos,
  seleccionarAuxiliar,
  vincularAuxiliar,
  asignarCliente,
  cambiarActivoAsignacion,
  crearTarea,
editarTarea,
eliminarTarea,
revisarEnvio,
  descargarDocumento,
  cargarFasesCliente,
  segundosEspera,
  limiteActivo,
  guardarObservaciones,
  
} = useGestionAuxiliar()

const modalVincular = ref(false)
const modalAsignar = ref(false)
const modalTarea = ref(false)
const modalEditarTarea = ref(false)
const tareaEditando = ref<TareaAuxiliarGestion | null>(null)

const modalEliminarTarea = ref(false)
const tareaEliminando = ref<TareaAuxiliarGestion | null>(null)
const eliminandoTarea = ref(false)
const errorEliminarTarea = ref('')

const modalCancelarDocumento = ref(false)
const documentoCancelando = ref<DocumentoEnvioAuxiliar | null>(null)
const cancelandoDocumento = ref(false)
const errorCancelarDocumento = ref('')

const modalNoValidarDocumento = ref(false)
const documentoNoValidando = ref<DocumentoEnvioAuxiliar | null>(null)
const motivoNoValidacion = ref('')
const noValidandoDocumento = ref(false)
const errorNoValidacion = ref('')

const validandoDocumento = ref(false)

const revision = ref<DocumentoEnvioAuxiliar | null>(null)
const observacionesAbiertas = ref(false)
const guardandoObservaciones = ref(false)
const toast = useToast()

const revisionAbierta = computed({
  get: () => observacionesAbiertas.value,
  set: (abierto) => { observacionesAbiertas.value = abierto },
})

const pestanas = [
  { id: 'clientes', etiqueta: 'Clientes asignados', icono: 'i-lucide-users-round' },
  { id: 'tareas', etiqueta: 'Tareas', icono: 'i-lucide-list-checks' },
  { id: 'documentos', etiqueta: 'Documentos enviados', icono: 'i-lucide-file-text' },
] as const

const mensajesCarga: Record<number, string> = {
  401: 'La sesión de Gestión venció. Inicia sesión de nuevo.',
  403: 'No tienes permiso para consultar los auxiliares.',
  429: 'Se alcanzó el límite de solicitudes. Espera un momento antes de reintentar.',
  0: 'No se pudo conectar con el servidor de Gestión.',
}

function mensajeCarga(status: number | null): string {
  return (status !== null ? mensajesCarga[status] : '') || 'No se pudieron cargar los auxiliares. Inténtalo de nuevo.'
}

function mensajeRecurso(status: number | null, recurso: string): string {
  if (status === 429) return `Se alcanzó el límite de solicitudes al cargar ${recurso}.`
  if (status === 403) return `No tienes permiso para consultar ${recurso}.`
  if (status === 401) return 'La sesión de Gestión venció. Inicia sesión de nuevo.'
  return `No se pudieron cargar ${recurso}. Inténtalo de nuevo.`
}

function abrirVincular() {
  if (!esAsesor.value) return
  modalVincular.value = true
}

function abrirAsignar() {
  if (!esAsesor.value || !auxiliarSeleccionado.value) return
  modalAsignar.value = true
}

function abrirNuevaTarea() {
  if (!esAsesor.value || !auxiliarSeleccionado.value) return
  modalTarea.value = true
}

function abrirEditarTarea(tarea: TareaAuxiliarGestion) {
  if (!esAsesor.value || limiteActivo()) return

  if (
    !['pendiente', 'en_proceso', 'correcciones'].includes(tarea.estatus)
  ) return

  tareaEditando.value = tarea
  modalEditarTarea.value = true
}

function tareaActualizada() {
  toast.add({
    title: 'Tarea actualizada',
    description: 'Los cambios se guardaron correctamente.',
    color: 'success',
  })
}

function abrirEliminarTarea(tarea: TareaAuxiliarGestion) {
  if (!esAsesor.value || limiteActivo()) return

  if (
    !['pendiente', 'en_proceso', 'correcciones'].includes(tarea.estatus)
  ) return

  tareaEliminando.value = tarea
  errorEliminarTarea.value = ''
  modalEliminarTarea.value = true
}

async function confirmarEliminarTarea() {
  const tarea = tareaEliminando.value

  if (
    !tarea ||
    !esAsesor.value ||
    eliminandoTarea.value ||
    limiteActivo()
  ) return

  eliminandoTarea.value = true
  errorEliminarTarea.value = ''

  try {
    await eliminarTarea(tarea.id)

    modalEliminarTarea.value = false
    tareaEliminando.value = null

    toast.add({
      title: 'Tarea eliminada',
      description: 'La tarea se eliminó correctamente.',
      color: 'success',
    })
  }
  catch (e) {
    errorEliminarTarea.value = mensajeErrorOperacion(e)
  }
  finally {
    eliminandoTarea.value = false
  }
}


function abrirRevision(documento: DocumentoEnvioAuxiliar) {
  if (!esAsesor.value) return
  revision.value = documento
  observacionesAbiertas.value = true
}
async function guardarRevisionObservaciones(
  documento: DocumentoEnvioAuxiliar,
  comentario: string
) {
  if (
    !esAsesor.value ||
    guardandoObservaciones.value ||
    limiteActivo()
  ) return

  guardandoObservaciones.value = true

  try {
    await guardarObservaciones(
      documento.id,
      comentario
    )

    observacionesAbiertas.value = false
    revision.value = null

    toast.add({
      title: 'Observaciones guardadas',
      description: 'Las observaciones se guardaron correctamente.',
      color: 'success',
    })

    await cargarDocumentos()
  }
  catch (e) {
    toast.add({
      title: 'No se pudieron guardar las observaciones',
      description: mensajeErrorOperacion(e),
      color: 'error',
    })
  }
  finally {
    guardandoObservaciones.value = false
  }
}

function abrirNoValidarDocumento(documento: DocumentoEnvioAuxiliar) {
  if (
    !esAsesor.value ||
    limiteActivo() ||
    noValidandoDocumento.value ||
    documento.esFinal ||
    documento.estado !== 'pendiente' ||
    !documento.versionId
  ) return

  documentoNoValidando.value = documento
  motivoNoValidacion.value = ''
  errorNoValidacion.value = ''
  modalNoValidarDocumento.value = true
}

async function confirmarNoValidarDocumento() {
  const documento = documentoNoValidando.value

  if (
    !documento ||
    !esAsesor.value ||
    limiteActivo() ||
    noValidandoDocumento.value ||
    documento.esFinal ||
    documento.estado !== 'pendiente' ||
    !documento.versionId
  ) return

  const comentario = motivoNoValidacion.value.trim()

  if (!comentario) {
    errorNoValidacion.value = 'Escribe el motivo de la no validación.'
    return
  }

  if (comentario.length > 4000) {
    errorNoValidacion.value = 'El motivo no puede superar los 4000 caracteres.'
    return
  }

  noValidandoDocumento.value = true
  errorNoValidacion.value = ''

  try {
    await revisarEnvio(documento.id, 'no_validado', comentario)

    modalNoValidarDocumento.value = false
    documentoNoValidando.value = null
    motivoNoValidacion.value = ''

    toast.add({
      title: 'Documento no validado',
      description: 'El auxiliar podrá corregir el documento y enviar una nueva versión.',
      color: 'success'
    })
  } catch (e) {
    errorNoValidacion.value = mensajeErrorOperacion(e)
  } finally {
    noValidandoDocumento.value = false
  }
}

async function validarDocumento(documento: DocumentoEnvioAuxiliar) {

  if (
    !esAsesor.value ||
    limiteActivo() ||
    validandoDocumento.value ||
    cancelandoDocumento.value ||
    documento.esFinal ||
    documento.estado !== 'pendiente' ||
    !documento.versionId
  ) return

  validandoDocumento.value = true

  try {
    await revisarEnvio(documento.id, 'validado')

    toast.add({
      title: 'Documento validado',
      description: 'El documento se validó correctamente.',
      color: 'success',
    })
  }
  catch (e) {
    toast.add({
      title: 'No se pudo validar el documento',
      description: mensajeErrorOperacion(e),
      color: 'error',
    })
  }
  finally {
    validandoDocumento.value = false
  }
}

function abrirCancelarDocumento(documento: DocumentoEnvioAuxiliar) {
  if (
    !esAsesor.value ||
    limiteActivo() ||
    validandoDocumento.value ||
    cancelandoDocumento.value ||
    documento.esFinal ||
    !['pendiente', 'no_validado'].includes(documento.estado)
  ) return

  documentoCancelando.value = documento
  errorCancelarDocumento.value = ''
  modalCancelarDocumento.value = true
}

async function confirmarCancelarDocumento() {
  const documento = documentoCancelando.value

  if (
    !documento ||
    !esAsesor.value ||
    cancelandoDocumento.value ||
    validandoDocumento.value ||
    limiteActivo()
  ) return

  cancelandoDocumento.value = true
  errorCancelarDocumento.value = ''

  try {
    await revisarEnvio(documento.id, 'cancelado')

    modalCancelarDocumento.value = false
    documentoCancelando.value = null

    toast.add({
      title: 'Documento cancelado',
      description: 'El envío fue cancelado y su historial se conservó.',
      color: 'success',
    })
  }
  catch (e) {
    errorCancelarDocumento.value = mensajeErrorOperacion(e)
  }
  finally {
    cancelandoDocumento.value = false
  }
}

async function descargar(documento: DocumentoEnvioAuxiliar) {
  if (!documento.versionId) return
  await descargarDocumento(documento.versionId, documento.nombreArchivo)
}

function cambiarPestana(valor: 'clientes' | 'tareas' | 'documentos') {
  pestana.value = valor
}
</script>

<template>
  <section class="space-y-6">
    <div class="flex flex-wrap items-start justify-between gap-3">
      <p class="max-w-2xl text-neutral-600">
        Administra los auxiliares que apoyan en la documentación de tus clientes.
      </p>
      <UButton
        v-if="esAsesor"
        icon="i-lucide-user-plus"
        data-accion="abrir-vincular"
        :disabled="limiteActivo()"
        class="bg-white hover:bg-profundo-200 text-black border-2 border-profundo-200"
        @click="abrirVincular"
      >
        Vincular auxiliar
      </UButton>
    </div>

    <p v-if="estado === 'pending'" role="status" class="rounded-xl bg-white p-12 text-center text-neutral-600 shadow-sm">
      Cargando auxiliares…
    </p>

    <div v-else-if="estado === 'error'" role="alert" class="rounded-xl bg-white p-8 text-center shadow-sm">
      <p class="text-red-700">{{ mensajeCarga(error) }}</p>
      <p v-if="error === 429 && segundosEspera > 0" class="mt-2 text-sm text-neutral-600">
        Puedes reintentar en {{ segundosEspera }} segundos.
      </p>
      <UButton
        color="neutral"
        variant="outline"
        class="mt-3"
        :disabled="limiteActivo() || (error === 429 && segundosEspera > 0)"
        @click="cargar"
      >
        Reintentar
      </UButton>
    </div>

    <template v-else>
      <div
        v-if="esAsesor && (errorClientes !== null || errorDisponibles !== null)"
        class="space-y-2"
      >
        <div v-if="errorClientes !== null" role="alert" class="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">
          <span>{{ mensajeRecurso(errorClientes, 'tus clientes') }}</span>
          <UButton size="xs" color="warning" variant="outline" :disabled="limiteActivo()" @click="cargarClientesAsesor">
            Reintentar
          </UButton>
        </div>
        <div v-if="errorDisponibles !== null" role="alert" class="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">
          <span>{{ mensajeRecurso(errorDisponibles, 'los auxiliares disponibles') }}</span>
          <UButton size="xs" color="warning" variant="outline" :disabled="limiteActivo()" @click="cargarAuxiliaresDisponibles">
            Reintentar
          </UButton>
        </div>
      </div>

      <div class="grid min-w-0 grid-cols-1 items-start gap-6 min-[1025px]:grid-cols-[minmax(0,1fr)_minmax(0,3fr)]">
        <aside class="min-w-0 w-full space-y-4 rounded-xl bg-white p-4 shadow-md sm:p-5">
          <div class="flex items-baseline justify-between gap-3">
            <div>
              <h2 class="font-display text-xl font-semibold text-profundo-900">Mis auxiliares</h2>
              <p class="text-sm text-neutral-600">
                {{ auxiliaresVisibles.length }} {{ auxiliaresVisibles.length === 1 ? 'vinculado' : 'vinculados' }}
              </p>
            </div>
          </div>

          <label class="block text-sm font-medium text-profundo-700">
            Buscar
            <UInput
              v-model="busqueda"
              icon="i-lucide-search"
              placeholder="Buscar por nombre..."
              aria-label="Buscar auxiliar por nombre"
              class="mt-1 w-full"
            />
          </label>

          <label class="block text-sm font-medium text-profundo-700">
            Filtrar
            <select
              v-model="filtro"
              name="filtro-auxiliares"
              class="mt-1 block w-full rounded-lg border border-neutral-300 bg-white px-3 py-2 text-neutral-900"
            >
              <option value="todos">Todos los auxiliares</option>
              <option value="con-clientes">Con clientes asignados</option>
              <option value="sin-clientes">Sin clientes asignados</option>
            </select>
          </label>

          <p v-if="auxiliaresFiltrados.length === 0" class="rounded-lg border border-dashed border-neutral-300 p-6 text-center text-sm text-neutral-600">
            {{ auxiliaresVisibles.length === 0
              ? (esAuxiliar ? 'No tienes una vinculación activa.' : 'Todavía no has vinculado auxiliares.')
              : 'No se encontraron auxiliares con ese filtro.' }}
          </p>

          <ul v-else class="space-y-2">
            <li v-for="auxiliar in auxiliaresFiltrados" :key="auxiliar.id">
              <AuxiliarResumenCard
                :auxiliar="auxiliar"
                :seleccionado="auxiliar.id === auxiliarSeleccionadoId"
                @seleccionar="seleccionarAuxiliar"
              />
            </li>
          </ul>
        </aside>

        <div v-if="!auxiliarSeleccionado" class="rounded-xl bg-white p-10 text-center shadow-sm">
          <UIcon name="i-lucide-users-round" class="mx-auto size-12 text-neutral-400" />
          <p class="mt-3 text-neutral-600">
            {{ esAuxiliar
              ? 'No tienes una vinculación activa con clientes.'
              : 'Selecciona un auxiliar o vincula uno para administrar sus clientes, tareas y documentos.' }}
          </p>
          <UButton v-if="esAsesor" class="mt-4" icon="i-lucide-user-plus" @click="abrirVincular">
            Vincular auxiliar
          </UButton>
        </div>

        <div v-else class="min-w-0 w-full rounded-xl bg-white p-4 shadow-md sm:p-6">
          <div class="flex flex-wrap items-start justify-between gap-4 border-b border-neutral-200 pb-4">
            <div class="flex min-w-0 items-start gap-4">
              <span class="flex size-14 shrink-0 items-center justify-center rounded-full bg-acento-300 text-lg font-semibold text-profundo-900" aria-hidden="true">
                {{ auxiliarSeleccionado.iniciales }}
              </span>
              <div class="min-w-0">
                <h2 class="break-words font-display text-xl font-semibold text-profundo-900">
                  {{ auxiliarSeleccionado.nombre }}
                </h2>
                <p v-if="auxiliarSeleccionado.correo" class="mt-0.5 break-all text-sm text-neutral-600">
                  {{ auxiliarSeleccionado.correo }}
                </p>
                <div class="mt-3 flex flex-wrap gap-x-8 gap-y-2">
                  <div>
                    <p class="text-xl font-semibold text-profundo-900">{{ clientesActivos.length }}</p>
                    <p class="text-xs font-medium uppercase tracking-wide text-neutral-500">Clientes asignados</p>
                  </div>
                  <div>
                    <p class="text-xl font-semibold text-profundo-900">{{ auxiliarSeleccionado.tareasPendientes }}</p>
                    <p class="text-xs font-medium uppercase tracking-wide text-neutral-500">Tareas pendientes</p>
                  </div>
                </div>
              </div>
            </div>
            <UButton
              v-if="esAsesor"
              icon="i-lucide-smile-plus"
              data-accion="abrir-asignar-cliente"
              :disabled="limiteActivo() || clientesDisponiblesParaAsignar.length === 0"
              @click="abrirAsignar"
            >
              Asignar cliente
            </UButton>
          </div>

          <div role="tablist" aria-label="Secciones del auxiliar" class="mt-2 flex flex-wrap gap-6 border-b border-neutral-200">
            <button
              v-for="tab in pestanas"
              :key="tab.id"
              type="button"
              role="tab"
              :aria-selected="pestana === tab.id"
              :data-pestana="tab.id"
              class="-mb-px border-b-2 px-0.5 py-3 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-marca-600"
              :class="pestana === tab.id
                ? 'border-marca-500 text-profundo-900'
                : 'border-transparent text-neutral-600 hover:text-profundo-900'"
              @click="cambiarPestana(tab.id)"
            >
              <UIcon :name="tab.icono" class="mr-1.5 inline-block size-4 align-text-bottom" />
              {{ tab.etiqueta }}
            </button>
          </div>

          <div class="pt-5">
            <AuxiliarPanelClientes
              v-if="pestana === 'clientes'"
              :clientes="clientesSeleccionados"
              :puede-gestionar="esAsesor"
              :bloqueado="limiteActivo()"
              :cambiar-activo="cambiarActivoAsignacion"
            />

            <AuxiliarPanelTareas
  v-else-if="pestana === 'tareas'"
  :tareas="tareasSeleccionadas"
  :fases-por-cliente="fasesPorCliente"
  :puede-crear="esAsesor"
  :bloqueado="limiteActivo() || eliminandoTarea"
  @nueva="abrirNuevaTarea"
  @editar="abrirEditarTarea"
  @eliminar="abrirEliminarTarea"
/>

            <AuxiliarPanelDocumentos
  v-else
  :documentos="documentos"
  :estado="estadoDocumentos"
  :error="errorDocumentos"
  :parciales="documentosParciales"
  :es-asesor="esAsesor"
  :bloqueado="limiteActivo() || cancelandoDocumento || validandoDocumento || noValidandoDocumento"
  :segundos-espera="segundosEspera"
  :reintentar="cargarDocumentos"
  :descargar="descargar"
  @observaciones="abrirRevision"
  @validar="validarDocumento"
  @cancelar="abrirCancelarDocumento"
  @no-validar="abrirNoValidarDocumento"
/>
          </div>
        </div>
      </div>
    </template>

    <VincularAuxiliarModal
      v-model:open="modalVincular"
      :auxiliares="auxiliaresParaVincular"
      :clientes-para-auxiliar="clientesDisponiblesParaAuxiliar"
      :bloqueado="limiteActivo()"
      :vincular="vincularAuxiliar"
    />

    <AsignarClienteModal
      v-model:open="modalAsignar"
      :auxiliar-nombre="auxiliarSeleccionado?.nombre ?? ''"
      :clientes="clientesDisponiblesParaAsignar"
      :bloqueado="limiteActivo()"
      :asignar="asignarCliente"
    />

    <NuevaTareaModal
      v-model:open="modalTarea"
      :clientes="clientesParaTarea"
      :bloqueado="limiteActivo()"
      :cargar-fases="cargarFasesCliente"
      :crear="crearTarea"
    />
    <EditarTareaModal
  v-model:open="modalEditarTarea"
  :tarea="tareaEditando"
  :bloqueado="limiteActivo()"
  :cargar-fases="cargarFasesCliente"
  :guardar="editarTarea"
  @actualizada="tareaActualizada"
/>
<UModal
  v-model:open="modalEliminarTarea"
  title="Eliminar tarea"
  :dismissible="!eliminandoTarea"
  :close="!eliminandoTarea"
>
  <template #body>
    <div class="space-y-4">
      <div class="flex items-start gap-3">
        <div class="rounded-full bg-red-100 p-3">
          <UIcon
            name="i-lucide-trash-2"
            class="size-6 text-red-600"
          />
        </div>

        <div class="min-w-0">
          <p class="font-medium text-profundo-900">
            ¿Deseas eliminar esta tarea?
          </p>

          <p class="mt-1 break-words text-sm text-neutral-600">
            {{ tareaEliminando?.titulo }}
          </p>
        </div>
      </div>

      <p class="text-sm text-neutral-600">
        Esta acción no se puede deshacer. Solo se pueden
        eliminar tareas que no tengan envíos documentales
        asociados.
      </p>

      <p
        v-if="errorEliminarTarea"
        role="alert"
        class="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800"
      >
        {{ errorEliminarTarea }}
      </p>
    </div>
  </template>

  <template #footer>
    <div class="flex w-full justify-end gap-3">
      <UButton
        color="neutral"
        variant="outline"
        :disabled="eliminandoTarea"
        @click="modalEliminarTarea = false"
      >
        Volver
      </UButton>

      <UButton
        color="error"
        icon="i-lucide-trash-2"
        :loading="eliminandoTarea"
        :disabled="limiteActivo() || !tareaEliminando"
        data-accion="confirmar-eliminar-tarea"
        @click="confirmarEliminarTarea"
      >
        Eliminar tarea
      </UButton>
    </div>
  </template>
</UModal>

<UModal
  v-model:open="modalCancelarDocumento"
  title="Cancelar documento"
  :dismissible="!cancelandoDocumento"
  :close="!cancelandoDocumento"
>
  <template #body>
    <div class="space-y-4">
      <div class="flex items-start gap-3">
        <div class="rounded-full bg-red-100 p-3">
          <UIcon
            name="i-lucide-file-x"
            class="size-6 text-red-600"
          />
        </div>

        <div class="min-w-0">
          <p class="font-medium text-profundo-900">
            ¿Deseas cancelar este documento?
          </p>

          <p class="mt-1 break-words text-sm text-neutral-600">
            {{ documentoCancelando?.nombreArchivo }}
          </p>
        </div>
      </div>

      <p class="text-sm text-neutral-600">
        El envío quedará marcado como cancelado y no
        podrá volver a editarse ni validarse.
      </p>

      <p class="text-sm text-neutral-600">
        Los archivos, las versiones y las observaciones
        anteriores se conservarán. La tarea relacionada
        no será cancelada.
      </p>

      <p
        v-if="errorCancelarDocumento"
        role="alert"
        class="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800"
      >
        {{ errorCancelarDocumento }}
      </p>
    </div>
  </template>

  <template #footer>
    <div class="flex w-full justify-end gap-3">
      <UButton
        color="neutral"
        variant="outline"
        :disabled="cancelandoDocumento"
        @click="modalCancelarDocumento = false"
      >
        Volver
      </UButton>

      <UButton
        color="error"
        icon="i-lucide-x"
        :loading="cancelandoDocumento"
        :disabled="limiteActivo() || !documentoCancelando"
        data-accion="confirmar-cancelar-documento"
        @click="confirmarCancelarDocumento"
      >
        Cancelar documento
      </UButton>
    </div>
  </template>
</UModal>
<UModal
  v-model:open="modalNoValidarDocumento"
  title="No validar documento"
  description="Indica las correcciones que debe realizar el auxiliar."
  :dismissible="!noValidandoDocumento"
  :close="!noValidandoDocumento"
>
  <template #body>
    <div class="space-y-4">
      <div class="rounded-lg bg-neutral-100 p-3">
        <p class="text-sm text-neutral-500">
          Documento seleccionado
        </p>

        <p class="font-semibold text-profundo-700">
          {{ documentoNoValidando?.titulo }}
        </p>

        <p class="text-sm text-neutral-600">
          {{ documentoNoValidando?.nombreArchivo }}
        </p>
      </div>

      <p class="text-sm text-neutral-600">
        El documento quedará como No validado.
        El auxiliar podrá corregirlo y enviar una nueva versión.
      </p>

      <UFormField
        label="Motivo de la no validación"
        required
      >
        <UTextarea
          v-model="motivoNoValidacion"
          placeholder="Describe las correcciones necesarias..."
          :rows="5"
          :maxlength="4000"
          :disabled="noValidandoDocumento"
          class="w-full"
        />
      </UFormField>

      <p class="text-right text-xs text-neutral-500">
        {{ motivoNoValidacion.length }}/4000 caracteres
      </p>

      <p
        v-if="errorNoValidacion"
        role="alert"
        class="text-sm text-red-600"
      >
        {{ errorNoValidacion }}
      </p>
    </div>
  </template>

  <template #footer>
    <div class="flex w-full justify-end gap-2">
      <UButton
        color="neutral"
        variant="outline"
        :disabled="noValidandoDocumento"
        @click="modalNoValidarDocumento = false"
      >
        Volver
      </UButton>

      <UButton
        color="warning"
        icon="i-lucide-circle-x"
        :loading="noValidandoDocumento"
        :disabled="!motivoNoValidacion.trim() || noValidandoDocumento || limiteActivo()"
        @click="confirmarNoValidarDocumento"
      >
        No validar documento
      </UButton>
    </div>
  </template>
</UModal>
    <RevisarEnvioModal
  v-model:open="revisionAbierta"
  :documento="revision"
  :guardando="guardandoObservaciones"
  @guardar="guardarRevisionObservaciones"
/>
  </section>
</template>
