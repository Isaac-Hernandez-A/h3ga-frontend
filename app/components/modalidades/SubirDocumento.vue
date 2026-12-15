<script setup lang="ts">
import type { ModalidadId } from '~/types/modalidades'
import { nombresModalidad } from './datos'

const props = defineProps<{ clienteNombre: string, modalidad: ModalidadId, modalidades: ModalidadId[] }>()
const emit = defineEmits<{ cerrar: [] }>()
const tipo = ref('')
const fase = ref<ModalidadId>(props.modalidad)
const archivo = ref<File | null>(null)
const error = ref('')
const input = ref<HTMLInputElement | null>(null)
function retirar() { archivo.value = null; if (input.value) input.value.value = '' }
function aceptar() { error.value = 'La carga documental estará disponible en la etapa 4.' }
</script>

<template>
  <div class="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" @click.self="emit('cerrar')">
    <div role="dialog" aria-modal="true" aria-labelledby="titulo-subir" class="w-full max-w-[730px] overflow-hidden rounded-xl bg-white text-profundo-500 shadow-xl">
      <div class="flex items-start justify-between p-6 pb-2"><div><h2 id="titulo-subir" class="flex items-center gap-2 font-display text-2xl font-semibold"><UIcon name="i-lucide-upload" />Subir documento</h2><p class="mt-1 text-sm text-neutral-600">La carga documental estará disponible en la etapa 4.</p></div><UButton icon="i-lucide-x" variant="ghost" color="neutral" aria-label="Cerrar" @click="emit('cerrar')" /></div>
      <form class="space-y-3 px-6 pb-6" @submit.prevent="aceptar">
        <label class="block text-sm">Cliente<input :value="clienteNombre" readonly class="mt-1 block w-full rounded-md border border-neutral-300 bg-neutral-100 px-3 py-2"></label>
        <label class="block text-sm">Tipo de documento <span aria-hidden="true">*</span><select v-model="tipo" disabled class="mt-1 block w-full rounded-md border border-neutral-300 bg-white px-3 py-2"><option value="">Catálogo no disponible</option></select></label>
        <label class="block text-sm">Fase <span aria-hidden="true">*</span><select v-model="fase" disabled class="mt-1 block w-full rounded-md border border-neutral-300 bg-white px-3 py-2"><option v-for="opcion in modalidades" :key="opcion" :value="opcion">{{ nombresModalidad[opcion] }}</option></select></label>
        <div class="rounded-lg border-2 border-dashed border-neutral-400 bg-neutral-100 p-6 text-center"><UIcon name="i-lucide-upload" class="mx-auto size-7" /><p class="mt-2 text-sm">Arrastra o selecciona los archivos del cliente aquí</p><UButton icon="i-lucide-folder-open" variant="link" color="neutral" disabled>Seleccionar archivo</UButton><p class="text-xs text-neutral-500">PDF, DOC, DOCX, JPG, PNG · máximo 10 MiB</p><input ref="input" type="file" disabled accept=".pdf,.doc,.docx,.jpg,.jpeg,.png" class="sr-only" aria-label="Archivo"></div>
        <div v-if="archivo" class="flex items-center justify-between gap-3 rounded-lg bg-marca-100 p-3 text-sm"><div class="min-w-0"><p class="truncate font-semibold">{{ archivo.name }}</p><p class="text-xs text-neutral-600">{{ (archivo.size / 1024 / 1024).toFixed(2) }} MiB · listo para registrar</p></div><UButton variant="link" color="neutral" @click="retirar">Retirar</UButton></div>
        <p v-if="error" role="alert" class="text-sm text-red-700">{{ error }}</p>
        <div class="flex justify-end gap-2 border-t pt-4"><UButton variant="outline" color="neutral" @click="emit('cerrar')">Cancelar</UButton><UButton type="submit" color="warning" disabled>Aceptar</UButton></div>
      </form>
    </div>
  </div>
</template>
