<script setup lang="ts">
import type { DocumentoServicio, TipoDocumentoServicio } from '~/types/servicios-complementarios'

const props = defineProps<{ clienteNombre: string, clienteId: string, documento?: DocumentoServicio | null, tipos: TipoDocumentoServicio[], procesando: boolean, errorExterno: string }>()
const emit = defineEmits<{ guardar: [tipoId: number, archivo: File | null], descargar: [] }>()
const open = defineModel<boolean>('open', { required: true })
const tipoId = ref<number | null>(null)
const archivo = ref<File | null>(null)
const error = ref('')
const busquedaTipo = ref('')

function normalizarTexto(valor: string) {
  return valor.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim()
}

const tiposOptions = computed(() => {
  const termino = normalizarTexto(busquedaTipo.value)
  const opciones = props.tipos.map(t => ({ label: t.nombre, value: t.id }))
  if (!termino) return opciones
  return opciones.filter(opcion => normalizarTexto(opcion.label).includes(termino))
})

watch(() => props.documento, d => { tipoId.value = d?.tipo_documento_id ?? null; archivo.value = null; error.value = '' }, { immediate: true })
watch(open, (value) => {
  if (value) { tipoId.value = props.documento?.tipo_documento_id ?? null; archivo.value = null; error.value = ''; busquedaTipo.value = '' }
})
function guardar() {
  if (!tipoId.value || (!props.documento && !archivo.value)) { error.value = 'Selecciona el tipo y un archivo.'; return }
  if (archivo.value && !['application/pdf', 'image/jpeg', 'image/png'].includes(archivo.value.type)) { error.value = 'Selecciona un PDF, JPG o PNG.'; return }
  if (archivo.value && archivo.value.size > 10 * 1024 * 1024) { error.value = 'El archivo supera 10 MiB.'; return }
  emit('guardar', tipoId.value, archivo.value)
}
</script>
<template>
  <UModal v-model:open="open" :title="documento ? 'Editar documento' : 'Subir documento'" :description="documento ? 'Actualiza el tipo o reemplaza el archivo.' : 'Vincula un archivo a esta solicitud.'">
    <template #body>
      <UForm :state="{ tipoId, archivo }" class="space-y-4" @submit="guardar">
        <UFormField label="Cliente relacionado"><UInput :model-value="clienteNombre" icon="i-lucide-user" disabled class="w-full" /></UFormField>
        <UFormField label="Tipo de documento" required>
          <USelectMenu
            v-model="tipoId"
            v-model:search-term="busquedaTipo"
            :items="tiposOptions"
            :disabled="procesando"
            :ignore-filter="true"
            value-key="value"
            label-key="label"
            placeholder="Selecciona un tipo"
            :search-input="{ placeholder: 'Buscar tipo de documento...', icon: 'i-lucide-search' }"
            class="w-full"
          >
            <template #empty>
              No se encontraron documentos
            </template>
          </USelectMenu>
        </UFormField>
        <UCard v-if="documento" variant="subtle"><div class="flex items-center gap-3"><UIcon name="i-lucide-file-text" class="size-6" /><div class="min-w-0 flex-1"><p class="truncate font-medium">{{ documento.nombre_archivo_original || 'Archivo sin nombre' }}</p><p class="text-xs text-neutral-500">Archivo actual</p></div><UTooltip text="Descargar archivo actual"><UButton icon="i-lucide-download" variant="ghost" color="neutral" aria-label="Descargar archivo actual" @click="emit('descargar')" /></UTooltip></div></UCard>
        <UFormField :label="documento ? 'Reemplazar archivo' : 'Archivo'" :required="!documento"><UFileUpload v-model="archivo" accept=".pdf,.jpg,.jpeg,.png" icon="i-lucide-upload" label="Arrastra o selecciona un archivo" description="PDF, JPG o PNG" class="w-full" /></UFormField>
        <p v-if="documento" class="text-sm text-neutral-600">Si no seleccionas un archivo nuevo, se conservará el actual.</p>
        <p v-if="error || errorExterno" role="alert" class="text-sm text-red-700">{{ error || errorExterno }}</p>
        <div class="flex justify-end gap-3"><UButton color="neutral" variant="outline" :disabled="procesando" @click="open = false">Cancelar</UButton><UButton type="submit" :loading="procesando" :disabled="procesando">{{ documento ? 'Guardar cambios' : 'Guardar documento' }}</UButton></div>
      </UForm>
    </template>
  </UModal>
</template>
