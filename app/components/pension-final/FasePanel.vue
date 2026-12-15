<script setup lang="ts">
import type { DocumentoFinal, EstadoFase, FaseFinal, FaseId } from '~/types/pension-final'
import { etapasFinal, tiposDocumentoFinal } from '~/utils/pension-final-mock'

const props = defineProps<{ fase: FaseFinal, clienteId: string }>()
const { actualizarFase, agregarDocumento, quitarDocumento } = usePensionFinal()
const estado = ref<EstadoFase>(props.fase.estado)
const accion = ref(props.fase.accion)
const compromiso = ref(props.fase.compromiso)
const busqueda = ref('')
const formato = ref('Todos los formatos')
const orden = ref('Última actualización')
const subirAbierto = ref(false)
const eliminarAbierto = ref(false)
const seleccionado = ref<DocumentoFinal | null>(null)
const aviso = ref('')
const columnas = [
  { accessorKey: 'nombre', header: 'Documento' },
  { accessorKey: 'creado', header: 'Creado el' },
  { accessorKey: 'tipo', header: 'Tipo' },
  { id: 'acciones', header: 'Acciones' },
]
const paso = computed(() => etapasFinal.indexOf(props.fase.estado))
const documentos = computed(() => {
  const q = busqueda.value.trim().toLocaleLowerCase()
  return props.fase.documentos.filter(d =>
    (!q || `${d.nombre} ${d.tipo}`.toLocaleLowerCase().includes(q))
    && (formato.value === 'Todos los formatos' || d.tipo === formato.value),
  ).toSorted((a, b) => {
    const [da, ma, ya] = a.creado.split('/').map(Number)
    const [db, mb, yb] = b.creado.split('/').map(Number)
    const diff = new Date(ya!, ma! - 1, da!).getTime() - new Date(yb!, mb! - 1, db!).getTime()
    return orden.value === 'Más antiguos' ? diff : -diff
  })
})
function cancelar() { estado.value = props.fase.estado; accion.value = props.fase.accion; compromiso.value = props.fase.compromiso; aviso.value = '' }
function guardar() {
  actualizarFase(props.clienteId, props.fase.id, { estado: estado.value, accion: accion.value, compromiso: compromiso.value })
  aviso.value = 'Cambios guardados localmente.'
}
function subir(tipo: string, archivo: File) {
  agregarDocumento(props.clienteId, props.fase.id, { id: crypto.randomUUID(), nombre: archivo.name, tipo, creado: new Date().toLocaleDateString('es-MX', { day: '2-digit', month: '2-digit', year: 'numeric' }), archivo })
  aviso.value = 'Documento agregado localmente.'
}
function ver(d: DocumentoFinal) {
  if (!d.archivo) { aviso.value = 'El archivo de muestra no está disponible para vista previa.'; return }
  const url = URL.createObjectURL(d.archivo)
  window.open(url, '_blank', 'noopener,noreferrer')
  setTimeout(() => URL.revokeObjectURL(url), 60_000)
}
function descargar(d: DocumentoFinal) {
  if (!d.archivo) { aviso.value = 'El archivo de muestra no está disponible para descarga.'; return }
  const url = URL.createObjectURL(d.archivo)
  const link = document.createElement('a'); link.href = url; link.download = d.nombre; link.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
function eliminar() {
  if (!seleccionado.value) return
  quitarDocumento(props.clienteId, props.fase.id, seleccionado.value.id)
  eliminarAbierto.value = false
  seleccionado.value = null
  aviso.value = 'Documento eliminado localmente.'
}
function icono(id: FaseId) { return id === 'sar92' ? 'i-lucide-shield-check' : id === 'solicitud' || id === 'negativa' || id === 'juicio' ? 'i-lucide-clipboard-list' : 'i-lucide-layers-2' }
</script>

<template>
  <UCard class="text-profundo-500">
    <div class="flex items-center gap-3 border-b border-neutral-200 pb-4">
      <span class="flex size-9 shrink-0 items-center justify-center rounded-full bg-neutral-200"><UIcon :name="icono(fase.id)" class="size-5" /></span>
      <div><h4 class="font-medium">{{ fase.nombre }}</h4><p class="text-xs text-neutral-600">{{ fase.descripcion }}</p></div>
    </div>
    <div class="final-fase-pasos relative mt-5 grid gap-1 text-center text-[11px] font-semibold sm:text-xs" :style="{ '--progress-width': `${paso * 20}%` }">
      <div v-for="(etapa, i) in etapasFinal" :key="etapa" class="relative min-w-0">
        <div class="mx-auto mb-2 flex size-8 items-center justify-center rounded-full" :class="i <= paso ? 'bg-acento-500 text-profundo-900' : 'bg-neutral-200 text-neutral-600'">
          <UIcon v-if="i < paso || paso === 4" name="i-lucide-check" class="size-4" /><span v-else>{{ i + 1 }}</span>
        </div>
        <span :class="i === paso ? 'text-profundo-500' : 'text-neutral-700'">{{ etapa }}</span>
      </div>
    </div>
    <UForm :state="{ estado, accion, compromiso }" class="mt-5 space-y-3" @submit="guardar">
      <div class="grid gap-3 lg:grid-cols-2">
        <UFormField label="Estado"><USelect v-model="estado" :items="[...etapasFinal]" class="w-full" /></UFormField>
        <UAlert :color="estado === 'Finalizado' ? 'success' : 'info'" variant="subtle" :icon="estado === 'Finalizado' ? 'i-lucide-check' : 'i-lucide-thumbs-up'" :title="estado === 'Finalizado' ? 'Seguimiento finalizado.' : 'F2 En proceso'" class="self-end" />
        <UFormField label="Acción pendiente" hint="Opcional"><UInput v-model="accion" class="w-full" /></UFormField>
        <UFormField label="Fecha compromiso" hint="Opcional"><UInput v-model="compromiso" placeholder="dd/mm/aaaa" class="w-full" /></UFormField>
      </div>
      <div class="flex justify-end gap-2"><UButton color="neutral" variant="outline" @click="cancelar">Cancelar</UButton><UButton type="submit" class="bg-acento-500 text-profundo-900 hover:bg-acento-400">Guardar cambios</UButton></div>
    </UForm>
    <div class="mt-4 border-t border-neutral-200 pt-4">
      <div class="flex items-center justify-between gap-3"><h5 class="font-medium"><UIcon name="i-lucide-folder" class="mr-1 inline size-4" />Documentos</h5><UButton icon="i-lucide-upload" class="bg-profundo-500 text-white hover:bg-profundo-600" @click="subirAbierto = true">Subir archivo</UButton></div>
      <div class="final-documentos-filtros mt-3 grid gap-2">
        <UInput v-model="busqueda" icon="i-lucide-search" placeholder="Buscar archivo, tipo o acción..." aria-label="Buscar documento" class="w-full" />
        <USelect v-model="formato" :items="['Todos los formatos', ...tiposDocumentoFinal]" aria-label="Filtrar por formato" />
        <USelect v-model="orden" :items="['Última actualización', 'Más antiguos']" aria-label="Ordenar documentos" />
      </div>
      <div v-if="documentos.length" class="final-documentos-tabla mt-3 overflow-x-auto"><UTable :data="documentos" :columns="columnas" class="min-w-[600px]">
        <template #nombre-cell="{ row }"><span class="flex items-center gap-2 font-semibold"><span class="flex size-7 items-center justify-center rounded-full bg-acento-300"><UIcon name="i-lucide-file-text" class="size-4" /></span>{{ row.original.nombre }}</span></template>
        <template #acciones-cell="{ row }"><div class="flex justify-end gap-1"><UTooltip text="Ver"><UButton icon="i-lucide-eye" aria-label="Ver documento" color="neutral" variant="ghost" @click="ver(row.original)" /></UTooltip><UTooltip text="Descargar"><UButton icon="i-lucide-download" aria-label="Descargar documento" color="neutral" variant="ghost" @click="descargar(row.original)" /></UTooltip><UTooltip text="Eliminar"><UButton icon="i-lucide-trash-2" aria-label="Eliminar documento" color="neutral" variant="ghost" @click="seleccionado = row.original; eliminarAbierto = true" /></UTooltip></div></template>
      </UTable></div>
      <p v-else class="mt-4 text-sm text-neutral-600">No hay documentos que coincidan.</p>
      <p v-if="aviso" role="status" class="mt-3 text-sm text-marca-700">{{ aviso }}</p>
    </div>
    <PensionFinalSubirDocumentoModal v-model:open="subirAbierto" @guardar="subir" />
    <UModal v-model:open="eliminarAbierto" title="Eliminar documento" description="El documento se quitará de esta sesión de demostración.">
      <template #body><p v-if="seleccionado">¿Eliminar {{ seleccionado.nombre }}?</p></template>
      <template #footer><div class="flex w-full justify-end gap-2"><UButton color="neutral" variant="outline" @click="eliminarAbierto = false">Cancelar</UButton><UButton color="error" @click="eliminar">Eliminar</UButton></div></template>
    </UModal>
  </UCard>
</template>

<style scoped>
.final-fase-pasos { grid-template-columns: repeat(5, minmax(0, 1fr)); }
.final-fase-pasos::before, .final-fase-pasos::after { content: ''; position: absolute; top: 16px; left: 10%; border-top: 2px solid; }
.final-fase-pasos::before { width: 80%; border-color: #e1e7e7; }
.final-fase-pasos::after { width: var(--progress-width); border-color: #ffcc00; }
.final-documentos-tabla :deep(thead) { background: #e4f7f9; }
.final-documentos-tabla :deep(tbody tr:nth-child(even)) { background: #caeff2; }
@media (min-width: 768px) { .final-documentos-filtros { grid-template-columns: minmax(0, 1fr) auto auto; } }
</style>
