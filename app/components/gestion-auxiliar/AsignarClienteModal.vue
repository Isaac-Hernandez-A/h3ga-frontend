<script setup lang="ts">
import type { ClienteOpcionAuxiliar } from '~/types/gestion-auxiliar'
import { mensajeErrorOperacion } from '~/utils/gestion-auxiliar'

const props = defineProps<{
  open: boolean
  auxiliarNombre: string
  clientes: ClienteOpcionAuxiliar[]
  bloqueado: boolean
  asignar: (clienteId: string) => Promise<void>
}>()

const emit = defineEmits<{
  'update:open': [boolean]
  asignado: []
}>()

const abierto = computed({
  get: () => props.open,
  set: valor => emit('update:open', valor),
})

const clienteId = ref('')
const error = ref('')
const enviando = ref(false)

const opciones = computed(() => props.clientes.map(cliente => ({
  label: cliente.nombre,
  value: cliente.id,
})))

watch(() => props.open, (abiertoAhora) => {
  if (!abiertoAhora) return
  clienteId.value = ''
  error.value = ''
  enviando.value = false
})

async function enviar() {
  if (enviando.value || props.bloqueado) return
  if (!clienteId.value) {
    error.value = 'Selecciona un cliente.'
    return
  }
  error.value = ''
  enviando.value = true
  try {
    await props.asignar(clienteId.value)
    emit('asignado')
    abierto.value = false
  }
  catch (e) {
    error.value = mensajeErrorOperacion(e)
  }
  finally {
    enviando.value = false
  }
}
</script>

<template>
  <UModal
    v-model:open="abierto"
    title="Asignar cliente"
    description="El auxiliar solo brinda apoyo documental: el asesor responsable no cambia."
    :dismissible="!enviando"
    :close="!enviando"
  >
    <template #body>
      <div class="space-y-4">
        <UFormField label="Auxiliar">
          <UInput :model-value="props.auxiliarNombre" disabled class="w-full" />
        </UFormField>

        <UFormField label="Cliente" required>
          <USelect
            v-model="clienteId"
            :items="opciones"
            value-key="value"
            label-key="label"
            placeholder="Selecciona un cliente"
            :disabled="enviando"
            class="w-full"
            data-campo="cliente"
          />
        </UFormField>

        <p v-if="props.clientes.length === 0" class="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
          No hay clientes disponibles para asignar. Todos los clientes ya están asignados o no se pudieron cargar.
        </p>

        <p v-if="error" role="alert" class="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800">
          {{ error }}
        </p>
      </div>
    </template>

    <template #footer>
      <div class="flex w-full justify-end gap-3">
        <UButton
          color="neutral"
          variant="outline"
          :disabled="enviando"
          data-accion="cancelar-asignar"
          @click="abierto = false"
        >
          Cancelar
        </UButton>
        <UButton
          :loading="enviando"
          :disabled="props.bloqueado || !clienteId"
          icon="i-lucide-user-plus"
          data-accion="confirmar-asignar"
          @click="enviar"
        >
          Asignar cliente
        </UButton>
      </div>
    </template>
  </UModal>
</template>
