<script setup lang="ts">
import type { FaseAuxiliar } from '~/types/gestion-auxiliar'
import type { TareaAuxiliarGestion } from '~/types/gestion-auxiliar-api'
import { mensajeErrorOperacion, nombreCompleto } from '~/utils/gestion-auxiliar'

const props = defineProps<{
  open: boolean
  tarea: TareaAuxiliarGestion | null
  bloqueado: boolean
  cargarFases: (clienteId: string) => Promise<FaseAuxiliar[]>
  guardar: (
    id: string,
    cambios: {
      titulo?: string
      instrucciones?: string
      etapa_tramite_id?: string | null
    },
  ) => Promise<void>
}>()

const emit = defineEmits<{
  'update:open': [boolean]
  actualizada: []
}>()

const abierto = computed({
  get: () => props.open,
  set: valor => emit('update:open', valor),
})

const titulo = ref('')
const descripcion = ref('')
const etapaId = ref('')
const fases = ref<FaseAuxiliar[]>([])

const estadoFases = ref<'idle' | 'pending' | 'success' | 'error'>('idle')
const errorFases = ref('')
const error = ref('')
const enviando = ref(false)

let secuenciaFases = 0

const clienteNombre = computed(() =>
  nombreCompleto(props.tarea?.clientes) || 'Cliente no disponible',
)

const opcionesFases = computed(() => [
  {
    label: 'Sin fase',
    value: 'sin_fase',
  },
  ...fases.value.map(fase => ({
    label: `${fase.numeroPaso}. ${fase.nombre}`,
    value: fase.id,
  })),
])

async function cargarFasesDelCliente() {
  const tarea = props.tarea
  if (!tarea) return

  const turno = ++secuenciaFases

  estadoFases.value = 'pending'
  errorFases.value = ''

  try {
    const resultado = await props.cargarFases(tarea.cliente_id)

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

watch(
  () => [props.open, props.tarea?.id] as const,
  ([abiertoAhora]) => {
    secuenciaFases++

    if (!abiertoAhora || !props.tarea) return

    titulo.value = props.tarea.titulo
    descripcion.value = props.tarea.instrucciones ?? ''
    etapaId.value = props.tarea.etapa_tramite_id ?? 'sin_fase'

    fases.value = []
    estadoFases.value = 'idle'
    errorFases.value = ''
    error.value = ''
    enviando.value = false

    void cargarFasesDelCliente()
  },
  { immediate: true },
)

async function enviar() {
  const tarea = props.tarea

  if (
    !tarea ||
    enviando.value ||
    props.bloqueado ||
    estadoFases.value === 'pending'
  ) return

  const nuevoTitulo = titulo.value.trim()
  const nuevaDescripcion = descripcion.value.trim()

  if (!nuevoTitulo) {
    error.value = 'Escribe el nombre de la tarea.'
    return
  }

  if (nuevoTitulo.length > 250) {
    error.value = 'El nombre no puede superar los 250 caracteres.'
    return
  }

  const cambios: {
    titulo?: string
    instrucciones?: string
    etapa_tramite_id?: string | null
  } = {}

  if (nuevoTitulo !== tarea.titulo) {
    cambios.titulo = nuevoTitulo
  }

  if (nuevaDescripcion !== (tarea.instrucciones ?? '')) {
    cambios.instrucciones = nuevaDescripcion || 'Sin descripción'
  }

  if (estadoFases.value === 'success') {
    const nuevaEtapa = etapaId.value === 'sin_fase'
      ? null
      : etapaId.value || null

    if (nuevaEtapa !== (tarea.etapa_tramite_id ?? null)) {
      cambios.etapa_tramite_id = nuevaEtapa
    }
  }

  if (!Object.keys(cambios).length) {
    abierto.value = false
    return
  }

  error.value = ''
  enviando.value = true

  try {
    await props.guardar(tarea.id, cambios)

    emit('actualizada')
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
    title="Editar tarea"
    :dismissible="!enviando"
    :close="!enviando"
  >
    <template #body>
      <div class="space-y-4">

        <UFormField label="Cliente relacionado">
          <UInput
            :model-value="clienteNombre"
            readonly
            disabled
            class="w-full"
            data-campo="cliente"
          />

          <p class="mt-1 text-xs text-neutral-500">
            El cliente relacionado no puede modificarse.
          </p>
        </UFormField>

        <UFormField label="Nombre de la tarea" required>
          <UInput
            v-model="titulo"
            placeholder="Escribe el nombre de la tarea"
            maxlength="250"
            :disabled="enviando"
            class="w-full"
            data-campo="titulo"
          />
        </UFormField>

        <UFormField label="Descripción">
          <template #label>
            <span>
              Descripción
              <span class="font-normal text-neutral-500">
                Opcional
              </span>
            </span>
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
            <span>
              Fase
              <span class="font-normal text-neutral-500">
                Opcional
              </span>
            </span>
          </template>

          <USelect
            v-model="etapaId"
            :items="opcionesFases"
            value-key="value"
            label-key="label"
            placeholder="Selecciona una fase"
            :disabled="
              enviando ||
              estadoFases === 'pending' ||
              estadoFases === 'error'
            "
            :loading="estadoFases === 'pending'"
            class="w-full"
            data-campo="fase"
          />

          <p
            v-if="estadoFases === 'error'"
            class="mt-1 text-xs text-red-700"
            role="alert"
          >
            {{ errorFases }}

            <button
              type="button"
              class="underline disabled:opacity-50"
              :disabled="props.bloqueado || enviando"
              @click="cargarFasesDelCliente"
            >
              Reintentar
            </button>
          </p>

          <p
            v-else-if="
              estadoFases === 'success' &&
              fases.length === 0
            "
            class="mt-1 text-xs text-neutral-600"
          >
            El cliente no tiene fases registradas.
          </p>
        </UFormField>

        <p
          v-if="error"
          role="alert"
          class="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800"
        >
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
          data-accion="cancelar-editar-tarea"
          @click="abierto = false"
        >
          Cancelar
        </UButton>

        <UButton
          icon="i-lucide-save"
          :loading="enviando"
          :disabled="
            props.bloqueado ||
            !titulo.trim() ||
            estadoFases === 'pending'
          "
          data-accion="confirmar-editar-tarea"
          @click="enviar"
        >
          Guardar cambios
        </UButton>

      </div>
    </template>
  </UModal>
</template>