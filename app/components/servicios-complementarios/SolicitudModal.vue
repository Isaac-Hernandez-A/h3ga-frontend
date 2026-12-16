<script setup lang="ts">
import type {
  CatalogoServicio,
  ClienteServicio
} from '~/types/servicios-complementarios'

import { nombreClienteServicio } from '~/utils/servicios-complementarios'

const props = defineProps<{
  clientes: ClienteServicio[]
  servicios: CatalogoServicio[]
  procesando: boolean
  cargandoClientes: boolean
  errorExterno: string
}>()

const emit = defineEmits<{
  registrar: [clienteId: string, servicioId: number]
  personalizado: [clienteId: string]
  buscar: [texto: string]
}>()

const open = defineModel<boolean>('open', {
  required: true
})

const busqueda = ref('')
const clienteId = ref('')
const servicioId = ref<number | 'personalizado' | null>(null)
const error = ref('')

// Opciones de clientes
const clientesOptions = computed(() =>
  props.clientes.map(cliente => ({
    label: nombreClienteServicio(cliente),
    value: cliente.id
  }))
)

// Opciones de servicios complementarios
const serviciosOptions = computed(() => [
  ...props.servicios.map(servicio => ({
    label: servicio.nombre,
    value: servicio.id
  })),
  {
    label: 'Crear servicio personalizado',
    value: 'personalizado' as const
  }
])

// Búsqueda de clientes desde el selector
watch(busqueda, texto => emit('buscar', texto))

function registrar() {
  error.value = ''

  if (!clienteId.value || servicioId.value === null) {
    error.value = 'Selecciona un cliente y un servicio.'
    return
  }

  if (servicioId.value === 'personalizado') {
    emit('personalizado', clienteId.value)
    open.value = false
    return
  }

  emit('registrar', clienteId.value, servicioId.value)
}
</script>

<template>
  <UModal
    v-model:open="open"
    title="Nueva solicitud"
    description="Selecciona un cliente existente y el servicio complementario."
  >
    <template #body>
      <UForm
        :state="{ clienteId, servicioId }"
        class="space-y-4"
        @submit="registrar"
      >
        <!-- Selector de cliente -->
        <UFormField label="Cliente" required>
          <USelectMenu
            v-model="clienteId"
            v-model:search-term="busqueda"
            :items="clientesOptions"
            :loading="cargandoClientes"
            :disabled="procesando"
            :ignore-filter="true"
            value-key="value"
            label-key="label"
            placeholder="Selecciona un cliente"
            :search-input="{
              placeholder: 'Buscar cliente...'
            }"
            class="w-full"
          />
        </UFormField>

        <!-- Selector de servicio complementario -->
        <UFormField label="Servicio complementario" required>
          <USelect
            v-model="servicioId"
            :items="serviciosOptions"
            :disabled="procesando"
            value-key="value"
            label-key="label"
            placeholder="Selecciona un servicio"
            class="w-full"
          />
        </UFormField>

        <!-- Mensaje de error -->
        <p
          v-if="error || errorExterno"
          role="alert"
          class="text-sm text-red-700"
        >
          {{ error || errorExterno }}
        </p>

        <!-- Botones de acción -->
        <div class="flex justify-end gap-3">
          <UButton
            color="neutral"
            variant="outline"
            :disabled="procesando"
            @click="open = false"
          >
            Cancelar
          </UButton>

          <UButton
            type="submit"
            icon="i-lucide-plus"
            :loading="procesando"
            :disabled="procesando"
          >
            Registrar solicitud
          </UButton>
        </div>
      </UForm>
    </template>
  </UModal>
</template>
