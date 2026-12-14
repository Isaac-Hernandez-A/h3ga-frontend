<script setup lang="ts">
import type { ClienteOpcionAuxiliar, FaseAuxiliar } from '~/types/gestion-auxiliar'
import { mensajeErrorOperacion } from '~/utils/gestion-auxiliar'

const props = defineProps<{
  open: boolean
  clientes: ClienteOpcionAuxiliar[]
  bloqueado: boolean
  cargarFases: (clienteId: string) => Promise<FaseAuxiliar[]>
  crear: (payload: { clienteId: string, titulo: string, descripcion: string, etapaId: string | null }) => Promise<void>
}>()

const emit = defineEmits<{
  'update:open': [boolean]
  creada: []
}>()

const abierto = computed({
  get: () => props.open,
  set: valor => emit('update:open', valor),
})

const clienteId = ref('')
const titulo = ref('')
const descripcion = ref('')
const etapaId = ref('')
const fases = ref<FaseAuxiliar[]>([])
const estadoFases = ref<'idle' | 'pending' | 'success' | 'error'>('idle')
const errorFases = ref('')
const error = ref('')
const enviando = ref(false)
let secuenciaFases = 0

const opcionesClientes = computed(() => props.clientes.map(cliente => ({
  label: cliente.nombre,
  value: cliente.id,
})))

const opcionesFases = computed(() => fases.value.map(fase => ({
  label: `${fase.numeroPaso}. ${fase.nombre}`,
  value: fase.id,
})))

watch(() => props.open, (abiertoAhora) => {
  if (!abiertoAhora) return
  secuenciaFases++
  clienteId.value = ''
  titulo.value = ''
  descripcion.value = ''
  etapaId.value = ''
  fases.value = []
  estadoFases.value = 'idle'
  errorFases.value = ''
  error.value = ''
  enviando.value = false
})

async function cargarFasesDelCliente() {
  const cliente = clienteId.value
  const turno = ++secuenciaFases
  etapaId.value = ''
  fases.value = []
  errorFases.value = ''
  if (!cliente) {
    estadoFases.value = 'idle'
    return
  }
  estadoFases.value = 'pending'
  try {
    const resultado = await props.cargarFases(cliente)
    if (turno !== secuenciaFases) return
    fases.value = resultado
    estadoFases.value = 'success'
  }
  catch (e) {
    if (turno !== secuenciaFases) return
    estadoFases.value = 'error'
    errorFases.value = mensajeErrorOperacion(e)
  }
}

watch(clienteId, () => {
  if (!props.open) return
  void cargarFasesDelCliente()
})

async function enviar() {
  if (enviando.value || props.bloqueado) return
  if (!clienteId.value) {
    error.value = 'Selecciona un cliente.'
    return
  }
  if (!titulo.value.trim()) {
    error.value = 'Escribe el nombre de la tarea.'
    return
  }
  error.value = ''
  enviando.value = true
  try {
    await props.crear({
      clienteId: clienteId.value,
      titulo: titulo.value.trim(),
      descripcion: descripcion.value.trim(),
      etapaId: etapaId.value || null,
    })
    emit('creada')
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
    title="Nueva tarea"
    :dismissible="!enviando"
    :close="!enviando"
  >
    <template #body>
      <div class="space-y-4">
        <UFormField label="Cliente relacionado" required>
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

        <p v-if="props.clientes.length === 0" class="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
          El auxiliar no tiene clientes activos. Asigna un cliente antes de crear una tarea.
        </p>

        <UFormField label="Nombre de la tarea" required>
          <UInput
            v-model="titulo"
            placeholder="Ej. Elaborar contrato de servicios"
            maxlength="250"
            :disabled="enviando"
            class="w-full"
            data-campo="titulo"
          />
        </UFormField>

        <UFormField label="Descripción">
          <template #label>
            <span>Descripción <span class="font-normal text-neutral-500">Opcional</span></span>
          </template>
          <UTextarea
            v-model="descripcion"
            placeholder="Indica al auxiliar qué debe hacer."
            :rows="4"
            maxlength="4000"
            :disabled="enviando"
            class="w-full"
            data-campo="descripcion"
          />
        </UFormField>

        <UFormField label="Fase">
          <template #label>
            <span>Fase <span class="font-normal text-neutral-500">Opcional</span></span>
          </template>
          <USelect
            v-model="etapaId"
            :items="opcionesFases"
            value-key="value"
            label-key="label"
            placeholder="Selecciona una fase"
            :disabled="enviando || !clienteId || estadoFases === 'pending' || estadoFases === 'error'"
            :loading="estadoFases === 'pending'"
            class="w-full"
            data-campo="fase"
          />
          <p v-if="estadoFases === 'error'" class="mt-1 text-xs text-red-700" role="alert">
            {{ errorFases }}
            <button type="button" class="underline disabled:opacity-50" :disabled="props.bloqueado" @click="cargarFasesDelCliente">
              Reintentar
            </button>
          </p>
          <p v-else-if="clienteId && estadoFases === 'success' && fases.length === 0" class="mt-1 text-xs text-neutral-600">
            El cliente no tiene fases registradas. Puedes crear la tarea sin fase.
          </p>
        </UFormField>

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
          data-accion="cancelar-nueva-tarea"
          @click="abierto = false"
        >
          Cancelar
        </UButton>
        <UButton
          :loading="enviando"
          :disabled="props.bloqueado || !clienteId || !titulo.trim()"
          icon="i-lucide-plus"
          data-accion="confirmar-nueva-tarea"
          @click="enviar"
        >
          Crear tarea
        </UButton>
      </div>
    </template>
  </UModal>
</template>
