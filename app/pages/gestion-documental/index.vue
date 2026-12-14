<script setup lang="ts">
import GestionDocumentalClienteCard from '~/components/gestion-documental/GestionDocumentalClienteCard.vue'
import { useGestionDocumental } from '~/composables/useGestionDocumental'

definePageMeta({ titulo: 'Gestión Documental'})

const { clientes, busqueda, aforeId, fechaDesde, fechaHasta, etapaSeleccionada, afores, estadoAfores, cargarAfores, rangoInvalido, pagina, total, totalPaginas, estado, error, esAuxiliar, cargar, cambiarPagina, segundosEspera } = useGestionDocumental()
const mensajesError = {
  sesion: 'La sesión de Gestión no está disponible o venció. Inicia sesión de nuevo.',
  permiso: 'No tienes permiso para consultar estos clientes.',
  limite: 'Se alcanzó el límite de solicitudes. Espera un momento antes de reintentar.',
  conexion: 'No se pudo conectar con el servidor de Gestión.',
  general: 'No se pudieron consultar los clientes. Inténtalo de nuevo.',
  rango: 'Selecciona fechas válidas y asegúrate de que la fecha inicial no sea posterior a la final.',
}
function limpiar() {
  busqueda.value = ''
  aforeId.value = ''
  fechaDesde.value = ''
  fechaHasta.value = ''
  etapaSeleccionada.value = ''
}
</script>

<template>
  <section class="space-y-6">
    <div class="rounded-xl bg-white p-4 shadow-md sm:p-6">
      <div class="flex flex-wrap items-end gap-3">
        <label class="min-w-0 flex-1 basis-64 text-sm font-medium text-profundo-700">
  Buscar
  <UInput
    v-model="busqueda"
    icon="i-lucide-search"
    placeholder="Buscar cliente..."
    aria-label="Buscar cliente"
    class="mt-1 w-full"
  />
</label>
        <label class="min-w-40 text-sm font-medium text-profundo-700">
          AFORE
          <select v-model="aforeId" name="afore" :disabled="estadoAfores !== 'success'" class="mt-1 block w-full rounded-lg border border-neutral-300 bg-white px-3 py-2 text-neutral-900 disabled:opacity-60">
            <option value="">Todos los AFORES</option>
            <option v-for="afore in afores" :key="afore.id" :value="String(afore.id)">{{ afore.nombre }}</option>
          </select>
        </label>
        <label class="text-sm font-medium text-profundo-700">Fecha inicio
          <input v-model="fechaDesde" name="fecha-desde" type="date" :aria-invalid="rangoInvalido" class="mt-1 block w-full rounded-lg border border-neutral-300 bg-neutral-50 px-3 py-2 disabled:opacity-60">
        </label>
        <label class="text-sm font-medium text-profundo-700">Fecha fin
          <input v-model="fechaHasta" name="fecha-hasta" type="date" :aria-invalid="rangoInvalido" class="mt-1 block w-full rounded-lg border border-neutral-300 bg-neutral-50 px-3 py-2 disabled:opacity-60">
        </label>
        <button type="button" class="rounded-lg border border-neutral-300 px-4 py-2 text-sm font-medium text-profundo-700 hover:bg-neutral-100 focus-visible:outline-2 focus-visible:outline-marca-600 disabled:opacity-50" :disabled="!busqueda && !aforeId && !fechaDesde && !fechaHasta && !etapaSeleccionada" @click="limpiar">
          Limpiar
        </button>
      </div>
      <p v-if="estadoAfores === 'pending'" class="mt-2 text-xs text-neutral-500" role="status">Cargando catálogo de AFORES…</p>
      <p v-else-if="estadoAfores === 'error'" class="mt-2 text-xs text-red-700" role="alert">No se pudo cargar el catálogo de AFORES. <button type="button" class="underline disabled:opacity-50" :disabled="segundosEspera > 0" @click="cargarAfores">Reintentar</button></p>
    </div>

    <p v-if="estado === 'pending'" role="status" class="py-12 text-center text-neutral-600">Cargando clientes…</p>
    <div v-else-if="estado === 'error'" role="alert" class="rounded-xl bg-white p-8 text-center shadow-sm">
      <p class="text-red-700">{{ mensajesError[error ?? 'general'] }}</p>
      <p v-if="error === 'limite' && segundosEspera > 0" class="mt-2 text-sm text-neutral-600">Puedes reintentar en {{ segundosEspera }} segundos.</p>
      <button type="button" :disabled="rangoInvalido || (error === 'limite' && segundosEspera > 0)" class="mt-3 rounded-lg border border-neutral-300 px-4 py-2 hover:bg-neutral-100 focus-visible:outline-2 focus-visible:outline-marca-600 disabled:cursor-not-allowed disabled:opacity-50" @click="cargar">Reintentar</button>
    </div>
    <div v-else-if="!total" class="rounded-xl bg-white p-8 text-center text-neutral-600 shadow-sm">{{ busqueda.trim() ? 'No se encontraron resultados.' : (esAuxiliar ? 'No hay clientes asignados.' : 'No hay clientes registrados.') }}</div>
    <div v-else class="grid grid-cols-1 items-start gap-6 sm:grid-cols-2 xl:grid-cols-3 min-[1400px]:grid-cols-4">
      <GestionDocumentalClienteCard v-for="cliente in clientes" :key="cliente.id" :cliente="cliente" />
    </div>
    <nav v-if="estado === 'success' && totalPaginas > 1" aria-label="Paginación de clientes" class="flex flex-wrap items-center justify-center gap-3 text-sm text-profundo-700">
      <button type="button" :disabled="pagina <= 1" class="rounded border border-neutral-300 bg-white px-3 py-2 disabled:opacity-40" @click="cambiarPagina(pagina - 1)">Anterior</button>
      <span>Página {{ pagina }} de {{ totalPaginas }} · {{ total }} clientes</span>
      <button type="button" :disabled="pagina >= totalPaginas" class="rounded border border-neutral-300 bg-white px-3 py-2 disabled:opacity-40" @click="cambiarPagina(pagina + 1)">Siguiente</button>
    </nav>
  </section>
</template>
