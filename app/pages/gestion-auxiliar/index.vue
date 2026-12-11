<script setup lang="ts">
import { useGestionAuxiliar } from '~/composables/useGestionAuxiliar'
import type { DocumentoEnvioAuxiliar } from '~/types/gestion-auxiliar'
import AuxiliarResumenCard from '~/components/gestion-auxiliar/AuxiliarResumenCard.vue'
import AuxiliarPanelClientes from '~/components/gestion-auxiliar/AuxiliarPanelClientes.vue'
import AuxiliarPanelTareas from '~/components/gestion-auxiliar/AuxiliarPanelTareas.vue'
import AuxiliarPanelDocumentos from '~/components/gestion-auxiliar/AuxiliarPanelDocumentos.vue'
import VincularAuxiliarModal from '~/components/gestion-auxiliar/VincularAuxiliarModal.vue'
import AsignarClienteModal from '~/components/gestion-auxiliar/AsignarClienteModal.vue'
import NuevaTareaModal from '~/components/gestion-auxiliar/NuevaTareaModal.vue'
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
  cambiarEstadoTarea,
  revisarEnvio,
  descargarDocumento,
  opcionesTarea,
  cargarFasesCliente,
  segundosEspera,
  limiteActivo,
} = useGestionAuxiliar()

const modalVincular = ref(false)
const modalAsignar = ref(false)
const modalTarea = ref(false)
const revision = ref<{ documento: DocumentoEnvioAuxiliar, resultado: 'validado' | 'no_validado' } | null>(null)

const revisionAbierta = computed({
  get: () => revision.value !== null,
  set: (abierto) => { if (!abierto) revision.value = null },
})

const pestanas = [
  { id: 'clientes', etiqueta: 'Clientes asignados' },
  { id: 'tareas', etiqueta: 'Tareas' },
  { id: 'documentos', etiqueta: 'Documentos enviados' },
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

function abrirRevision(documento: DocumentoEnvioAuxiliar, resultado: 'validado' | 'no_validado') {
  if (!esAsesor.value) return
  revision.value = { documento, resultado }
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

      <div class="grid items-start gap-6 lg:grid-cols-[320px_minmax(0,1fr)] xl:grid-cols-[360px_minmax(0,1fr)]">
        <aside class="min-w-0 space-y-4 rounded-xl bg-white p-4 shadow-md sm:p-5 lg:sticky lg:top-6">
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

        <div v-else class="min-w-0 rounded-xl bg-white p-4 shadow-md sm:p-6">
          <div class="flex flex-wrap items-start justify-between gap-4 border-b border-neutral-200 pb-4">
            <div class="flex min-w-0 items-start gap-4">
              <span class="flex size-14 shrink-0 items-center justify-center rounded-full bg-profundo-100 text-lg font-semibold text-profundo-700" aria-hidden="true">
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
              icon="i-lucide-user-plus"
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
                ? 'border-marca-600 text-marca-700'
                : 'border-transparent text-neutral-600 hover:text-profundo-900'"
              @click="cambiarPestana(tab.id)"
            >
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
              :bloqueado="limiteActivo()"
              :opciones="opcionesTarea"
              :cambiar-estado="cambiarEstadoTarea"
              @nueva="abrirNuevaTarea"
            />

            <AuxiliarPanelDocumentos
              v-else
              :documentos="documentos"
              :estado="estadoDocumentos"
              :error="errorDocumentos"
              :parciales="documentosParciales"
              :es-asesor="esAsesor"
              :bloqueado="limiteActivo()"
              :segundos-espera="segundosEspera"
              :reintentar="cargarDocumentos"
              :descargar="descargar"
              @revisar="abrirRevision"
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

    <RevisarEnvioModal
      v-model:open="revisionAbierta"
      :documento="revision?.documento ?? null"
      :resultado="revision?.resultado ?? 'validado'"
      :bloqueado="limiteActivo()"
      :revisar="revisarEnvio"
    />
  </section>
</template>
