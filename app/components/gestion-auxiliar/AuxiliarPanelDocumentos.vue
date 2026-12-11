<script setup lang="ts">
import type { DocumentoEnvioAuxiliar, EstadoDocumentoAuxiliar } from '~/types/gestion-auxiliar'
import { colorEstadoDocumento, etiquetaEstadoDocumento, mensajeErrorOperacion } from '~/utils/gestion-auxiliar'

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
  revisar: [documento: DocumentoEnvioAuxiliar, resultado: 'validado' | 'no_validado']
}>()

const busqueda = ref('')
const filtro = ref<'todos' | EstadoDocumentoAuxiliar>('todos')
const descargando = ref<string | null>(null)
const errorDescarga = ref('')

const opcionesEstado = [
  { label: 'Todos los estados', value: 'todos' },
  { label: 'Pendiente', value: 'pendiente' },
  { label: 'Validado', value: 'validado' },
  { label: 'No validado', value: 'no_validado' },
  { label: 'Finalizado', value: 'cerrado' },
]

const documentosVisibles = computed(() => {
  const texto = busqueda.value.trim().toLocaleLowerCase('es')
  return props.documentos.filter((documento) => {
    if (filtro.value !== 'todos' && documento.estado !== filtro.value) return false
    if (!texto) return true
    return [documento.nombreArchivo, documento.titulo, documento.clienteNombre, documento.tipoDocumento]
      .some(valor => valor.toLocaleLowerCase('es').includes(texto))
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
  try {
    await props.descargar(documento)
  }
  catch (e) {
    errorDescarga.value = mensajeErrorOperacion(e)
  }
  finally {
    descargando.value = null
  }
}
</script>

<template>
  <div>
    <div class="flex flex-wrap items-start justify-between gap-3 border-b border-neutral-200 pb-4">
      <div>
        <h3 class="font-semibold text-profundo-900">Documentos enviados</h3>
        <p class="mt-1 text-sm text-neutral-600">Documentos que el auxiliar envió como resultado de sus tareas.</p>
      </div>
    </div>

    <div class="mt-4 flex flex-wrap gap-3">
      <label class="min-w-0 flex-1 basis-64 text-sm font-medium text-profundo-700">
        Buscar
        <UInput
          v-model="busqueda"
          icon="i-lucide-search"
          placeholder="Buscar por archivo o cliente..."
          aria-label="Buscar documento por archivo o cliente"
          class="mt-1 w-full"
        />
      </label>
      <label class="min-w-52 text-sm font-medium text-profundo-700">
        Estado
        <USelect
          v-model="filtro"
          :items="opcionesEstado"
          value-key="value"
          label-key="label"
          aria-label="Filtrar documentos por estado"
          class="mt-1 w-full"
        />
      </label>
    </div>

    <div v-if="props.parciales.length" role="alert" class="mt-4 rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">
      <p>
        No se pudieron cargar los documentos de
        {{ props.parciales.map(cliente => cliente.clienteNombre).join(', ') }}.
      </p>
      <UButton
        size="xs"
        color="warning"
        variant="outline"
        class="mt-2"
        :loading="props.estado === 'pending'"
        :disabled="props.bloqueado || props.segundosEspera > 0"
        data-accion="reintentar-documentos"
        @click="props.reintentar"
      >
        Reintentar documentos
      </UButton>
    </div>

    <p v-if="props.estado === 'pending' || props.estado === 'idle'" role="status" class="mt-6 py-8 text-center text-sm text-neutral-600">
      Cargando documentos…
    </p>

    <p v-if="errorDescarga" role="alert" class="mt-4 rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-800">
      {{ errorDescarga }}
    </p>

    <div v-if="props.estado === 'error'" role="alert" class="mt-6 rounded-lg border border-red-200 bg-red-50 p-6 text-center text-sm text-red-800">
      <p>{{ mensajeError() }}</p>
      <p v-if="props.error === 429 && props.segundosEspera > 0" class="mt-2 text-neutral-700">
        Puedes reintentar en {{ props.segundosEspera }} segundos.
      </p>
      <UButton
        color="neutral"
        variant="outline"
        class="mt-3"
        :disabled="props.bloqueado || (props.error === 429 && props.segundosEspera > 0)"
        @click="props.reintentar"
      >
        Reintentar
      </UButton>
    </div>

    <p v-else-if="documentosVisibles.length === 0" class="mt-6 rounded-lg border border-dashed border-neutral-300 p-8 text-center text-sm text-neutral-600">
      {{ props.documentos.length === 0 ? 'El auxiliar todavía no tiene documentos enviados.' : 'No se encontraron documentos con ese filtro.' }}
    </p>

    <div v-else class="mt-4 overflow-x-auto">
      <table class="w-full min-w-[1040px] border-collapse text-left text-sm">
        <thead>
          <tr class="border-b border-neutral-200 text-xs uppercase tracking-wide text-neutral-500">
            <th scope="col" class="py-2 pr-4 font-semibold">Documento</th>
            <th scope="col" class="py-2 pr-4 font-semibold">Descripción</th>
            <th scope="col" class="py-2 pr-4 font-semibold">Observaciones</th>
            <th scope="col" class="py-2 pr-4 font-semibold">Cliente</th>
            <th scope="col" class="py-2 pr-4 font-semibold">Fase</th>
            <th scope="col" class="py-2 pr-4 font-semibold">Estado</th>
            <th scope="col" class="py-2 text-right font-semibold">Acciones</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="documento in documentosVisibles" :key="documento.id" data-documento class="border-b border-neutral-100 align-top">
            <td class="max-w-[220px] py-3 pr-4">
              <UButton
                v-if="documento.versionId"
                color="neutral"
                variant="ghost"
                size="xs"
                class="!px-0 text-left font-medium text-marca-700 hover:underline"
                :loading="descargando === documento.id"
                :disabled="props.bloqueado"
                data-accion="descargar-documento"
                @click="descargarArchivo(documento)"
              >
                {{ documento.nombreArchivo }}
              </UButton>
              <span v-else class="block break-words text-neutral-700">{{ documento.nombreArchivo }}</span>
              <span class="mt-1 block text-xs text-neutral-500">{{ documento.tipoDocumento }}</span>
            </td>
            <td class="max-w-[260px] whitespace-pre-line py-3 pr-4 text-neutral-700">{{ documento.descripcion }}</td>
            <td class="max-w-[220px] whitespace-pre-line py-3 pr-4 text-neutral-700">{{ documento.observaciones }}</td>
            <td class="py-3 pr-4 text-neutral-700">{{ documento.clienteNombre }}</td>
            <td class="py-3 pr-4 text-neutral-700">{{ documento.fase ?? 'Sin fase' }}</td>
            <td class="py-3 pr-4">
              <UBadge :color="colorEstadoDocumento(documento.estado)" variant="subtle">
                {{ etiquetaEstadoDocumento(documento.estado) }}
              </UBadge>
            </td>
            <td class="py-3">
              <div v-if="props.esAsesor && documento.estado === 'pendiente'" class="flex flex-wrap justify-end gap-2">
                <UButton
                  size="xs"
                  color="success"
                  variant="outline"
                  icon="i-lucide-check"
                  :disabled="props.bloqueado"
                  :data-accion="`validar-documento-${documento.id}`"
                  @click="emit('revisar', documento, 'validado')"
                >
                  Validar
                </UButton>
                <UButton
                  size="xs"
                  color="error"
                  variant="outline"
                  icon="i-lucide-x"
                  :disabled="props.bloqueado"
                  :data-accion="`no-validar-documento-${documento.id}`"
                  @click="emit('revisar', documento, 'no_validado')"
                >
                  No validar
                </UButton>
              </div>
              <span
                v-else-if="documento.estado === 'validado'"
                class="flex items-center justify-end gap-1 text-xs font-semibold text-green-700"
              >
                <UIcon name="i-lucide-check" class="size-4" />
                Validado
              </span>
              <span v-else class="block text-right text-xs text-neutral-500">Sin acciones</span>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  </div>
</template>
