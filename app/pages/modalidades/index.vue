<script setup lang="ts">
import { nombresModalidad } from '~/components/modalidades/datos'
import { useModalidadesApi } from '~/composables/useModalidadesApi'
import type { ClienteListadoBackend, ModalidadBackend, RespuestaClientes } from '~/types/modalidades-api'
import { estadoGeneralAplicacion, etiquetaSeguimiento, fechaVisible, modalidadBackend, nombreCompletoModalidades, primeraCitaAplicacion } from '~/utils/modalidades-api'
import { ApiError } from '~/utils/api-error'
import { useGestionSessionStore } from '~/stores/gestion-session'

definePageMeta({ titulo: 'Modalidades' })
const api = useModalidadesApi()
const sesion = useGestionSessionStore()
const asesor = computed(() => [sesion.usuario?.nombre, sesion.usuario?.apellido_paterno, sesion.usuario?.apellido_materno].filter(Boolean).join(' ') || 'No disponible')
const respuesta = ref<RespuestaClientes | null>(null)
const cargando = ref(false)
const error = ref('')
const clientesModalidades = computed(() => respuesta.value?.data ?? [])
const busqueda = ref('')
const estatusId = ref('')
const desde = ref('')
const hasta = ref('')
const pestana = ref<'todas' | ModalidadBackend | 'mixto'>('todas')
const pagina = ref(1)
const catalogos = ref<import('~/types/modalidades-api').CatalogosModalidades | null>(null)
const fechasInvalidas = computed(() => !!desde.value && !!hasta.value && desde.value > hasta.value)
const tabs = [
  { id: 'todas', nombre: 'Todas' }, { id: modalidadBackend.m10, nombre: 'Modalidad 10' },
  { id: modalidadBackend.m40, nombre: 'Modalidad 40' }, { id: modalidadBackend.m40r, nombre: 'Modalidad 40 retroactiva' },
  { id: 'mixto', nombre: 'Mixto' },
] as const
let solicitud = 0
async function consultar() {
  const actual = ++solicitud
  if (fechasInvalidas.value) { respuesta.value = null; cargando.value = false; error.value = ''; return }
  cargando.value = true; error.value = ''; respuesta.value = null
  try {
    const data = await api.clientes({ page: pagina.value, limit: 20, q: busqueda.value.trim() || undefined,
      modalidad: pestana.value !== 'todas' && pestana.value !== 'mixto' ? pestana.value : undefined,
      fecha_desde: desde.value || undefined, fecha_hasta: hasta.value || undefined,
      estatus_id: estatusId.value ? Number(estatusId.value) : undefined })
    if (actual === solicitud) respuesta.value = data
  } catch (e) {
    if (e instanceof ApiError && e.status === 401) sesion.cerrarSesion()
    if (actual === solicitud) error.value = e instanceof ApiError ? e.status === 401 ? 'Sesión expirada. Inicia sesión nuevamente.' : e.status === 403 ? 'Acceso denegado.' : e.status === 0 ? 'No se pudo conectar con Gestión.' : 'No se pudo consultar Modalidades.' : 'No se pudo consultar Modalidades.'
  } finally { if (actual === solicitud) cargando.value = false }
}
watch([busqueda, estatusId, desde, hasta, pestana], () => { pagina.value = 1; consultar() })
watch(pagina, consultar)
onMounted(async () => { consultar(); try { catalogos.value = await api.catalogos() } catch { /* El listado sigue disponible sin catálogo. */ } })
function limpiar() { busqueda.value = ''; estatusId.value = ''; desde.value = ''; hasta.value = ''; pestana.value = 'todas' }
function modalidadNombre(id: ModalidadBackend) { return nombresModalidad[{ modalidad_10: 'm10', modalidad_40: 'm40', modalidad_40_retroactiva: 'm40r' }[id] as keyof typeof nombresModalidad] }
function cita(cliente: ClienteListadoBackend) { return primeraCitaAplicacion(cliente.seguimiento) }
</script>

<template>
  <section class="space-y-6 text-profundo-500">
    <div class="flex flex-wrap items-start justify-between gap-4">
      <div><h2 class="font-display text-2xl font-semibold">Clientes por modalidad</h2><p class="text-sm text-neutral-600">Consulta y da seguimiento a los trámites asignados desde Diagnósticos.</p></div>
      <div class="flex items-center gap-3 rounded-xl border-2 border-neutral-200 bg-white px-4 py-2 text-sm"><strong class="rounded-lg bg-acento-200 px-3 py-2 text-acento-800">{{ respuesta?.pagination.total ?? '—' }}</strong> Clientes activos</div>
    </div>
    <div class="rounded-xl border border-neutral-200 bg-white p-4 shadow-sm">
      <div class="grid gap-3 md:grid-cols-2 xl:grid-cols-[minmax(180px,1fr)_auto_auto_auto] xl:items-end">
        <label class="block text-sm">Buscar cliente<input v-model="busqueda" type="search" placeholder="Buscar..." class="mt-1 w-full rounded-md border border-neutral-300 px-3 py-2 focus-visible:outline-2 focus-visible:outline-marca-600"></label>
        <label class="block text-sm">Estatus<select v-model="estatusId" :disabled="!catalogos" class="mt-1 block w-full rounded-md border border-neutral-300 bg-white px-3 py-2 focus-visible:outline-2 focus-visible:outline-marca-600"><option value="">Todos</option><option v-for="item in catalogos?.estatus ?? []" :key="item.id" :value="String(item.id)">{{ item.etiqueta }}</option></select></label>
        <label class="block text-sm">Cita IMSS desde<input v-model="desde" type="date" class="mt-1 block w-full rounded-md border border-neutral-300 bg-white px-3 py-2 focus-visible:outline-2 focus-visible:outline-marca-600"></label>
        <label class="block text-sm">Cita IMSS hasta<input v-model="hasta" type="date" class="mt-1 block w-full rounded-md border border-neutral-300 bg-white px-3 py-2 focus-visible:outline-2 focus-visible:outline-marca-600"></label>
      </div>
      <div class="mt-2 flex justify-end gap-3 text-sm text-neutral-500"><span>Mostrando <strong class="text-profundo-500">{{ clientesModalidades.length }}</strong> de <strong class="text-profundo-500">{{ respuesta?.pagination.total ?? 0 }}</strong> clientes</span><UButton variant="link" color="neutral" @click="limpiar">Limpiar filtros</UButton></div>
      <p v-if="fechasInvalidas" role="alert" class="text-sm text-red-700">La fecha inicial debe ser anterior a la final.</p>
    </div>
    <div class="flex gap-2 overflow-x-auto border-b-2 border-neutral-200" role="tablist" aria-label="Filtrar modalidades"><UButton v-for="tab in tabs" :key="tab.id" role="tab" :aria-selected="pestana === tab.id" variant="link" color="neutral" class="shrink-0 border-b-2" :disabled="tab.id === 'mixto'" :title="tab.id === 'mixto' ? 'El backend solo admite combinaciones específicas' : undefined" :class="pestana === tab.id ? 'border-acento-500 text-profundo-500' : 'border-transparent text-profundo-400'" @click="pestana = tab.id">{{ tab.nombre }}</UButton></div>
    <p v-if="cargando" role="status" class="rounded-xl bg-white p-8 text-center">Cargando clientes…</p>
    <p v-else-if="error" role="alert" class="rounded-xl bg-white p-8 text-center text-red-700">{{ error }} <UButton variant="link" color="neutral" @click="consultar">Reintentar</UButton></p>
    <p v-else class="text-sm">{{ respuesta?.pagination.total ?? 0 }} clientes encontrados</p>
    <div v-if="!cargando && !error && clientesModalidades.length" class="grid gap-5 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
      <article
  v-for="cliente in clientesModalidades"
  :key="cliente.id"
  class="flex min-w-0 flex-col rounded-xl border-2 border-neutral-200 bg-white p-4 shadow-sm"
>
  <!-- Icono, nombre del cliente y estado general -->
  <div class="flex items-center gap-3">
    <UIcon
      name="i-lucide-circle-user-round"
      mode="svg"
      class="size-10 shrink-0 text-profundo-500"
    />

    <h3 class="min-w-0 flex-1 break-words text-sm font-semibold leading-tight text-profundo-500">
      {{ nombreCompletoModalidades(cliente) }}
    </h3>

    <span
  class="shrink-0 whitespace-nowrap rounded border px-2 py-0.5 text-[11px] font-medium"
  :class="{
    'border-green-500 bg-green-100 text-green-700':
      estadoGeneralAplicacion(cliente.seguimiento) === 'FINALIZADO',

    'border-red-400 bg-red-100 text-red-600':
      estadoGeneralAplicacion(cliente.seguimiento) === 'CANCELADO',

    'border-yellow-500 bg-yellow-100 text-yellow-700':
      estadoGeneralAplicacion(cliente.seguimiento) === 'PENDIENTE',

    'border-marca-500 bg-marca-50 text-marca-700':
      estadoGeneralAplicacion(cliente.seguimiento) === 'EN PROCESO',

    'border-neutral-300 bg-neutral-100 text-neutral-500':
      !estadoGeneralAplicacion(cliente.seguimiento)
  }"
>
  {{ estadoGeneralAplicacion(cliente.seguimiento) ?? 'No disponible' }}
</span>
  </div>

  <!-- Cuadro del asesor -->
  <div class="mt-4 w-full rounded-lg border border-marca-400 bg-marca-50 px-3 py-2.5">
    <div class="flex items-center gap-2 text-sm text-profundo-400">
      <UIcon
        name="i-lucide-circle-user-round"
        mode="svg"
        class="size-4 shrink-0"
      />
      <span>Asesor(a)</span>
    </div>

    <p class="mt-1 break-words text-sm font-semibold text-profundo-500">
      {{ asesor }}
    </p>
  </div>

  <!-- Fecha de ingreso -->
  <div class="my-3 flex justify-between gap-2 border-y border-neutral-200 py-2 text-xs text-neutral-500">
    <span>Fecha de ingreso</span>
    <span>{{ fechaVisible(cliente.fecha_ingreso) }}</span>
  </div>

  <!-- Modalidades activas -->
  <p class="text-xs uppercase text-neutral-500">
    Modalidades activas
  </p>

  <div class="mt-1 flex min-h-7 flex-wrap gap-1">
    <span
      v-for="seguimiento in cliente.seguimiento.modalidades"
      :key="seguimiento.modalidad"
      class="h-fit w-fit rounded px-2 py-0.5 text-xs"
      :class="
        seguimiento.modalidad === 'modalidad_40_retroactiva'
          ? 'bg-acento-200 text-acento-800'
          : seguimiento.modalidad === 'modalidad_40'
            ? 'bg-marca-200 text-marca-800'
            : 'bg-neutral-200'
      "
    >
      {{ modalidadNombre(seguimiento.modalidad) }}
      · {{ etiquetaSeguimiento(seguimiento) }}
    </span>
  </div>

  <!-- Cita IMSS -->
  <div class="mb-4 mt-3">
    <p class="flex items-center gap-1.5 text-xs text-neutral-500">
      <UIcon
        name="i-lucide-calendar-days"
        mode="svg"
        class="size-4 shrink-0"
      />
      Cita IMSS
    </p>

    <p class="mt-1 text-sm">
      {{ cita(cliente) ? fechaVisible(cita(cliente)) : 'Sin cita registrada' }}
    </p>
  </div>

  <!-- Botones horizontales de ancho completo -->
  <div class="mt-auto grid w-full grid-rows-1 gap-2">
    <UButton
      :to="`/modalidades/${cliente.id}`"
      icon="i-lucide-arrow-right"
      color="warning"
      class="w-full justify-center"
    >
      Ver detalles
    </UButton>

    <UButton
      :to="`/modalidades/${cliente.id}?tab=archivos`"
      icon="i-lucide-folder-open"
      variant="outline"
      color="neutral"
      class="w-full justify-center"
    >
      Ver archivos
    </UButton>
  </div>
</article>
    </div>
    <p v-else-if="!cargando && !error && !fechasInvalidas" class="rounded-xl bg-white p-8 text-center text-neutral-600">No se encontraron clientes con esos filtros.</p>
    <div v-if="respuesta && respuesta.pagination.totalPages > 1" class="flex items-center justify-center gap-3"><UButton variant="outline" color="neutral" :disabled="pagina <= 1" @click="pagina--">Anterior</UButton><span>Página {{ pagina }} de {{ respuesta.pagination.totalPages }}</span><UButton variant="outline" color="neutral" :disabled="pagina >= respuesta.pagination.totalPages" @click="pagina++">Siguiente</UButton></div>
  </section>
</template>
