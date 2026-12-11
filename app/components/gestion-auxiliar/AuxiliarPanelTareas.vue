<script setup lang="ts">
import type { AccionTareaAuxiliar, FaseAuxiliar } from '~/types/gestion-auxiliar'
import type { EstatusTareaAuxiliar, TareaAuxiliarGestion } from '~/types/gestion-auxiliar-api'
import { colorEstatusTarea, etiquetaEstatusTarea, nombreCompleto } from '~/utils/gestion-auxiliar'

const props = defineProps<{
  tareas: TareaAuxiliarGestion[]
  fasesPorCliente: Record<string, FaseAuxiliar[]>
  puedeCrear: boolean
  bloqueado: boolean
  opciones: (tarea: TareaAuxiliarGestion) => AccionTareaAuxiliar[]
  cambiarEstado: (tareaId: string, estatus: EstatusTareaAuxiliar) => Promise<void>
}>()

const emit = defineEmits<{ nueva: [] }>()

const procesando = ref<string | null>(null)
const error = ref('')
const porConfirmar = ref<{ tarea: TareaAuxiliarGestion, accion: AccionTareaAuxiliar } | null>(null)

const confirmarAbierto = computed({
  get: () => porConfirmar.value !== null,
  set: (abierto) => { if (!abierto) porConfirmar.value = null },
})

function cliente(tarea: TareaAuxiliarGestion): string {
  return nombreCompleto(tarea.clientes) || 'Cliente no disponible'
}

function fase(tarea: TareaAuxiliarGestion): string {
  if (!tarea.etapa_tramite_id) return 'Sin fase'
  const etapas = props.fasesPorCliente[tarea.cliente_id]
  if (!etapas) return 'No disponible'
  return etapas.find(etapa => etapa.id === tarea.etapa_tramite_id)?.nombre ?? 'No disponible'
}

async function ejecutar(tarea: TareaAuxiliarGestion, accion: AccionTareaAuxiliar): Promise<boolean> {
  if (procesando.value || props.bloqueado) return false
  procesando.value = `${tarea.id}:${accion.accion}`
  error.value = ''
  try {
    await props.cambiarEstado(tarea.id, accion.nuevoEstatus)
    return true
  }
  catch (e) {
    error.value = e instanceof Error ? e.message : 'No se pudo actualizar la tarea.'
    return false
  }
  finally {
    procesando.value = null
  }
}

function elegir(tarea: TareaAuxiliarGestion, accion: AccionTareaAuxiliar) {
  if (accion.accion === 'cancelar') {
    porConfirmar.value = { tarea, accion }
    return
  }
  void ejecutar(tarea, accion)
}

async function confirmarCancelacion() {
  const pendiente = porConfirmar.value
  if (!pendiente) return
  const completado = await ejecutar(pendiente.tarea, pendiente.accion)
  if (completado) porConfirmar.value = null
}
</script>

<template>
  <div>
    <div class="flex flex-wrap items-start justify-between gap-3 border-b border-neutral-200 pb-4">
      <div>
        <h3 class="font-semibold text-profundo-900">Tareas</h3>
        <p class="mt-1 text-sm text-neutral-600">Tareas asignadas al auxiliar y su avance.</p>
      </div>
      <UButton v-if="props.puedeCrear" data-accion="nueva-tarea" icon="i-lucide-plus" :disabled="props.bloqueado" @click="emit('nueva')">
        Nueva tarea
      </UButton>
    </div>

    <p v-if="error" role="alert" class="mt-4 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800">
      {{ error }}
    </p>

    <p v-if="props.tareas.length === 0" class="mt-6 rounded-lg border border-dashed border-neutral-300 p-8 text-center text-sm text-neutral-600">
      El auxiliar todavía no tiene tareas asignadas.
    </p>

    <div v-else class="mt-4 overflow-x-auto">
      <table class="w-full min-w-[880px] border-collapse text-left text-sm">
        <thead>
          <tr class="border-b border-neutral-200 text-xs uppercase tracking-wide text-neutral-500">
            <th scope="col" class="py-2 pr-4 font-semibold">Tarea</th>
            <th scope="col" class="py-2 pr-4 font-semibold">Descripción</th>
            <th scope="col" class="py-2 pr-4 font-semibold">Cliente</th>
            <th scope="col" class="py-2 pr-4 font-semibold">Fase</th>
            <th scope="col" class="py-2 pr-4 font-semibold">Estado</th>
            <th scope="col" class="py-2 text-right font-semibold">Acciones</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="tarea in props.tareas" :key="tarea.id" data-tarea class="border-b border-neutral-100 align-top">
            <td class="py-3 pr-4 font-medium text-profundo-900">{{ tarea.titulo }}</td>
            <td class="max-w-[280px] whitespace-pre-line py-3 pr-4 text-neutral-700">{{ tarea.instrucciones || 'Sin descripción' }}</td>
            <td class="py-3 pr-4 text-neutral-700">{{ cliente(tarea) }}</td>
            <td class="py-3 pr-4 text-neutral-700">{{ fase(tarea) }}</td>
            <td class="py-3 pr-4">
              <UBadge :color="colorEstatusTarea(tarea.estatus)" variant="subtle">
                {{ etiquetaEstatusTarea(tarea.estatus) }}
              </UBadge>
            </td>
            <td class="py-3">
              <div class="flex flex-wrap justify-end gap-2">
                <UButton
                  v-for="accion in props.opciones(tarea)"
                  :key="accion.accion"
                  size="xs"
                  :color="accion.color"
                  variant="outline"
                  :loading="procesando === `${tarea.id}:${accion.accion}`"
                  :disabled="props.bloqueado || (procesando !== null && procesando !== `${tarea.id}:${accion.accion}`)"
                  :data-accion="`tarea-${accion.accion}`"
                  @click="elegir(tarea, accion)"
                >
                  {{ accion.etiqueta }}
                </UButton>
                <span v-if="props.opciones(tarea).length === 0" class="text-xs text-neutral-500">Sin acciones</span>
              </div>
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <UModal v-model:open="confirmarAbierto" title="Cancelar tarea" :description="porConfirmar?.tarea.titulo">
      <template #body>
        <p class="text-sm text-neutral-700">
          La tarea quedará cancelada y no podrá reactivarse. Los documentos enviados se conservan en el historial.
        </p>
      </template>
      <template #footer>
        <div class="flex w-full justify-end gap-3">
          <UButton color="neutral" variant="outline" data-accion="cancelar-cancelar-tarea" @click="porConfirmar = null">
            Volver
          </UButton>
          <UButton
            color="error"
            :loading="procesando?.endsWith(':cancelar')"
            :disabled="props.bloqueado"
            data-accion="confirmar-cancelar-tarea"
            @click="confirmarCancelacion"
          >
            Cancelar tarea
          </UButton>
        </div>
      </template>
    </UModal>
  </div>
</template>
