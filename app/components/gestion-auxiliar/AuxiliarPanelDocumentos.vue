<script setup lang="ts">
import type { DocumentoEnvioAuxiliar } from '~/types/gestion-auxiliar'
import { mensajeErrorOperacion } from '~/utils/gestion-auxiliar'

const props = defineProps<{
  documentos: DocumentoEnvioAuxiliar[]
  estado: 'idle' | 'pending' | 'success' | 'error'
  error: number | null
  parciales: { clienteId: string, clienteNombre: string }[]
  esAsesor: boolean
  bloqueado: boolean
  segundosEspera: number
  reintentar: () => Promise<void>
  descargar: (documento: DocumentoEnvioAuxiliar) => Promise<void>
}>()

const emit = defineEmits<{
  observaciones: [documento: DocumentoEnvioAuxiliar]
  validar: [documento: DocumentoEnvioAuxiliar]
  cancelar: [documento: DocumentoEnvioAuxiliar]
  noValidar: [documento: DocumentoEnvioAuxiliar]
}>()
const busqueda = ref('')
const filtro = ref<'todos' | 'cancelada' | 'validada' | 'en_proceso'>('todos')
const descargando = ref<string | null>(null)
const errorDescarga = ref('')
const opcionesEstado = [
  { label: 'Todos los estados', value: 'todos' },
  { label: 'Cancelada', value: 'cancelada' },
  { label: 'Validada', value: 'validada' },
  { label: 'En proceso', value: 'en_proceso' },
]
function estadoVisual(
  documento: DocumentoEnvioAuxiliar,
): 'cancelada' | 'validada' | 'en_proceso' {
  if (
    documento.estado === 'cancelado' ||
    documento.estatusNombre.toLocaleLowerCase('es').includes('cancel')
  ) {
    return 'cancelada'
  }

  if (documento.estado === 'validado') {
    return 'validada'
  }

  return 'en_proceso'
}
function puedeCancelar(documento: DocumentoEnvioAuxiliar): boolean {
  return (
    props.esAsesor &&
    !documento.esFinal &&
    (
      documento.estado === 'pendiente' ||
      documento.estado === 'no_validado'
    )
  )
}

function puedeValidar(documento: DocumentoEnvioAuxiliar): boolean {
  return (
    props.esAsesor &&
    !documento.esFinal &&
    documento.estado === 'pendiente' &&
    documento.versionId !== null
  )
}

function puedeAñadirObservaciones(documento: DocumentoEnvioAuxiliar): boolean {
  return puedeValidar(documento)
}

function tieneObservaciones(
  documento: DocumentoEnvioAuxiliar
): boolean {
  const texto = documento.observaciones?.trim() ?? ''

  return (
    texto.length > 0 &&
    ![
      'sin descripción',
      'sin observaciones',
      'sin observaciones registradas',
    ].includes(texto.toLocaleLowerCase('es'))
  )
}


const documentosVisibles = computed(() => {
  const texto = busqueda.value.trim().toLocaleLowerCase('es')
  return props.documentos.filter((d) => {
    if (filtro.value !== 'todos' && estadoVisual(d) !== filtro.value) return false
    return !texto || [d.nombreArchivo, d.titulo, d.clienteNombre, d.tipoDocumento].some(v => v.toLocaleLowerCase('es').includes(texto))
  })
})
function mensajeError(): string {
  if (props.error === 429) return 'Se alcanzó el límite de solicitudes. Espera un momento antes de reintentar.'
  if (props.error === 403) return 'No tienes permiso para consultar estos documentos.'
  if (props.error === 401) return 'La sesión de Gestión venció. Inicia sesión de nuevo.'
  return 'No se pudieron cargar los documentos enviados. Inténtalo de nuevo.'
}
async function descargarArchivo(documento: DocumentoEnvioAuxiliar) {
  if (!documento.versionId || descargando.value) return
  descargando.value = documento.id
  errorDescarga.value = ''
  try { await props.descargar(documento) }
  catch (e) { errorDescarga.value = mensajeErrorOperacion(e) }
  finally { descargando.value = null }
}
</script>

<template>
  <div class="min-w-0">
    <div class="flex flex-wrap items-start justify-between gap-3 border-b border-neutral-200 pb-4">
      <div>
        <h3 class="font-semibold text-profundo-900">Documentos enviados</h3>
        <p class="mt-1 text-sm text-neutral-600">Documentos que el auxiliar envió como resultado de sus tareas.</p>
      </div>
    </div>
    <div class="mt-4 flex flex-wrap gap-3">
      <label class="min-w-0 flex-1 basis-64 text-sm font-medium text-profundo-700">Buscar
        <UInput v-model="busqueda" icon="i-lucide-search" placeholder="Buscar por archivo o cliente..." aria-label="Buscar documento por archivo o cliente" class="mt-1 w-full" />
      </label>
      <label class="min-w-52 text-sm font-medium text-profundo-700">Estado
        <USelect v-model="filtro" :items="opcionesEstado" value-key="value" label-key="label" aria-label="Filtrar documentos por estado" class="mt-1 w-full" />
      </label>
    </div>
    <div v-if="props.parciales.length" role="alert" class="mt-4 rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">
      <p>No se pudieron cargar los documentos de {{ props.parciales.map(c => c.clienteNombre).join(', ') }}.</p>
      <UButton size="xs" color="warning" variant="outline" class="mt-2" :loading="props.estado === 'pending'" :disabled="props.bloqueado || props.segundosEspera > 0" data-accion="reintentar-documentos" @click="props.reintentar">Reintentar documentos</UButton>
    </div>
    <p v-if="props.estado === 'pending' || props.estado === 'idle'" role="status" class="mt-6 py-8 text-center text-sm text-neutral-600">Cargando documentos.</p>
    <p v-if="errorDescarga" role="alert" class="mt-4 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800">{{ errorDescarga }}</p>
    <div v-if="props.estado === 'error'" role="alert" class="mt-6 rounded-lg border border-red-200 bg-red-50 p-6 text-center text-sm text-red-800">
      <p>{{ mensajeError() }}</p>
      <p v-if="props.error === 429 && props.segundosEspera > 0" class="mt-2 text-neutral-700">Puedes reintentar en {{ props.segundosEspera }} segundos.</p>
      <UButton color="neutral" variant="outline" class="mt-3" :disabled="props.bloqueado || (props.error === 429 && props.segundosEspera > 0)" @click="props.reintentar">Reintentar</UButton>
    </div>
    <p v-else-if="documentosVisibles.length === 0" class="mt-6 rounded-lg border border-dashed border-neutral-300 p-8 text-center text-sm text-neutral-600">
      {{ props.documentos.length === 0 ? 'El auxiliar todavía no tiene documentos enviados.' : 'No se encontraron documentos con ese filtro.' }}
    </p>
    <div v-else class="mt-4 max-w-full overflow-x-auto">
      <table class="w-full min-w-[1120px] table-fixed border-collapse text-left text-sm">
        <thead><tr class="border-b border-neutral-200 text-xs uppercase tracking-wide text-neutral-500">
          <th class="w-[14%] py-2 pr-4 font-semibold">Documento</th><th class="w-[17%] py-2 pr-4 font-semibold">Descripción</th><th class="w-[18%] py-2 pr-6 font-semibold">Observaciones</th><th class="w-[16%] py-2 pr-6 font-semibold">Cliente</th><th class="w-[11%] py-2 pr-4 font-semibold">Fase</th><th class="w-[9%] py-2 pr-4 font-semibold">Estado</th><th class="w-[15%] py-2 text-right font-semibold">Acciones</th>
        </tr></thead>
        <tbody>
          <tr v-for="documento in documentosVisibles" :key="documento.id" data-documento class="border-b border-neutral-100 align-top odd:bg-neutral-50/60">
            <td class="break-words py-3 pr-4">
              <UButton v-if="documento.versionId" color="neutral" variant="ghost" size="xs" class="!px-0 text-left font-medium text-marca-700 hover:underline" :loading="descargando === documento.id" :disabled="props.bloqueado" data-accion="descargar-documento" @click="descargarArchivo(documento)">{{ documento.nombreArchivo }}</UButton>
              <span v-else class="block break-words text-neutral-700">{{ documento.nombreArchivo }}</span>
              <span class="mt-1 block text-xs text-neutral-500">{{ documento.tipoDocumento }}</span>
            </td>
            <td class="whitespace-pre-line wrap-break-words py-3 pr-4 text-neutral-700">{{ documento.descripcion }}</td>
            <td class="whitespace-pre-line wrap-break-words py-3 pr-6 text-neutral-700">
  {{
    tieneObservaciones(documento)
      ? documento.observaciones
      : 'Sin observaciones'
  }}
</td>
            <td class="wrap-break-words py-3 pr-6 text-neutral-700">{{ documento.clienteNombre }}</td>
            <td class="wrap-break-words py-3 pr-4 text-neutral-700">{{ documento.fase ?? 'Sin fase' }}</td>
            <td class="py-3 pr-4"><UBadge :color="estadoVisual(documento) === 'validada' ? 'success' : estadoVisual(documento) === 'cancelada' ? 'error' : 'warning'" variant="subtle">{{ estadoVisual(documento) === 'validada' ? 'Validada' : estadoVisual(documento) === 'cancelada' ? 'Cancelada' : 'En proceso' }}</UBadge></td>
            <td class="py-3"><div v-if="props.esAsesor" class="flex flex-wrap justify-end gap-2">
            <UButton
  size="xs"
  color="error"
  variant="outline"
  icon="i-lucide-x"
  :disabled="props.bloqueado || !puedeCancelar(documento)"
  :data-accion="`cancelar-documento-${documento.id}`"
  @click="emit('cancelar', documento)"
>
  Cancelar
</UButton>
<!--UButton
  size="xs"
  color="warning"
  variant="outline"
  icon="i-lucide-message-square-text"
  :disabled="
    props.bloqueado ||
    (!puedeAñadirObservaciones(documento) &&
      !tieneObservaciones(documento))
  "
  :data-accion="`observaciones-${documento.id}`"
  @click="emit('observaciones', documento)"
>
  {{
    tieneObservaciones(documento)
      ? 'Ver observaciones'
      : 'Añadir observaciones'
  }}
</UButton-->
<UButton
  size="xs"
  color="warning"
  variant="outline"
  icon="i-lucide-circle-x"
  :disabled="props.bloqueado || !puedeValidar(documento)"
  :data-accion="`no-validar-documento-${documento.id}`"
  @click="emit('noValidar', documento)"
>
  No validar
</UButton>
<UButton
  size="xs"
  color="success"
  variant="outline"
  icon="i-lucide-check"
  :disabled="props.bloqueado || !puedeValidar(documento)"
  :data-accion="`validar-documento-${documento.id}`"
  @click="emit('validar', documento)"
>
  Validar
</UButton>
</div>
          </td>
          </tr>
        </tbody>
      </table>
    </div>
  </div>
</template>
