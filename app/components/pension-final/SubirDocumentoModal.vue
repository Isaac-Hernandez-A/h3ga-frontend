<script setup lang="ts">
import { tiposDocumentoFinal } from '~/utils/pension-final-mock'

const abierto = defineModel<boolean>('open', { required: true })
const emit = defineEmits<{ guardar: [tipo: string, archivo: File] }>()
const tipo = ref('Constancia IMSS')
const archivo = ref<File | null>(null)
const error = ref('')

function guardar() {
  if (!archivo.value) { error.value = 'Selecciona un archivo.'; return }
  if (!['image/svg+xml', 'image/png', 'image/jpeg'].includes(archivo.value.type)) { error.value = 'Selecciona un SVG, PNG o JPG.'; return }
  emit('guardar', tipo.value, archivo.value)
  abierto.value = false
  archivo.value = null
  error.value = ''
}
</script>

<template>
  <UModal v-model:open="abierto" title="Subir documentos" description="Selecciona o arrastra los documentos requeridos para el expediente del cliente." :ui="{ content: 'sm:max-w-[730px]' }">
    <template #body>
      <UForm :state="{ tipo, archivo }" class="space-y-4" @submit="guardar">
        <UFormField label="Tipo" required>
          <USelect v-model="tipo" :items="tiposDocumentoFinal" class="w-full" />
        </UFormField>
        <UFormField label="Archivo" required>
          <UFileUpload v-model="archivo" accept=".svg,.png,.jpg,.jpeg" icon="i-lucide-upload" label="Arrastra o selecciona los archivos del cliente aquí" description="SVG, PNG, JPG" class="w-full" />
        </UFormField>
        <p v-if="error" role="alert" class="text-sm text-red-700">{{ error }}</p>
        <p class="text-xs text-neutral-500">El archivo se conserva solo durante esta sesión de demostración.</p>
        <div class="flex justify-end gap-2 border-t border-neutral-200 pt-4">
          <UButton color="neutral" variant="outline" @click="abierto = false">Cancelar</UButton>
          <UButton type="submit" class="bg-acento-500 text-profundo-900 hover:bg-acento-400">Guardar cambios</UButton>
        </div>
      </UForm>
    </template>
  </UModal>
</template>
