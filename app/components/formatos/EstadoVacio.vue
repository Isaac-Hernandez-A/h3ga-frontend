<script setup lang="ts">
defineProps<{ biblioteca?: boolean, filtrado?: boolean }>()
defineEmits<{ accion: [] }>()
</script>

<template>
  <div class="flex min-h-[540px] flex-col items-center justify-center bg-white px-6 text-center text-[#5a8383] lg:min-h-[600px]">
    <UIcon :name="filtrado ? 'i-lucide-search-x' : 'i-lucide-book-open'" class="mb-5 size-12" />
    <h2 class="font-display text-2xl font-semibold">{{ filtrado ? 'Sin resultados' : biblioteca ? 'Biblioteca vacía' : 'Bandeja vacía' }}</h2>
    <p class="mt-1 max-w-md text-base">{{ filtrado ? 'Prueba con otros términos o limpia los filtros.' : biblioteca ? 'No hay formatos disponibles en este momento. Puedes refrescar más tarde.' : 'Empiece por crear su primer formato' }}</p>
    <UButton v-if="!filtrado" :icon="biblioteca ? 'i-lucide-refresh-cw' : 'i-lucide-plus'" :class="biblioteca ? 'mt-6 bg-profundo-500 text-white' : 'mt-6 bg-acento-500 text-profundo-700'" @click="$emit('accion')">{{ biblioteca ? 'Refrescar' : 'Añadir formato' }}</UButton>
  </div>
</template>
