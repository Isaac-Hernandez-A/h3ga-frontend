<script setup lang="ts">
import type { FormatoInstitucional } from '~/types/formato-institucional'
import { etiquetaTipo, fechaFormato, presentarFormato } from '~/utils/formatos-presentacion'
import { useFormatosApi } from '~/composables/useFormatosApi'
import { mensajeErrorFormatos } from '~/utils/formatos-error'

const props = defineProps<{ open: boolean, formato: FormatoInstitucional | null, descargar: (formato: FormatoInstitucional) => Promise<void> }>()
const emit = defineEmits<{ 'update:open': [boolean] }>()
const abierto = computed({ get: () => props.open, set: valor => emit('update:open', valor) })
const api = useFormatosApi()
const actual = ref<FormatoInstitucional | null>(null)
const error = ref('')
const cargando = ref(false)
const vistaPdf = ref<string | null>(null)
const errorVista = ref('')
let secuencia = 0

function liberarVista() {
  if (vistaPdf.value) URL.revokeObjectURL(vistaPdf.value)
  vistaPdf.value = null
}

watch(() => [props.open, props.formato?.id] as const, async () => {
  const turno = ++secuencia
  liberarVista()
  if (!props.open || !props.formato) return
  actual.value = props.formato
  cargando.value = true
  error.value = ''
  errorVista.value = ''
  try {
    const dato = await api.detalle(props.formato.id)
    if (turno !== secuencia) return
    actual.value = presentarFormato(dato)
    if (actual.value.tipo === 'pdf') {
      try {
        const archivo = await api.obtenerArchivo(actual.value.id, actual.value.archivoNombre ?? 'formato.pdf')
        if (turno !== secuencia) return
        vistaPdf.value = URL.createObjectURL(archivo.blob)
      }
      catch (e) { if (turno === secuencia) errorVista.value = mensajeErrorFormatos(e, 'No se pudo previsualizar el PDF.') }
    }
  }
  catch (e) { if (turno === secuencia) { error.value = mensajeErrorFormatos(e, 'No se pudo consultar el formato.'); errorVista.value = error.value } }
  finally { if (turno === secuencia) cargando.value = false }
})
onBeforeUnmount(() => { secuencia++; liberarVista() })
</script>

<template>
  <UModal v-model:open="abierto" :title="actual?.nombre ?? formato?.nombre ?? 'Detalle del formato'" :ui="{ content: 'sm:max-w-[900px]' }">
    <template #body>
      <div v-if="actual" class="space-y-4">
        <div class="flex flex-wrap gap-x-8 gap-y-2 text-sm text-neutral-600"><span><strong class="text-profundo-700">Dependencia:</strong> {{ actual.dependencia }}</span><span><strong class="text-profundo-700">Tipo:</strong> {{ etiquetaTipo(actual.tipo) }}</span><span><strong class="text-profundo-700">Creado:</strong> {{ fechaFormato(actual.creado) }}</span></div>
        <p class="text-sm text-neutral-700">{{ actual.descripcion || 'Sin descripción.' }}</p>
        <p v-if="cargando" role="status" class="text-sm text-neutral-600">Cargando detalle…</p>
        <p v-if="error" role="alert" class="text-sm text-red-700">{{ error }}</p>
        <div class="flex min-h-[320px] flex-col items-center justify-center rounded-lg bg-neutral-100 px-6 text-center text-profundo-500">
          <iframe v-if="vistaPdf" :src="vistaPdf" :title="`Vista previa de ${actual.nombre}`" class="h-[480px] w-full" />
          <template v-else><UIcon :name="actual.tipo === 'enlace' ? 'i-lucide-external-link' : 'i-lucide-file-text'" class="mb-3 size-12" /><p class="font-semibold">{{ actual.tipo === 'pdf' ? 'Vista previa del documento' : actual.tipo === 'word' ? 'Documento Word' : 'Enlace institucional' }}</p><p class="mt-1 max-w-md text-sm text-neutral-600">{{ errorVista || (actual.tipo === 'pdf' ? 'Cargando vista previa…' : actual.tipo === 'word' ? 'Este formato se consulta mediante descarga.' : actual.url ?? 'Enlace no disponible.') }}</p></template>
        </div>
      </div>
    </template>
    <template #footer><div class="flex w-full justify-end gap-3"><UButton color="neutral" variant="outline" @click="abierto = false">Cerrar</UButton><UButton v-if="actual && actual.tipo !== 'enlace'" icon="i-lucide-download" class="bg-acento-500 text-profundo-700" @click="props.descargar(actual)">Descargar</UButton></div></template>
  </UModal>
</template>
