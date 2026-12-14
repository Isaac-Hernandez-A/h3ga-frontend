<script setup lang="ts">
import type { FaseAuxiliar } from '~/types/gestion-auxiliar'
import type { TareaAuxiliarGestion } from '~/types/gestion-auxiliar-api'
import { nombreCompleto } from '~/utils/gestion-auxiliar'

const props = defineProps<{
  tareas: TareaAuxiliarGestion[]
  fasesPorCliente: Record<string, FaseAuxiliar[]>
  puedeCrear: boolean
  bloqueado: boolean
}>()

const emit = defineEmits<{
  nueva: []
  editar: [tarea: TareaAuxiliarGestion]
  eliminar: [tarea: TareaAuxiliarGestion]
}>()

function permiteAcciones(tarea: TareaAuxiliarGestion): boolean {
  return (
    props.puedeCrear &&
    ['pendiente', 'en_proceso', 'correcciones'].includes(tarea.estatus)
  )
}

function cliente(tarea: TareaAuxiliarGestion): string {
  return nombreCompleto(tarea.clientes) || 'Cliente no disponible'
}

function fase(tarea: TareaAuxiliarGestion): string {
  if (!tarea.etapa_tramite_id) return 'Sin fase'
  const etapas = props.fasesPorCliente[tarea.cliente_id]
  if (!etapas) return 'No disponible'
  return etapas.find(etapa => etapa.id === tarea.etapa_tramite_id)?.nombre ?? 'No disponible'
}
</script>

<template>
  <div>
    <div class="flex flex-wrap items-start justify-between gap-3 border-b border-neutral-200 pb-4">
      <div>
        <h3 class="font-semibold text-profundo-900">Tareas</h3>
        <p class="mt-1 text-sm text-neutral-600">Tareas asignadas al auxiliar y su avance.</p>
      </div>
      <UButton v-if="props.puedeCrear" class="bg-acento-500 hover:bg-acento-600 text-black" data-accion="nueva-tarea" icon="i-lucide-clipboard-list" :disabled="props.bloqueado" @click="emit('nueva')">
        Nueva tarea
      </UButton>
    </div>

    <p v-if="props.tareas.length === 0" class="mt-6 rounded-lg border border-dashed border-neutral-300 p-8 text-center text-sm text-neutral-600">
      El auxiliar todavía no tiene tareas asignadas.
    </p>

    <div v-else class="mt-4 overflow-x-auto">
<table
  class="w-full table-fixed border-collapse text-left text-sm"
  :class="props.puedeCrear ? 'min-w-[900px]' : 'min-w-[620px]'"
>
      <thead>
  <tr class="border-b border-neutral-200 text-xs uppercase tracking-wide text-neutral-500">
    <th
      scope="col"
      class="py-2 pr-4 font-semibold"
      :class="props.puedeCrear ? 'w-[18%]' : 'w-[20%]'"
    >
      Tarea
    </th>

    <th
      scope="col"
      class="py-2 pr-4 font-semibold"
      :class="props.puedeCrear ? 'w-[28%]' : 'w-[36%]'"
    >
      Descripción
    </th>

    <th
      scope="col"
      class="py-2 pr-4 font-semibold"
      :class="props.puedeCrear ? 'w-[20%]' : 'w-[24%]'"
    >
      Cliente
    </th>

    <th
      scope="col"
      class="py-2 pr-4 font-semibold"
      :class="props.puedeCrear ? 'w-[16%]' : 'w-[20%]'"
    >
      Fase
    </th>

    <th
      v-if="props.puedeCrear"
      scope="col"
      class="w-[18%] py-2 text-right font-semibold"
    >
      Acciones
    </th>
  </tr>
</thead>
        <tbody>
          <tr v-for="tarea in props.tareas" :key="tarea.id" data-tarea class="border-b border-neutral-100 align-top odd:bg-neutral-50/60">
            <td class="break-words py-3 pr-4 font-medium text-profundo-900">{{ tarea.titulo }}</td>
            <td class="whitespace-pre-line break-words py-3 pr-4 text-neutral-700">{{ tarea.instrucciones || 'Sin descripción' }}</td>
            <td class="break-words py-3 pr-4 text-neutral-700">{{ cliente(tarea) }}</td>
            <td class="break-words py-3 pr-4 text-neutral-700">{{ fase(tarea) }}</td>
            <td v-if="props.puedeCrear" class="py-3">
  <div class="flex flex-wrap justify-end gap-2">
    <UButton
      size="xs"
      color="primary"
      variant="outline"
      icon="i-lucide-pencil"
      :disabled="props.bloqueado || !permiteAcciones(tarea)"
      :data-accion="`editar-tarea-${tarea.id}`"
      @click="emit('editar', tarea)"
    >
      Editar
    </UButton>

    <UButton
      size="xs"
      color="error"
      variant="outline"
      icon="i-lucide-trash-2"
      :disabled="props.bloqueado || !permiteAcciones(tarea)"
      :data-accion="`eliminar-tarea-${tarea.id}`"
      @click="emit('eliminar', tarea)"
    >
      Eliminar
    </UButton>
  </div>
</td>
          </tr>
        </tbody>
      </table>
    </div>
  </div>
</template>
