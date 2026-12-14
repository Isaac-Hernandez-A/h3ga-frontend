<script setup lang="ts">
import type { AuxiliarResumen } from '~/types/gestion-auxiliar'

const props = defineProps<{
  auxiliar: AuxiliarResumen
  seleccionado: boolean
}>()

const emit = defineEmits<{ seleccionar: [id: string] }>()
</script>

<template>
  <button
    type="button"
    data-auxiliar
    :data-auxiliar-id="props.auxiliar.id"
    :aria-pressed="props.seleccionado"
    class="flex w-full items-center gap-3 rounded-xl border px-4 py-3 text-left transition-colors focus-visible:outline-2 focus-visible:outline-marca-600"
    :class="props.seleccionado
      ? 'border-marca-600 bg-marca-50 shadow-sm'
      : 'border-neutral-200 bg-white hover:border-marca-300 hover:bg-neutral-50'"
    @click="emit('seleccionar', props.auxiliar.id)"
  >
    <span
      class="flex size-12 shrink-0 items-center justify-center rounded-full text-base font-semibold"
      :class="props.seleccionado ? 'bg-marca-600 text-white' : 'bg-profundo-100 text-profundo-700'"
      aria-hidden="true"
    >
      {{ props.auxiliar.iniciales }}
    </span>
    <span class="min-w-0 flex-1">
      <span class="block truncate font-semibold text-profundo-900">{{ props.auxiliar.nombre }}</span>
      <span class="mt-0.5 block text-sm text-neutral-600">
        {{ props.auxiliar.clientes }} {{ props.auxiliar.clientes === 1 ? 'cliente' : 'clientes' }}
        <span aria-hidden="true">·</span>
        {{ props.auxiliar.tareasPendientes }} {{ props.auxiliar.tareasPendientes === 1 ? 'tarea pendiente' : 'tareas pendientes' }}
      </span>
      <span v-if="!props.auxiliar.activo" class="mt-1 inline-block rounded bg-neutral-100 px-2 py-0.5 text-xs text-neutral-600">
        Sin vinculación activa
      </span>
    </span>
  </button>
</template>
