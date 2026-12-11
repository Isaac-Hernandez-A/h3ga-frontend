<script setup lang="ts">
import { formatearFechaCorta } from '~/utils/fechas'
import type { ClienteAuxiliarAsignado } from '~/types/gestion-auxiliar'

const props = defineProps<{
  clientes: ClienteAuxiliarAsignado[]
  puedeGestionar: boolean
  bloqueado: boolean
  cambiarActivo: (asignacionId: string, activo: boolean) => Promise<void>
}>()

const procesando = ref<string | null>(null)
const error = ref('')

async function alternar(cliente: ClienteAuxiliarAsignado) {
  if (procesando.value || props.bloqueado) return
  procesando.value = cliente.asignacionId
  error.value = ''
  try {
    await props.cambiarActivo(cliente.asignacionId, !cliente.activo)
  }
  catch (e) {
    error.value = e instanceof Error ? e.message : 'No se pudo actualizar la asignación.'
  }
  finally {
    procesando.value = null
  }
}
</script>

<template>
  <div>
    <div class="flex flex-wrap items-start justify-between gap-3 border-b border-neutral-200 pb-4">
      <div>
        <h3 class="font-semibold text-profundo-900">Clientes asignados</h3>
        <p class="mt-1 text-sm text-neutral-600">Lista de clientes para el auxiliar. El asesor responsable no cambia.</p>
      </div>
      <span class="rounded-full bg-neutral-100 px-3 py-1 text-sm font-medium text-neutral-700">
        {{ props.clientes.filter(c => c.activo).length }} activos
      </span>
    </div>

    <p v-if="error" role="alert" class="mt-4 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800">
      {{ error }}
    </p>

    <p v-if="props.clientes.length === 0" class="mt-6 rounded-lg border border-dashed border-neutral-300 p-8 text-center text-sm text-neutral-600">
      El auxiliar todavía no tiene clientes asignados.
    </p>

    <ul v-else class="mt-4 divide-y divide-neutral-200">
      <li
        v-for="cliente in props.clientes"
        :key="cliente.asignacionId"
        data-cliente-asignado
        class="flex flex-wrap items-center gap-3 py-3"
      >
        <UIcon name="i-lucide-circle-user-round" class="size-9 shrink-0" :class="cliente.activo ? 'text-marca-700' : 'text-neutral-400'" />
        <div class="min-w-0 flex-1">
          <p class="truncate font-medium" :class="cliente.activo ? 'text-profundo-900' : 'text-neutral-500'">
            {{ cliente.nombre }}
          </p>
          <p class="mt-0.5 flex flex-wrap gap-x-3 text-xs text-neutral-500">
            <span v-if="cliente.afore">AFORE {{ cliente.afore }}</span>
            <span v-if="cliente.fechaIngreso">Ingreso {{ formatearFechaCorta(cliente.fechaIngreso) }}</span>
            <span>Autorizado {{ formatearFechaCorta(cliente.fechaAutorizacion) }}</span>
          </p>
        </div>
        <span
          class="rounded-full px-2.5 py-1 text-xs font-semibold"
          :class="cliente.activo ? 'bg-green-100 text-green-800' : 'bg-neutral-100 text-neutral-600'"
        >
          {{ cliente.activo ? 'Activo' : 'Desactivado' }}
        </span>
        <UButton
          v-if="props.puedeGestionar"
          size="xs"
          :color="cliente.activo ? 'neutral' : 'primary'"
          :variant="cliente.activo ? 'outline' : 'solid'"
          :loading="procesando === cliente.asignacionId"
          :disabled="props.bloqueado || (procesando !== null && procesando !== cliente.asignacionId)"
          :data-accion="cliente.activo ? 'desactivar-asignacion' : 'reactivar-asignacion'"
          @click="alternar(cliente)"
        >
          {{ cliente.activo ? 'Desactivar' : 'Reactivar' }}
        </UButton>
      </li>
    </ul>
  </div>
</template>
