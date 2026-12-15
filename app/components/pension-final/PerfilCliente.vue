<script setup lang="ts">
import type { ClienteFinal } from '~/types/pension-final'

defineProps<{ cliente: ClienteFinal }>()
const ficha = [
  { key: 'afores', label: 'AFORE' }, { key: 'nss', label: 'NSS' },
  { key: 'curp', label: 'CURP' }, { key: 'rfc', label: 'RFC' },
  { key: 'subdelegacion', label: 'Subdelegación IMSS' }, { key: 'identificacion', label: 'Identificación Oficial (INE)' },
] as const
const aviso = ref('')
async function copiar(valor: string) {
  try { await navigator.clipboard.writeText(valor); aviso.value = 'Dato copiado.' }
  catch { aviso.value = 'No se pudo copiar el dato.' }
}
</script>

<template>
  <UCard id="expediente-final" class="text-profundo-500">
    <h3 class="mb-5 flex items-center gap-2 font-display text-2xl font-semibold"><UIcon name="i-lucide-user-round" class="size-7" />Cliente</h3>
    <div class="rounded-xl bg-gradient-to-b from-white to-acento-300 p-5 shadow-md">
      <h4 class="text-center font-semibold text-profundo-900">{{ cliente.nombre }}</h4>
      <div class="mt-4 grid gap-4 sm:grid-cols-[1fr_auto]">
        <div class="space-y-1 text-sm">
          <p class="text-xs text-neutral-600">Etapas actuales</p>
          <p v-for="etapa in cliente.etapasActuales" :key="etapa.nombre"><UIcon name="i-lucide-briefcase-business" class="mr-1 inline size-4" />{{ etapa.nombre }} • {{ etapa.estado }}</p>
          <p class="pt-2 text-xs text-neutral-600">Datos principales</p>
          <p><UIcon name="i-lucide-phone" class="mr-1 inline size-4" />{{ cliente.telefono }}</p>
          <p><UIcon name="i-lucide-mail" class="mr-1 inline size-4" />{{ cliente.correo }}</p>
          <p><UIcon name="i-lucide-map-pin" class="mr-1 inline size-4" />{{ cliente.direccion }}</p>
          <p><UIcon name="i-lucide-calendar-days" class="mr-1 inline size-4" />Nació el {{ cliente.nacimiento }}</p>
        </div>
        <UIcon name="i-lucide-circle-user-round" class="mx-auto size-24 self-center text-profundo-500" />
      </div>
      <div class="mt-4 text-center"><UBadge variant="outline" color="neutral" icon="i-lucide-user-round">Asesor(a) {{ cliente.asesor }}</UBadge></div>
    </div>
    <div class="mt-5"><p class="text-sm text-neutral-600"><UIcon name="i-lucide-star" class="mr-1 inline size-4" />Objetivo del cliente</p><strong>{{ cliente.objetivo }}</strong></div>
    <h4 class="mt-7 border-b-2 border-acento-500 pb-3 font-medium text-acento-700"><UIcon name="i-lucide-folder-heart" class="mr-2 inline size-5" />Datos Oficiales y Previsionales</h4>
    <div class="mt-4 grid gap-4 sm:grid-cols-2">
      <UCard v-for="dato in ficha" :key="dato.key" class="min-w-0 shadow-sm">
        <div class="flex items-start justify-between gap-2"><p class="text-sm text-neutral-500">{{ dato.label }}</p><UTooltip text="Copiar"><UButton icon="i-lucide-copy" aria-label="Copiar dato" variant="ghost" color="neutral" size="xs" @click="copiar(cliente[dato.key])" /></UTooltip></div>
        <p class="break-all text-base">{{ cliente[dato.key] }}</p>
      </UCard>
    </div>
    <p v-if="aviso" role="status" class="mt-3 text-sm">{{ aviso }}</p>
  </UCard>
</template>
