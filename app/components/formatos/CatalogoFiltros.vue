<script setup lang="ts">
import type { DependenciaFormato, EstadoCatalogo, OrdenFormato, TipoFormato } from '~/types/formato-institucional'

const props = defineProps<{
  busqueda: string
  tipo: TipoFormato | ''
  orden: OrdenFormato
  desde: string
  hasta: string
  mostrados: number
  total: number
  biblioteca?: boolean
  soloNuevos?: boolean
  dependenciaId: number | null
  dependencias: DependenciaFormato[]
  estadoDependencias: EstadoCatalogo
  errorDependencias: string
}>()
const emit = defineEmits<{
  'update:busqueda': [string]
  'update:tipo': [TipoFormato | '']
  'update:orden': [OrdenFormato]
  'update:desde': [string]
  'update:hasta': [string]
  'update:soloNuevos': [boolean]
  'update:dependenciaId': [number | null]
  reintentarDependencias: []
  limpiar: []
}>()
const tieneFiltros = computed(() => !!(props.busqueda || props.tipo || props.dependenciaId || props.desde || props.hasta || props.soloNuevos || props.orden !== 'recientes'))
</script>

<template>
  <div class="rounded-xl bg-white p-4 shadow-sm ring-1 ring-neutral-200/70">
    <div class="grid gap-4 lg:grid-cols-[minmax(220px,1fr)_auto_repeat(4,minmax(115px,145px))] lg:items-end">
      <label class="block text-xs font-semibold text-neutral-600">
        <span class="sr-only">Buscar formato</span>
        <UInput :model-value="busqueda" icon="i-lucide-search" placeholder="Buscar..." aria-label="Buscar formato" class="w-full" @update:model-value="emit('update:busqueda', String($event))" />
      </label>
      <span class="hidden self-center text-xs text-neutral-500 lg:inline-flex lg:items-center lg:gap-1"><UIcon name="i-lucide-list-filter" /> Filtros</span>
      <label class="text-xs font-semibold text-neutral-600">Tipo de formato
        <select :value="tipo" aria-label="Tipo de formato" class="mt-1 block w-full rounded-md border border-neutral-300 bg-white px-2 py-2 text-sm font-normal text-profundo-500" @change="emit('update:tipo', ($event.target as HTMLSelectElement).value as TipoFormato | '')">
          <option value="">Todos</option><option value="pdf">PDF</option><option value="word">Word</option><option value="enlace">Enlace</option>
        </select>
      </label>
      <label v-if="!biblioteca" class="text-xs font-semibold text-neutral-600">Ordenar por
        <select :value="orden" aria-label="Ordenar por" class="mt-1 block w-full rounded-md border border-neutral-300 bg-white px-2 py-2 text-sm font-normal text-profundo-500" @change="emit('update:orden', ($event.target as HTMLSelectElement).value as OrdenFormato)">
          <option value="recientes">Más recientes</option><option value="antiguos">Más antiguos</option>
        </select>
      </label>
      <label class="text-xs font-semibold text-neutral-600">Creado desde
        <input :value="desde" type="date" aria-label="Creado desde" class="mt-1 block w-full rounded-md border border-neutral-300 bg-white px-2 py-2 text-sm font-normal text-profundo-500" @input="emit('update:desde', ($event.target as HTMLInputElement).value)">
      </label>
      <label class="text-xs font-semibold text-neutral-600">Creado hasta
        <input :value="hasta" type="date" aria-label="Creado hasta" class="mt-1 block w-full rounded-md border border-neutral-300 bg-white px-2 py-2 text-sm font-normal text-profundo-500" @input="emit('update:hasta', ($event.target as HTMLInputElement).value)">
      </label>
      <label v-if="biblioteca" class="text-xs font-semibold text-neutral-600">Ordenar por
        <select :value="orden" aria-label="Ordenar por" class="mt-1 block w-full rounded-md border border-neutral-300 bg-white px-2 py-2 text-sm font-normal text-profundo-500" @change="emit('update:orden', ($event.target as HTMLSelectElement).value as OrdenFormato)">
          <option value="recientes">Más recientes</option><option value="antiguos">Más antiguos</option>
        </select>
      </label>
    </div>
    <div class="mt-4 flex flex-wrap items-center justify-between gap-3">
      <div class="flex flex-wrap items-center gap-4">
        <label v-if="biblioteca" class="inline-flex items-center gap-2 text-sm font-semibold text-profundo-700">
          <input type="checkbox" :checked="soloNuevos" class="accent-profundo-500" @change="emit('update:soloNuevos', ($event.target as HTMLInputElement).checked)"> Solo nuevos
        </label>
        <label class="inline-flex items-center gap-2 text-xs font-semibold text-neutral-600">Dependencia
          <select :value="dependenciaId ?? ''" aria-label="Dependencia" :disabled="estadoDependencias !== 'ready' || dependencias.length === 0" class="rounded-md border border-neutral-300 bg-white px-2 py-2 text-sm font-normal text-profundo-500 disabled:opacity-60" @change="emit('update:dependenciaId', ($event.target as HTMLSelectElement).value ? Number(($event.target as HTMLSelectElement).value) : null)">
            <option value="">{{ estadoDependencias === 'loading' ? 'Cargando…' : estadoDependencias === 'error' ? 'No disponible' : dependencias.length === 0 ? 'Sin dependencias' : 'Todas' }}</option>
            <option v-for="dependencia in dependencias" :key="dependencia.id" :value="dependencia.id">{{ dependencia.nombre }}</option>
          </select>
        </label>
      </div>
      <div class="flex items-center gap-3 text-xs text-neutral-500">
        <span>Mostrando <strong class="text-profundo-500">{{ mostrados }}</strong> de <strong class="text-profundo-500">{{ total }}</strong> formatos</span>
        <button type="button" title="Limpiar filtros" aria-label="Limpiar filtros" :disabled="!tieneFiltros" class="rounded-md border border-neutral-300 p-2 text-profundo-500 disabled:opacity-40" @click="emit('limpiar')"><UIcon name="i-lucide-filter-x" class="size-4" /></button>
      </div>
    </div>
    <p v-if="estadoDependencias === 'error'" role="alert" class="mt-2 text-xs text-red-700">{{ errorDependencias }} <button type="button" class="underline" @click="emit('reintentarDependencias')">Reintentar</button></p>
    <p v-else-if="estadoDependencias === 'ready' && dependencias.length === 0" role="status" class="mt-2 text-xs text-neutral-600">No hay dependencias institucionales activas disponibles.</p>
  </div>
</template>
