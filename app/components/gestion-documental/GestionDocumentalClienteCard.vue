<script setup lang="ts">
import type { ClienteDocumental } from '~/types/gestion-documental'

const props = defineProps<{ cliente: ClienteDocumental }>()
const contactoAbierto = ref(false)
const etapasAbiertas = ref(false)
const contactoId = computed(() => `contacto-${encodeURIComponent(props.cliente.id)}`)
const etapasId = computed(() => `etapas-${encodeURIComponent(props.cliente.id)}`)
const etapasVisibles = computed(() => props.cliente.etapasActivas?.slice(0, 2) ?? [])
const etapasRestantes = computed(() => props.cliente.etapasActivas?.slice(2) ?? [])
</script>

<template>
  <article data-cliente class="flex min-w-0 flex-col rounded-xl bg-white p-5 shadow-md">
    <h2 class="flex min-h-11 items-center gap-2 border-b border-neutral-200 pb-3 font-semibold text-profundo-700">
      <UIcon name="i-lucide-circle-user-round" class="size-9 shrink-0 text-marca-700" />
      <span class="break-words">{{ cliente.nombre || 'Nombre no disponible' }}</span>
    </h2>
    <div class="mt-4 grid grid-cols-2 gap-3">
      <div class="min-w-0 rounded-lg border border-marca-700/40 bg-marca-50 p-2">
        <p class="flex items-center gap-1 text-xs text-neutral-600"><UIcon name="i-lucide-circle-user-round" class="size-4 shrink-0" /> Asesor</p>
        <p class="mt-1 break-words text-sm font-semibold text-profundo-700">{{ cliente.asesor || 'No disponible' }}</p>
      </div>
      <div class="min-w-0 rounded-lg border border-marca-700/40 bg-marca-50 p-2">
        <p class="flex items-center gap-1 text-xs text-neutral-600"><UIcon name="i-lucide-calendar-days" class="size-4 shrink-0" /> Fecha de ingreso</p>
        <p class="mt-1 break-words text-sm font-semibold text-profundo-700">{{ cliente.fechaIngreso || 'No disponible' }}</p>
      </div>
    </div>
    <div class="mt-4 min-h-16 text-sm text-profundo-700">
      <p>Etapas activas</p>
      <p v-if="cliente.etapasActivas === null" class="mt-1 text-neutral-500">Información no disponible</p>
      <p v-else-if="cliente.etapasActivas.length === 0" class="mt-1 text-neutral-500">Sin etapas activas</p>
      <div v-else class="mt-1 flex flex-wrap items-center gap-2">
        <span v-for="etapa in etapasVisibles" :key="etapa" class="rounded bg-acento-200 px-2 py-0.5 text-xs text-acento-800">{{ etapa }}</span>
        <button v-if="etapasRestantes.length" type="button" class="rounded border border-profundo-500 px-2 text-xs focus-visible:outline-2 focus-visible:outline-marca-600" :aria-expanded="etapasAbiertas" :aria-controls="etapasId" :aria-label="`${etapasAbiertas ? 'Ocultar' : 'Mostrar'} ${etapasRestantes.length} etapas adicionales`" @click="etapasAbiertas = !etapasAbiertas">+{{ etapasRestantes.length }}</button>
        <div v-if="etapasRestantes.length" :id="etapasId" :hidden="!etapasAbiertas" class="w-full">
          <div class="flex flex-wrap gap-2"><span v-for="etapa in etapasRestantes" :key="etapa" class="rounded bg-acento-200 px-2 py-0.5 text-xs text-acento-800">{{ etapa }}</span></div>
        </div>
      </div>
      <div class="mt-3 flex items-center gap-2 border-b border-neutral-200 pb-2 text-sm">
  <span class="text-marca-700">AFORE:</span>
  <span class="font-semibold text-profundo-700">
    {{ cliente.afore || 'No disponible' }}
  </span>
</div>
    </div>
    <div class="mt-3 border-b border-neutral-200 pb-2">
      <button type="button" data-contacto-toggle class="flex items-center gap-1 text-sm text-profundo-700 hover:underline focus-visible:outline-2 focus-visible:outline-marca-600" :aria-expanded="contactoAbierto" :aria-controls="contactoId" @click="contactoAbierto = !contactoAbierto">
        Datos del cliente <UIcon :name="contactoAbierto ? 'i-lucide-chevron-up' : 'i-lucide-chevron-down'" class="size-4" />
      </button>
      <div :id="contactoId" :hidden="!contactoAbierto" class="mt-3 space-y-2 text-sm text-profundo-700">
        <p class="flex items-start gap-2 break-all"><UIcon name="i-lucide-phone" class="mt-0.5 size-4 shrink-0" /><span>Teléfono: {{ cliente.contacto.telefono || 'No disponible' }}</span></p>
        <p class="flex items-start gap-2 break-all"><UIcon name="i-lucide-mail" class="mt-0.5 size-4 shrink-0" /><span>Correo: {{ cliente.contacto.correo || 'No disponible' }}</span></p>
        <p class="flex items-start gap-2 break-all"><UIcon name="i-lucide-message-circle" class="mt-0.5 size-4 shrink-0 text-green-700" /><span>WhatsApp: {{ cliente.contacto.telefono || 'No disponible' }}</span></p>
      </div>
    </div>

    <p data-pendientes class="flex-1 py-4 text-center text-sm font-semibold" :class="cliente.documentosPendientes === 0 ? 'text-green-600' : 'text-profundo-500'">
      {{ cliente.documentosPendientes === null ? 'Pendientes no disponibles' : `Pendientes: ${cliente.documentosPendientes}` }}
    </p>
    <NuxtLink :to="`/gestion-documental/${cliente.id}`" :aria-label="`Ver detalles de ${cliente.nombre || 'cliente'}`" class="flex w-full items-center justify-center gap-2 rounded-lg bg-acento-400 px-4 py-2 font-medium text-profundo-900 shadow-md hover:bg-acento-500 focus-visible:outline-2 focus-visible:outline-marca-600">
      <UIcon name="i-lucide-badge-info" class="size-5" /> Ver detalles
    </NuxtLink>
  </article>
</template>
