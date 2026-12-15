<script setup lang="ts">
import type { DetalleSolicitudServicio, DocumentoExistenteServicio, DocumentoServicio, TipoDocumentoServicio, VinculoDocumentoServicio } from '~/types/servicios-complementarios'
import { useServiciosComplementariosApi } from '~/composables/useServiciosComplementariosApi'
import { useDocumentos } from '~/composables/useDocumentos'
import { fechaServicio, mensajeErrorServicio } from '~/utils/servicios-complementarios'
import { useGestionSessionStore } from '~/stores/gestion-session'
import { ApiError } from '~/utils/api-error'
import DocumentoModal from './DocumentoModal.vue'

const props = defineProps<{ solicitud: DetalleSolicitudServicio, clienteNombre: string }>()
const api = useServiciosComplementariosApi()
const expediente = useDocumentos()
const sesion = useGestionSessionStore()
const toast = useToast()
const documentos = ref<VinculoDocumentoServicio[]>([])
const tipos = ref<TipoDocumentoServicio[]>([])
const existentes = ref<DocumentoExistenteServicio[]>([])
const cargando = ref(true)
const cargandoExistentes = ref(false)
const procesando = ref(false)
const error = ref('')
const errorOperacion = ref('')
const aviso = ref('')
const abierto = ref(false)
const vincularAbierto = ref(false)
const eliminarAbierto = ref(false)
const desvincularAbierto = ref(false)
const seleccionado = ref<VinculoDocumentoServicio | null>(null)
const existenteId = ref('')
const disponibles = computed(() => existentes.value.filter(d => !documentos.value.some(v => v.documento.id === d.id)))

function errorDe(e: unknown) {
  if (e instanceof ApiError && e.status === 401) void sesion.cerrarSesion()
  return mensajeErrorServicio(e)
}
async function cargar() {
  cargando.value = true; error.value = ''
  try {
    const [vinculos, catalogo] = await Promise.all([api.documentos(props.solicitud.id), expediente.tipos()])
    documentos.value = vinculos
    tipos.value = catalogo.map(t => ({ id: t.id, nombre: t.nombre }))
  }
  catch (e) { error.value = errorDe(e) }
  finally { cargando.value = false }
}
async function actualizar() {
  documentos.value = await api.documentos(props.solicitud.id)
}
async function cargarExistentes() {
  cargandoExistentes.value = true; errorOperacion.value = ''
  try {
    const lista = await expediente.listar(props.solicitud.cliente_id)
    existentes.value = lista.map(d => ({ id: d.id, tipo_documento_id: d.tipo_documento_id, nombre_archivo_original: d.nombre_archivo_original }))
  }
  catch (e) { errorOperacion.value = errorDe(e) }
  finally { cargandoExistentes.value = false }
}
function editar(doc: VinculoDocumentoServicio) { seleccionado.value = doc; errorOperacion.value = ''; abierto.value = true }
function nuevo() { seleccionado.value = null; errorOperacion.value = ''; abierto.value = true }
function nombreTipo(doc: DocumentoServicio) { return doc.tipo_documento.nombre || tipos.value.find(t => t.id === doc.tipo_documento_id)?.nombre || 'Tipo no disponible' }
async function guardar(tipoId: number, archivo: File | null) {
  if (procesando.value) return
  procesando.value = true; errorOperacion.value = ''; aviso.value = ''
  try {
    const data = new FormData()
    data.append('cliente_id', props.solicitud.cliente_id)
    data.append('tipo_documento_id', String(tipoId))
    if (archivo) data.append('archivo', archivo)
    if (seleccionado.value) {
      const resultado = await api.editarDocumento(props.solicitud.id, seleccionado.value.documento.id, data)
      if (resultado.limpieza_archivo_anterior_pendiente) aviso.value = 'Documento actualizado. La limpieza del archivo anterior quedó pendiente.'
      else toast.add({ title: 'Documento actualizado', color: 'success' })
    }
    else { await api.subirDocumento(props.solicitud.id, data); toast.add({ title: 'Documento agregado', color: 'success' }) }
    await actualizar()
    abierto.value = false; seleccionado.value = null
  }
  catch (e) { errorOperacion.value = errorDe(e) }
  finally { procesando.value = false }
}
async function descargar(doc: VinculoDocumentoServicio) {
  errorOperacion.value = ''
  try { await api.descargarDocumento(props.solicitud.id, doc.documento.id, doc.documento.nombre_archivo_original || 'documento') }
  catch (e) { errorOperacion.value = errorDe(e) }
}
async function vincular() {
  if (!existenteId.value || procesando.value) return
  procesando.value = true; errorOperacion.value = ''
  try {
    await api.vincularDocumento(props.solicitud.id, existenteId.value)
    await actualizar()
    vincularAbierto.value = false; existenteId.value = ''
    toast.add({ title: 'Documento vinculado', color: 'success' })
  }
  catch (e) { errorOperacion.value = errorDe(e) }
  finally { procesando.value = false }
}
async function quitar(definitivamente: boolean) {
  const doc = seleccionado.value
  if (!doc || procesando.value) return
  procesando.value = true; errorOperacion.value = ''
  try {
    if (definitivamente) await api.eliminarDocumento(props.solicitud.id, doc.documento.id)
    else await api.desvincularDocumento(props.solicitud.id, doc.documento.id)
    await actualizar()
    eliminarAbierto.value = false; desvincularAbierto.value = false; seleccionado.value = null
    toast.add({ title: definitivamente ? 'Documento eliminado' : 'Documento desvinculado', color: 'success' })
  }
  catch (e) { errorOperacion.value = errorDe(e) }
  finally { procesando.value = false }
}
onMounted(() => { void cargar() })
</script>

<template>
  <UCard><div class="flex flex-wrap items-center justify-between gap-3"><div><h3 class="font-display text-lg font-semibold">Documentos</h3><p class="text-sm text-neutral-600">Archivos vinculados a esta solicitud.</p></div><div class="flex flex-wrap gap-2"><UButton icon="i-lucide-link" variant="outline" color="neutral" @click="vincularAbierto = true; cargarExistentes()">Vincular existente</UButton><UButton icon="i-lucide-upload" @click="nuevo">Subir documento</UButton></div></div>
    <UAlert v-if="aviso" class="mt-4" color="warning" :title="aviso" />
    <UAlert v-if="error" class="mt-4" color="error" title="No se pudieron cargar los documentos" :description="error"><template #actions><UButton variant="outline" color="error" @click="cargar">Reintentar</UButton></template></UAlert>
    <p v-if="errorOperacion && !abierto && !vincularAbierto && !eliminarAbierto && !desvincularAbierto" role="alert" class="mt-4 text-sm text-red-700">{{ errorOperacion }}</p>
    <div v-if="cargando" role="status" class="mt-5 space-y-3"><USkeleton v-for="i in 3" :key="i" class="h-12 w-full" /></div>
    <div v-else-if="!error && documentos.length" class="mt-5 overflow-x-auto"><UTable :data="documentos" :columns="[{ accessorKey: 'documento', header: 'Archivo' }, { id: 'tipo', header: 'Tipo de documento' }, { accessorKey: 'creado_el', header: 'Fecha de registro' }, { id: 'acciones', header: 'Acciones' }]" class="min-w-[650px]">
      <template #documento-cell="{ row }"><div class="flex items-center gap-2"><UIcon name="i-lucide-file-text" class="size-5" />{{ row.original.documento.nombre_archivo_original || 'Archivo sin nombre' }}</div></template>
      <template #tipo-cell="{ row }">{{ nombreTipo(row.original.documento) }}</template>
      <template #creado_el-cell="{ row }">{{ fechaServicio(row.original.creado_el) }}</template>
      <template #acciones-cell="{ row }"><div class="flex gap-1"><UTooltip text="Descargar"><UButton icon="i-lucide-download" aria-label="Descargar documento" variant="ghost" color="neutral" @click="descargar(row.original)" /></UTooltip><UTooltip text="Editar"><UButton icon="i-lucide-pencil" aria-label="Editar documento" variant="ghost" color="neutral" @click="editar(row.original)" /></UTooltip><UTooltip text="Desvincular"><UButton icon="i-lucide-link-2-off" aria-label="Desvincular documento" variant="ghost" color="neutral" @click="seleccionado = row.original; errorOperacion = ''; desvincularAbierto = true" /></UTooltip><UTooltip text="Eliminar definitivamente"><UButton icon="i-lucide-trash-2" aria-label="Eliminar documento" variant="ghost" color="error" @click="seleccionado = row.original; errorOperacion = ''; eliminarAbierto = true" /></UTooltip></div></template>
    </UTable></div>
    <div v-else-if="!error" class="py-12 text-center text-neutral-600"><UIcon name="i-lucide-file-text" class="mx-auto size-10 text-neutral-400" /><p class="mt-2">Aún no hay documentos vinculados.</p></div>
    <DocumentoModal v-model:open="abierto" :cliente-nombre="clienteNombre" :cliente-id="solicitud.cliente_id" :documento="seleccionado?.documento" :tipos="tipos" :procesando="procesando" :error-externo="errorOperacion" @guardar="guardar" @descargar="seleccionado && descargar(seleccionado)" />
    <UModal v-model:open="vincularAbierto" title="Vincular documento existente" description="Selecciona un archivo del expediente del cliente."><template #body><p v-if="cargandoExistentes" role="status" class="text-sm text-neutral-600">Cargando expediente…</p><UFormField v-else label="Documento del expediente"><USelect v-model="existenteId" :items="disponibles.map(d => ({ label: d.nombre_archivo_original || `Documento ${d.id}`, value: d.id }))" placeholder="Selecciona un documento" class="w-full" /></UFormField><p v-if="!cargandoExistentes && !disponibles.length" class="mt-3 text-sm text-neutral-600">No hay documentos disponibles para vincular.</p><p v-if="errorOperacion" role="alert" class="mt-3 text-sm text-red-700">{{ errorOperacion }}</p></template><template #footer><div class="flex w-full justify-end gap-3"><UButton color="neutral" variant="outline" :disabled="procesando" @click="vincularAbierto = false">Cancelar</UButton><UButton :loading="procesando" :disabled="procesando || !existenteId" @click="vincular">Vincular</UButton></div></template></UModal>
    <UModal v-model:open="desvincularAbierto" title="Desvincular documento" description="El archivo permanecerá en el expediente del cliente."><template #body><p v-if="seleccionado">¿Desvincular <strong>{{ seleccionado.documento.nombre_archivo_original }}</strong> de esta solicitud?</p><p v-if="errorOperacion" role="alert" class="mt-3 text-sm text-red-700">{{ errorOperacion }}</p></template><template #footer><div class="flex w-full justify-end gap-3"><UButton color="neutral" variant="outline" :disabled="procesando" @click="desvincularAbierto = false">Cancelar</UButton><UButton :loading="procesando" :disabled="procesando" @click="quitar(false)">Desvincular</UButton></div></template></UModal>
    <UModal v-model:open="eliminarAbierto" title="Eliminar documento" description="Esta acción elimina definitivamente el archivo y su registro del expediente."><template #body><p v-if="seleccionado">¿Eliminar <strong>{{ seleccionado.documento.nombre_archivo_original }}</strong> ({{ seleccionado && nombreTipo(seleccionado.documento) }})?</p><p v-if="errorOperacion" role="alert" class="mt-3 text-sm text-red-700">{{ errorOperacion }}</p></template><template #footer><div class="flex w-full justify-end gap-3"><UButton color="neutral" variant="outline" :disabled="procesando" @click="eliminarAbierto = false">Cancelar</UButton><UButton color="error" :loading="procesando" :disabled="procesando" @click="quitar(true)">Eliminar</UButton></div></template></UModal>
  </UCard>
</template>
