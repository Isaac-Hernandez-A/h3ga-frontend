<script setup lang="ts">
import type { ClienteServicio } from '~/types/servicios-complementarios'
import { nombreClienteServicio } from '~/utils/servicios-complementarios'
const props = defineProps<{ clientes: ClienteServicio[], clienteInicial?: string, procesando: boolean, errorExterno: string }>()
const emit = defineEmits<{ registrar: [nombre: string, descripcion: string, clienteId: string] }>()
const open = defineModel<boolean>('open', { required: true })
const nombre = ref('')
const descripcion = ref('')
const clienteId = ref('')
const error = ref('')
watch(() => props.clienteInicial, value => { clienteId.value = value ?? '' }, { immediate: true })
function registrar() {
  if (!nombre.value.trim() || !descripcion.value.trim() || !clienteId.value) { error.value = 'Completa todos los campos obligatorios.'; return }
  emit('registrar', nombre.value.trim(), descripcion.value.trim(), clienteId.value)
}
</script>
<template>
  <UModal v-model:open="open" title="Servicio personalizado" description="Registra un servicio para esta solicitud.">
    <template #body>
      <UForm :state="{ nombre, descripcion, clienteId }" class="space-y-4" @submit="registrar">
        <UFormField label="Nombre del servicio" required><UInput v-model="nombre" class="w-full" /></UFormField>
        <UFormField label="Descripción del servicio" required><UTextarea v-model="descripcion" class="w-full" /></UFormField>
        <UFormField label="Cliente relacionado" required><USelect v-model="clienteId" :items="clientes.map(c => ({ label: nombreClienteServicio(c), value: c.id }))" class="w-full" /></UFormField>
        <p v-if="error || errorExterno" role="alert" class="text-sm text-red-700">{{ error || errorExterno }}</p>
        <div class="flex justify-end gap-3"><UButton color="neutral" variant="outline" :disabled="procesando" @click="open = false">Cancelar</UButton><UButton type="submit" :loading="procesando" :disabled="procesando">Registrar</UButton></div>
      </UForm>
    </template>
  </UModal>
</template>
