<script setup lang="ts">
import type { ClienteOpcionAuxiliar, OpcionAuxiliar } from '~/types/gestion-auxiliar'
import { mensajeErrorOperacion } from '~/utils/gestion-auxiliar'

const props = defineProps<{
  open: boolean
  auxiliares: OpcionAuxiliar[]
  clientesParaAuxiliar: (auxiliarId: string) => ClienteOpcionAuxiliar[]
  bloqueado: boolean
  vincular: (payload: { auxiliarId: string, clienteId: string }) => Promise<void>
}>()

const emit = defineEmits<{
  'update:open': [boolean]
  vinculado: []
}>()

const abierto = computed({
  get: () => props.open,
  set: valor => emit('update:open', valor),
})

const auxiliarId = ref('')
const clienteId = ref('')
const error = ref('')
const enviando = ref(false)

const opcionesAuxiliares = computed(() => props.auxiliares.map(auxiliar => ({
  label: auxiliar.nombre,
  value: auxiliar.id,
})))

const opcionesClientes = computed(() => {
  if (!auxiliarId.value) return []
  return props.clientesParaAuxiliar(auxiliarId.value).map(cliente => ({
    label: cliente.nombre,
    value: cliente.id,
  }))
})

watch(() => props.open, (abiertoAhora) => {
  if (!abiertoAhora) return
  auxiliarId.value = ''
  clienteId.value = ''
  error.value = ''
  enviando.value = false
})

watch(auxiliarId, () => {
  clienteId.value = ''
  error.value = ''
})

async function enviar() {
  if (enviando.value || props.bloqueado) return
  if (!auxiliarId.value) {
    error.value = 'Selecciona un auxiliar.'
    return
  }
  if (!clienteId.value) {
    error.value = 'Selecciona un cliente para vincular al auxiliar.'
    return
  }
  error.value = ''
  enviando.value = true
  try {
    await props.vincular({ auxiliarId: auxiliarId.value, clienteId: clienteId.value })
    emit('vinculado')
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
    title="Vincular auxiliar"
    description="Selecciona un auxiliar existente. NO se crea una cuenta nueva."
    :dismissible="!enviando"
    :close="!enviando"
  >
    <template #body>
      <div class="space-y-4">
        <UFormField label="Auxiliar" required>
          <USelect
            v-model="auxiliarId"
            :items="opcionesAuxiliares"
            value-key="value"
            label-key="label"
            placeholder="Selecciona un auxiliar"
            :disabled="enviando"
            class="w-full"
            data-campo="auxiliar"
          />
        </UFormField>

        <p v-if="props.auxiliares.length === 0" class="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
          No hay auxiliares disponibles. Actualiza la lista e inténtalo de nuevo.
        </p>

        <UFormField
          v-if="auxiliarId"
          label="Cliente"
          required
          help="El vínculo se crea como una asignación de cliente; el asesor responsable no cambia."
        >
          <USelect
            v-model="clienteId"
            :items="opcionesClientes"
            value-key="value"
            label-key="label"
            placeholder="Selecciona un cliente"
            :disabled="enviando"
            class="w-full"
            data-campo="cliente"
          />
        </UFormField>

        <p v-if="auxiliarId && opcionesClientes.length === 0" class="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
          Este auxiliar ya tiene asignados todos tus clientes. Puedes reactivar una asignación desactivada desde su panel.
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
          data-accion="cancelar-vincular"
          @click="abierto = false"
        >
          Cancelar
        </UButton>
        <UButton
          :loading="enviando"
          :disabled="props.bloqueado || !auxiliarId || !clienteId"
          icon="i-lucide-user-plus"
          data-accion="confirmar-vincular"
          @click="enviar"
        >
          Vincular auxiliar
        </UButton>
      </div>
    </template>
  </UModal>
</template>
