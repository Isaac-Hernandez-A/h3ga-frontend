
<script setup lang="ts">
import type { DocumentoEnvioAuxiliar } from '~/types/gestion-auxiliar'

const props = defineProps<{
  open: boolean
  documento: DocumentoEnvioAuxiliar | null
  guardando?: boolean
}>()

const emit = defineEmits<{
  'update:open': [boolean]
  guardar: [documento: DocumentoEnvioAuxiliar, comentario: string]
}>()

const abierto = computed({
  get: () => props.open,
  set: valor => emit('update:open', valor),
})
const comentario = ref<string>('')


const soloLectura = computed(() => {
  const documento = props.documento

  if (!documento) return true

  return (
    documento.estado === 'validado' ||
    documento.estado === 'no_validado' ||
    documento.estatusNombre
      .toLocaleLowerCase('es')
      .includes('cancel')
  )
})

watch(
  () => [props.open, props.documento?.id] as const,
  ([visible]) => {
    if (visible) {
      const texto = props.documento?.observaciones?.trim() ?? ''

      comentario.value = [
        'sin descripción',
        'sin observaciones',
        'sin observaciones registradas',
      ].includes(texto.toLocaleLowerCase('es'))
        ? ''
        : texto
    }
  },
  { immediate: true }
)

function guardarObservaciones() {
  if (
    !props.documento ||
    !comentario.value.trim() ||
    props.guardando ||
    soloLectura.value
  ) return

  emit(
    'guardar',
    props.documento,
    comentario.value.trim()
  )
}
</script>

<template>
  <UModal
    v-model:open="abierto"
    title="Observaciones"
    :dismissible="!props.guardando"
  >
    <template #body>
      <UTextarea
        v-model="comentario"
        placeholder="Escribe observaciones o correcciones..."
        :rows="5"
        maxlength="4000"
        class="w-full"
        :disabled="props.guardando"
        :readonly="soloLectura"
        data-campo="observaciones"
        aria-label="Observaciones"
      />
    </template>

    <template #footer>
      <div class="flex w-full justify-end gap-3">
        <UButton
          color="neutral"
          variant="outline"
          :disabled="props.guardando"
          @click="abierto = false"
        >
          Cerrar
        </UButton>

        <UButton
  v-if="!soloLectura"
  color="primary"
  :loading="props.guardando"
  :disabled="
    !props.documento ||
    !comentario.trim() ||
    Boolean(props.guardando)
  "
  @click="guardarObservaciones"
>
  Aceptar
</UButton>
      </div>
    </template>
  </UModal>
</template>
