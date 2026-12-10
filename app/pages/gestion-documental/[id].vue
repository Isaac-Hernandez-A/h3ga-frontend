<script setup lang="ts">
import type { DocumentoGestion } from '~/types/gestion-documental-detalle'
import { useGestionDetalle } from '~/composables/useGestionDetalle'
import { fechaLocalISO, formatearFechaCorta } from '~/utils/fechas'
import { normalizarTexto } from '~/utils/texto'
import GestionPerfil from '~/components/gestion-documental/GestionPerfil.vue'

const POR_PAGINA_DOCUMENTOS = 3

definePageMeta({ titulo: 'Gestión Documental' })
const eliminar = ref<DocumentoGestion | null>(null)
const eliminarAbierto = computed({
  get: () => eliminar.value !== null,
  set: v => { if (!v) eliminar.value = null },
})

function confirmarEliminacion(d: DocumentoGestion) {
  eliminar.value = d
}
async function eliminarDocumento() {
  const documento = eliminar.value

  if (!documento || limiteActivo()) return

  try {
    await api.delete(`/gestion/documental/documentos/${documento.id}`)

    eliminar.value = null

    toast.add({
      title: 'Documento eliminado',
      description: 'El documento se eliminó correctamente.',
      color: 'success',
    })

    await cargar()
  }
  catch (e) {
    const limitado = registrarLimite(e)

    toast.add({
      title: limitado
        ? 'Se alcanzó el límite de solicitudes'
        : 'No se pudo eliminar el documento',
      description: e instanceof Error ? e.message : undefined,
      color: 'error',
    })
  }
}
const route = useRoute()
const id = computed(() => String(route.params.id ?? ''))
const { cliente, detalle, institucional, documentos, tareasPendientes, etapasCliente, fasesCliente, avanceGlobal, afore, estado, estadoDetalle, estadoInstitucional, estadoDocumentos, estadoTareas, estadoEtapas, error, errorDocumentos, errorTareas, nombreAsesor, cargar, api, segundosEspera, registrarLimite, limiteActivo } = useGestionDetalle(id)
const busqueda = ref('')
const filtro = ref('')
const fase = ref('')
const pagina = ref(1)
const subirAbierto = ref(false)
const editar = ref<DocumentoGestion | null>(null)
const editarAbierto = computed({ get: () => editar.value !== null, set: v => { if (!v) editar.value = null } })
const referencia = ref('')
const observaciones = ref('')
const archivo = ref<File | null>(null)
const archivoError = ref('')
const vista = ref<string | null>(null)
const vistaMime = ref('')
const vistaNombre = ref('')
let vistaTurno = 0
const vistaAbierta = computed({ get: () => vista.value !== null, set: v => { if (!v) cerrarVista() } })
const fases = computed(() => [...new Set(documentos.value.flatMap(d => d.etapa_tramite?.etapas_proceso?.nombre ? [d.etapa_tramite.etapas_proceso.nombre] : []))])
const filtrados = computed(() => documentos.value.filter(d => (!filtro.value || d.estatus === filtro.value) && (!fase.value || d.etapa_tramite?.etapas_proceso?.nombre === fase.value) && normalizarTexto(d.nombre_archivo_original ?? '').includes(normalizarTexto(busqueda.value))))
const paginas = computed(() => Math.max(1, Math.ceil(filtrados.value.length / POR_PAGINA_DOCUMENTOS)))
const visibles = computed(() => filtrados.value.slice((pagina.value - 1) * POR_PAGINA_DOCUMENTOS, pagina.value * POR_PAGINA_DOCUMENTOS))
const columnas = [{ accessorKey: 'nombre', header: 'Documento' }, { accessorKey: 'fecha', header: 'Creado el' }, { accessorKey: 'tipo', header: 'Tipo' }, { accessorKey: 'fase', header: 'Fase' }, { accessorKey: 'estado', header: 'Estado' }, { accessorKey: 'acciones', header: 'Acciones' }]
const estadosDocumentales = {
  si: { texto: 'Aprobado', color: 'success', icono: 'i-lucide-circle-check' },
  por_confirmar: { texto: 'Pendiente', color: 'warning', icono: 'i-lucide-clock' },
  no: { texto: 'Cancelado', color: 'error', icono: 'i-lucide-circle-x' },
} as const
const fasesPorId = computed(() => new Map(fasesCliente.value.map(etapa => [etapa.id, etapa.nombre])))
const faseTarea = (tarea: { etapa_tramite_id?: string | null }) => tarea.etapa_tramite_id ? fasesPorId.value.get(tarea.etapa_tramite_id) ?? null : null
const estadoDocumento = (estado: DocumentoGestion['estatus']) => estado && estadosDocumentales[estado] ? estadosDocumentales[estado] : { texto: 'No disponible', color: 'neutral' as const, icono: 'i-lucide-circle-help' }
const fecha = (v: string | null | undefined) => v ? formatearFechaCorta(fechaLocalISO(v)) : 'No disponible'
const mensaje = computed(() => error.value === 404 ? 'Cliente no encontrado o fuera de tu alcance.' : error.value === 403 ? 'No tienes permiso para consultar este expediente.' : error.value === 401 ? 'La sesión de Gestión venció o no es válida.' : error.value === 429 ? 'Se alcanzó el límite de solicitudes.' : 'No se pudo cargar el expediente.')
const mensajeSecundario = (codigo: number | null, seccion: string) => codigo === 401 ? 'La sesión de Gestión venció o no es válida.' : codigo === 403 ? `No tienes permiso para consultar ${seccion}.` : codigo === 429 ? 'Se alcanzó el límite de solicitudes.' : `No se pudieron consultar ${seccion}.`
const toast = useToast()
watch([busqueda, filtro, fase], () => { pagina.value = 1 })
watch(paginas, (total) => { if (pagina.value > total) pagina.value = total })
watch(id, () => { busqueda.value = ''; filtro.value = ''; fase.value = ''; pagina.value = 1; editar.value = null; subirAbierto.value = false; cerrarVista() })
function avisarVerArchivos() { toast.add({ title: 'Vista de archivos disponible próximamente' }) }
function abrirEdicion(d: DocumentoGestion) { editar.value = d; referencia.value = d.numero_referencia ?? ''; observaciones.value = d.observaciones ?? '' }
function elegirArchivo(e: Event) {
  archivo.value = (e.target as HTMLInputElement).files?.[0] ?? null
  archivoError.value = archivo.value && (archivo.value.size > 10 * 1024 * 1024 || !['application/pdf', 'image/png', 'image/jpeg'].includes(archivo.value.type)) ? 'Selecciona un PDF, JPG o PNG de hasta 10 MiB.' : ''
}
function cerrarVista() { vistaTurno++; if (vista.value) URL.revokeObjectURL(vista.value); vista.value = null; vistaNombre.value = '' }
async function visualizar(d: DocumentoGestion) {
  if (limiteActivo()) return
  cerrarVista()
  const turno = vistaTurno
  try {
    const resultado = await api.obtenerArchivo(`/gestion/documental/documentos/${d.id}/visualizar`, d.nombre_archivo_original ?? 'Documento')
    if (turno !== vistaTurno) return
    if (!['application/pdf', 'image/png', 'image/jpeg'].includes(resultado.blob.type)) { toast.add({ title: 'Vista previa no disponible', description: 'Descarga este archivo para consultarlo.', color: 'warning' }); return }
    vistaMime.value = resultado.blob.type
    vistaNombre.value = resultado.nombre
    vista.value = URL.createObjectURL(resultado.blob)
  }
  catch (e) { if (turno === vistaTurno) { const limitado = registrarLimite(e); toast.add({ title: limitado ? 'Se alcanzó el límite de solicitudes' : 'No se pudo visualizar el documento', color: 'error' }) } }
}
watch(cliente, (v) => { if (!v) { editar.value = null; subirAbierto.value = false; cerrarVista() } }, { flush: 'sync' })
onBeforeUnmount(cerrarVista)
</script>

<template>
  <section class="space-y-5">
    <div class="flex flex-wrap items-center justify-between">
      <UButton to="/gestion-documental" icon="i-lucide-undo-2" color="neutral" variant="ghost">Regresar</UButton>
    <UButton data-ver-archivos type="button" icon="i-lucide-files" color="neutral" variant="outline" @click="avisarVerArchivos">Ver archivos</UButton>
    </div>
    <p v-if="segundosEspera > 0" role="status" class="rounded-lg bg-amber-50 p-3 text-sm text-amber-800">Se alcanzó el límite de solicitudes. Puedes reintentar en {{ segundosEspera }} segundos.</p>
    <p v-if="estado === 'pending'" role="status" class="py-12 text-center">Cargando expediente…</p>
    <div v-else-if="estado === 'error'" role="alert" class="rounded-xl bg-white p-8 text-center"><p>{{ mensaje }}</p><UButton class="mt-3" color="neutral" variant="outline" :disabled="segundosEspera > 0" @click="cargar">Reintentar</UButton></div>
    <div v-else-if="cliente" class="grid grid-cols-1 items-start gap-6 xl:grid-cols-12">
      <div class="xl:col-span-5" ><GestionPerfil :cliente="cliente" :detalle="detalle" :institucional="institucional" :asesor="nombreAsesor" :afore="afore" :etapas-cliente="etapasCliente" :avance-global="avanceGlobal" :estado-etapas="estadoEtapas" :estado-institucional="estadoInstitucional" /><p v-if="estadoDetalle === 'pending' || estadoInstitucional === 'pending'" role="status" class="mt-2 text-sm text-neutral-600">Cargando datos adicionales…</p><p v-else-if="estadoDetalle === 'error' || estadoInstitucional === 'error'" role="alert" class="mt-2 text-sm text-neutral-600">Algunos datos del cliente no están disponibles. <button class="underline disabled:opacity-50" :disabled="segundosEspera > 0" @click="cargar">Reintentar</button></p></div>
      <div class="min-w-0 space-y-6 xl:col-span-7">
        <section class="rounded-xl bg-white p-5 shadow-sm lg:col-span-8">
          <div class="flex flex-wrap items-center justify-between gap-3">
            <h2 class="flex items-center gap-2 font-display text-2xl font-semibold text-profundo-700"><UIcon name="i-lucide-folder-clock" class="size-7" />Archivos subidos para revisión</h2>
            <div class="flex flex-wrap gap-2">
              
              <UButton icon="i-lucide-plus" color="neutral" variant="outline" @click="subirAbierto = true">Añadir documentos</UButton>
            </div>
          </div>
          <p class="mt-2 text-sm text-neutral-600">Los estados corresponden al expediente, no a la revisión de envíos.</p>
          <div class="mt-4 flex flex-wrap items-end gap-3">
  <label class="text-sm">
    Estado
    <select
      v-model="filtro"
      class="ml-2 rounded border border-neutral-300 p-2"
    >
      <option value="">Todos</option>
      <option
        v-for="(opcion, valor) in estadosDocumentales"
        :key="valor"
        :value="valor"
      >
        {{ opcion.texto }}
      </option>
    </select>
  </label>

  <label class="text-sm">
    Fase
    <select
      v-model="fase"
      :disabled="!fases.length"
      class="ml-2 rounded border border-neutral-300 p-2 disabled:opacity-50"
    >
      <option value="">Todas</option>
      <option v-for="nombre in fases" :key="nombre" :value="nombre">
        {{ nombre }}
      </option>
    </select>
  </label>

  <UInput
    v-model="busqueda"
    icon="i-lucide-search"
    class="min-w-[200px] flex-1"
    placeholder="Buscar documento"
    aria-label="Buscar documento"
  />
</div>
          <p v-if="estadoDocumentos === 'pending'" role="status" class="py-8 text-center">Cargando documentos…</p>
          <div v-else-if="estadoDocumentos === 'error'" role="alert" class="py-8 text-center">{{ mensajeSecundario(errorDocumentos, 'los documentos') }} <button class="underline disabled:opacity-50" :disabled="segundosEspera > 0" @click="cargar">Reintentar</button></div>
          <p v-else-if="!documentos.length" class="py-8 text-center text-neutral-600">El expediente no tiene documentos.</p>
          <p v-else-if="!filtrados.length" class="py-8 text-center text-neutral-600">No se encontraron documentos.</p>
          <div v-else class="mt-4 rounded-lg border border-neutral-200"><UTable :data="visibles" :columns="columnas" :ui="{ root: 'overflow-visible', base: 'w-full table-fixed', th: 'whitespace-normal px-2', td: 'whitespace-normal break-words px-2' }">
            <template #nombre-cell="{ row }">
  <button
    type="button"
    class="min-w-0 max-w-full inline-flex items-center gap-2 text-left text-marca-600 hover:underline"
    @click="visualizar(row.original)"
  >
    <UIcon name="i-lucide-file-text" class="size-5 shrink-0" />
    <span class="break-all min-w-0 flex-1">
      {{ row.original.nombre_archivo_original || 'Nombre no disponible' }}
    </span>
  </button>
</template>
            <template #fecha-cell="{ row }">{{ fecha(row.original.fecha_carga) }}</template>
            <template #tipo-cell="{ row }">{{ row.original.tipo_documento?.nombre || 'No disponible' }}</template>
            <template #fase-cell="{ row }">{{ row.original.etapa_tramite?.etapas_proceso?.nombre || 'No disponible' }}</template>
            <template #estado-cell="{ row }"><UBadge :color="estadoDocumento(row.original.estatus).color" variant="outline" :icon="estadoDocumento(row.original.estatus).icono">{{ estadoDocumento(row.original.estatus).texto }}</UBadge></template>
              <template #acciones-cell="{ row }">
  <div class="flex flex-col flex-nowrap items-center justify-center gap-1">
  <UButton
    icon="i-lucide-download"
    color="neutral"
    variant="ghost"
    :disabled="segundosEspera > 0"
    :aria-label="`Ver documento ${row.original.nombre_archivo_original || ''}`"
    @click="visualizar(row.original)"
  />

  <UButton
    icon="i-lucide-pencil"
    color="neutral"
    variant="ghost"
    :aria-label="`Editar ${row.original.nombre_archivo_original || ''}`"
    @click="abrirEdicion(row.original)"
  />

  <UButton
    icon="i-lucide-trash-2"
    color="error"
    variant="ghost"
    :aria-label="`Eliminar ${row.original.nombre_archivo_original || ''}`"
    @click="confirmarEliminacion(row.original)"
  />
  
  </div>
</template>
      </UTable></div>
          <div v-if="estadoDocumentos === 'success' && filtrados.length" class="mt-4 flex items-center justify-center gap-3"><UButton color="neutral" variant="outline" :disabled="pagina <= 1" @click="pagina--">Anterior</UButton><span class="sr-only">Página {{ pagina }} de {{ paginas }}</span><span aria-current="page" class="rounded-md bg-marca-500 px-3 py-2 font-semibold text-white">{{ pagina }}</span><UButton color="neutral" variant="outline" :disabled="pagina >= paginas" @click="pagina++">Siguiente</UButton></div>
        </section>


<section
  data-pendientes-recabar
  class="overflow-hidden rounded-lg bg-white"
>
  <h2
    class="flex items-center gap-3 border-b border-neutral-300 px-5 py-4 font-display text-2xl font-semibold text-profundo-700"
  >
    <UIcon
      name="i-lucide-folder"
      class="size-6 shrink-0"
    />
    Documentos Pendientes por Recabar
  </h2>

  <p
    v-if="estadoTareas === 'pending'"
    role="status"
    class="px-5 py-4"
  >
    Cargando documentos pendientes…
  </p>

  <p
    v-else-if="estadoTareas === 'error'"
    role="alert"
    class="px-5 py-4"
  >
    {{ mensajeSecundario(errorTareas, 'los documentos pendientes') }}
    <button
      class="underline disabled:opacity-50"
      :disabled="segundosEspera > 0"
      @click="cargar"
    >
      Reintentar
    </button>
  </p>

  <p
    v-else-if="!tareasPendientes.length"
    class="px-5 py-4 text-acento-600"
  >
    No hay documentos pendientes por recabar.
  </p>

  <div v-else>
    <details
      v-for="tarea in tareasPendientes"
      :key="tarea.id"
      class="group border-b border-neutral-300 last:border-b-0"
    >
      <summary
        class="flex cursor-pointer list-none items-center gap-3 px-5 py-4 [&::-webkit-details-marker]:hidden"
      >
        <UIcon
          name="i-lucide-file-text"
          class="size-6 shrink-0 text-marca-600"
        />

        <span class="min-w-0 flex-1 break-words text-lg text-marca-600">
          {{ tarea.titulo }}
        </span>

        <span class="shrink-0 text-xs text-neutral-600">
          Enviado: {{ fecha(tarea.creado_en) }}
        </span>

        <UIcon
          name="i-lucide-chevron-down"
          class="size-5 shrink-0 text-neutral-400 transition-transform duration-200 group-open:rotate-180"
        />
      </summary>

      <div class="space-y-2 bg-marca-100 px-5 py-4 text-sm text-profundo-700">
        <p class="whitespace-pre-wrap">
          Descripción: {{ tarea.instrucciones }}
        </p>

        <p v-if="faseTarea(tarea)">
          Fase: {{ faseTarea(tarea) }}
        </p>
      </div>
    </details>
  </div>
</section>
   
      </div>
    </div>
    <UModal v-model:open="subirAbierto" title="Subir documento" description="La carga estará disponible en una próxima integración."><template #body><div class="space-y-4"><p>Cliente: {{ [cliente?.nombre, cliente?.apellido_paterno, cliente?.apellido_materno].filter(Boolean).join(' ') }}</p><UFormField label="Tipo"><UInput disabled placeholder="Catálogo no disponible" /></UFormField><UFormField label="Fase"><UInput disabled placeholder="No disponible" /></UFormField><UFormField label="Archivo"><input type="file" accept=".pdf,.jpg,.jpeg,.png" @change="elegirArchivo"><p v-if="archivoError" class="text-sm text-red-700">{{ archivoError }}</p></UFormField></div></template><template #footer><UButton color="neutral" variant="outline" @click="subirAbierto = false">Cancelar</UButton><UButton disabled>Guardar cambios</UButton></template></UModal>
    <UModal v-model:open="editarAbierto" title="Editar documento" description="La edición de metadatos estará disponible en una próxima integración."><template #body><div v-if="editar" class="space-y-4"><p>Documento: {{ editar.nombre_archivo_original || 'No disponible' }}</p><p>Tipo: {{ editar.tipo_documento?.nombre || 'No disponible' }}</p><p>Fase: {{ editar.etapa_tramite?.etapas_proceso?.nombre || 'No disponible' }}</p><UFormField label="Número de referencia"><UInput v-model="referencia" maxlength="200" class="w-full" /></UFormField><UFormField label="Observaciones"><UTextarea v-model="observaciones" :maxlength="4000" class="w-full" /></UFormField></div></template><template #footer><UButton color="neutral" variant="outline" @click="editar = null">Cancelar</UButton><UButton disabled>Guardar cambios</UButton></template></UModal>
    <UModal 
    v-model:open="vistaAbierta"
  :title="vistaNombre"
  description="Vista previa del documento"
  :ui="{ content: 'sm:max-w-4xl' }"
>
  <template #body>
    <img
      v-if="vista && vistaMime.startsWith('image/')"
      :src="vista"
      :alt="vistaNombre"
      class="mx-auto max-h-[70vh] max-w-full"
    >

    <iframe
      v-else-if="vista"
      :src="vista"
      :title="vistaNombre"
      sandbox=""
      class="h-[70vh] w-full"
    />
  </template>
</UModal>
<UModal
  v-model:open="eliminarAbierto"
  title="Eliminar documento"
  description="Confirma si deseas eliminar este archivo."
>
  <template #body>
    <p>
      ¿Estás seguro de eliminar
      <strong>{{ eliminar?.nombre_archivo_original }}</strong>?
    </p>
  </template>

  <template #footer>
    <UButton
      color="neutral"
      variant="outline"
      @click="eliminar = null"
    >
      Cancelar
    </UButton>

    <UButton
      color="error"
      @click="eliminarDocumento"
    >
      Eliminar
    </UButton>
  </template>
</UModal>
  </section>
</template>
