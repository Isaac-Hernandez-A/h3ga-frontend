<script setup lang="ts">
import type { CatalogoServicio, ClienteServicio } from '~/types/servicios-complementarios'
import { nombreClienteServicio } from '~/utils/servicios-complementarios'

const props = defineProps<{ clientes: ClienteServicio[], servicios: CatalogoServicio[], procesando: boolean, cargandoClientes: boolean, errorExterno: string }>()
const emit = defineEmits<{ registrar: [clienteId: string, servicioId: number], personalizado: [clienteId: string], buscar: [texto: string] }>()
const open = defineModel<boolean>('open', { required: true })
const busqueda = ref('')
const clienteId = ref('')
const servicioId = ref<number | 'personalizado' | null>(null)
const error = ref('')
const clientesFiltrados = computed(() => props.clientes.filter(c => nombreClienteServicio(c).toLocaleLowerCase().includes(busqueda.value.toLocaleLowerCase())))
watch(busqueda, texto => emit('buscar', texto))
function registrar() {
  if (!clienteId.value || !servicioId.value) { error.value = 'Selecciona un cliente y un servicio.'; return }
  if (servicioId.value === 'personalizado') { emit('personalizado', clienteId.value); open.value = false; return }
  emit('registrar', clienteId.value, servicioId.value)
}
</script>

<template>
  <UModal v-model:open="open" title="Nueva solicitud" description="Selecciona un cliente existente y el servicio complementario.">
    <template #body>
      <UForm :state="{ clienteId, servicioId }" class="space-y-4" @submit="registrar">
        <UFormField label="Buscar cliente"><UInput v-model="busqueda" icon="i-lucide-search" placeholder="Nombre del cliente" class="w-full" /></UFormField>
        <UFormField label="Cliente" required><USelect v-model="clienteId" :items="clientesFiltrados.map(c => ({ label: nombreClienteServicio(c), value: c.id }))" placeholder="Selecciona un cliente" class="w-full" /></UFormField>
        <p v-if="cargandoClientes" role="status" class="text-sm text-neutral-600">Buscando clientes disponibles…</p>
        <UFormField label="Servicio complementario" required><USelect v-model="servicioId" :items="[...servicios.map(s => ({ label: s.nombre, value: s.id })), { label: 'Crear servicio personalizado', value: 'personalizado' }]" placeholder="Selecciona un servicio" class="w-full" /></UFormField>
        <p v-if="error || errorExterno" role="alert" class="text-sm text-red-700">{{ error || errorExterno }}</p>
        <div class="flex justify-end gap-3"><UButton color="neutral" variant="outline" :disabled="procesando" @click="open = false">Cancelar</UButton><UButton type="submit" icon="i-lucide-plus" :loading="procesando" :disabled="procesando">Registrar solicitud</UButton></div>
      </UForm>
    </template>
  </UModal>
</template>
