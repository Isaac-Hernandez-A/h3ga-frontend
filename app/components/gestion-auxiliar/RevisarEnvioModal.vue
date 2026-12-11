<script setup lang="ts">
import type { DocumentoEnvioAuxiliar } from '~/types/gestion-auxiliar'
import { mensajeErrorOperacion } from '~/utils/gestion-auxiliar'

const props = defineProps<{
  open: boolean
  documento: DocumentoEnvioAuxiliar | null
  resultado: 'validado' | 'no_validado'
  bloqueado: boolean
  revisar: (envioId: string, resultado: 'validado' | 'no_validado', comentario?: string) => Promise<void>
}>()

const emit = defineEmits<{
  'update:open': [boolean]
  revisado: []
}>()

const abierto = computed({
  get: () => props.open,
  set: valor => emit('update:open', valor),
})

const comentario = ref('')
const error = ref('')
const enviando = ref(false)

watch(() => props.open, (abiertoAhora) => {
  if (!abiertoAhora) return
  comentario.value = ''
  error.value = ''
  enviando.value = false
})

async function enviar() {
  if (enviando.value || props.bloqueado || !props.documento) return
  const texto = comentario.value.trim()
  if (props.resultado === 'no_validado' && !texto) {
    error.value = 'Escribe la observación que debe corregir el auxiliar.'
    return
  }
  error.value = ''
  enviando.value = true
  try {
    await props.revisar(props.documento.id, props.resultado, texto)
    emit('revisado')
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
    title="Observaciones de la tarea"
    description="Dar observaciones sobre el documento recibido por el auxiliar, señalar posibles inconsistencias y solicitar las correcciones necesarias para su validación."
    :dismissible="!enviando"
    :close="!enviando"
  >
    <template #body>
      <div class="space-y-4">
        <UFormField label="Documento">
          <UInput :model-value="props.documento?.nombreArchivo ?? 'No disponible'" disabled class="w-full" />
        </UFormField>

        <UFormField
          label="Observaciones"
          :required="props.resultado === 'no_validado'"
        >
          <UTextarea
            v-model="comentario"
            :placeholder="props.resultado === 'no_validado' ? 'Describe qué debe corregir el auxiliar...' : 'Sin descripción'"
            :rows="5"
            maxlength="4000"
            :disabled="enviando"
            class="w-full"
            data-campo="observaciones"
          />
        </UFormField>

        <p v-if="props.resultado === 'validado'" class="rounded-lg border border-green-200 bg-green-50 p-3 text-sm text-green-900">
          Al validar, el documento se incorpora al expediente y la tarea puede quedar validada si todos sus documentos están aprobados.
        </p>
        <p v-else class="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
          Al no validar, la tarea relacionada pasa a correcciones y el auxiliar deberá atender esta observación.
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
          data-accion="cancelar-revision"
          @click="abierto = false"
        >
          Cancelar
        </UButton>
        <UButton
          :color="props.resultado === 'validado' ? 'success' : 'primary'"
          :loading="enviando"
          :disabled="props.bloqueado || !props.documento"
          data-accion="confirmar-revision"
          @click="enviar"
        >
          Aceptar
        </UButton>
      </div>
    </template>
  </UModal>
</template>
