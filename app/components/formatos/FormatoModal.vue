<script setup lang="ts">
import type { DatosFormato, DependenciaFormato, EstadoCatalogo, FormatoInstitucional, TipoFormato } from '~/types/formato-institucional'
import { mensajeErrorFormatos } from '~/utils/formatos-error'
import { urlInstitucionalSegura } from '~/utils/formatos-presentacion'

const props = defineProps<{
  open: boolean
  formato?: FormatoInstitucional | null
  dependencias: DependenciaFormato[]
  estadoDependencias: EstadoCatalogo
  errorDependencias: string
  guardar: (datos: DatosFormato, id?: number) => Promise<void>
  recargarDependencias: () => Promise<void>
}>()
const emit = defineEmits<{ 'update:open': [boolean] }>()
const abierto = computed({ get: () => props.open, set: valor => emit('update:open', valor) })
const nombre = ref('')
const dependenciaId = ref<number | null>(null)
const descripcion = ref('')
const modo = ref<'archivo' | 'enlace'>('archivo')
const url = ref('')
const archivo = ref<File | null>(null)
const errores = reactive<Record<string, string>>({})
const aviso = ref('')
const enviando = ref(false)
const maxBytes = 10 * 1024 * 1024

watch(() => [props.open, props.formato] as const, () => {
  if (!props.open) return
  nombre.value = props.formato?.nombre ?? ''
  dependenciaId.value = props.formato?.dependenciaId ?? null
  descripcion.value = props.formato?.descripcion ?? ''
  modo.value = props.formato?.tipo === 'enlace' ? 'enlace' : 'archivo'
  url.value = props.formato?.url ?? ''
  archivo.value = null
  aviso.value = ''
  enviando.value = false
  Object.assign(errores, { nombre: '', dependencia: '', archivo: '', url: '' })
}, { immediate: true })

function seleccionarArchivo(event: Event) {
  const input = event.target as HTMLInputElement
  archivo.value = input.files?.[0] ?? null
  errores.archivo = ''
}

function soltarArchivo(event: DragEvent) {
  archivo.value = event.dataTransfer?.files?.[0] ?? null
  errores.archivo = ''
}

function validar() {
  Object.assign(errores, { nombre: '', dependencia: '', archivo: '', url: '' })
  if (!nombre.value.trim()) errores.nombre = 'Escribe el nombre del formato.'
  if (!dependenciaId.value) errores.dependencia = 'Selecciona una dependencia institucional.'
  else if (!props.dependencias.some(d => d.id === dependenciaId.value) && dependenciaId.value !== props.formato?.dependenciaId) errores.dependencia = 'La dependencia seleccionada no está disponible.'
  if (modo.value === 'enlace') {
    if (!url.value.trim()) errores.url = 'Escribe la URL del formato.'
    else {
      if (!urlInstitucionalSegura(url.value)) errores.url = 'Escribe una URL HTTP o HTTPS válida.'
    }
  }
  else if (!props.formato && !archivo.value) errores.archivo = 'Selecciona un archivo PDF o Word.'
  if (archivo.value && archivo.value.size === 0) errores.archivo = 'Selecciona un archivo no vacío.'
  if (archivo.value && !/\.(pdf|doc|docx)$/i.test(archivo.value.name)) errores.archivo = 'Solo se admiten archivos .pdf, .doc y .docx.'
  if (archivo.value && archivo.value.size > maxBytes) errores.archivo = 'El archivo no debe superar 10 MiB.'
  return !Object.values(errores).some(Boolean)
}

async function enviar() {
  if (enviando.value || !validar()) return
  const idDependencia = dependenciaId.value
  if (!idDependencia) return
  const tipo: TipoFormato = modo.value === 'enlace' ? 'enlace' : archivo.value?.name.toLowerCase().endsWith('.pdf') ? 'pdf' : props.formato?.tipo ?? 'word'
  const datos: DatosFormato = {
    nombre: nombre.value.trim(),
    descripcion: descripcion.value.trim(),
    dependencia_id: idDependencia,
    tipo_formato: tipo,
    ...(modo.value === 'enlace' ? { enlace_url: urlInstitucionalSegura(url.value)! } : { archivo: archivo.value ?? undefined }),
  }
  enviando.value = true
  aviso.value = ''
  try {
    await props.guardar(datos, props.formato?.id)
    abierto.value = false
  }
  catch (e) {
    aviso.value = mensajeErrorFormatos(e, 'No se pudo guardar el formato. Inténtalo de nuevo.')
  }
  finally { enviando.value = false }
}
</script>

<template>
  <UModal v-model:open="abierto" :title="formato ? 'Editar formato' : 'Añadir formato'" description="Registra un formato o plantilla externa para la Biblioteca." :dismissible="!enviando" :close="!enviando" :ui="{ content: 'sm:max-w-[600px]' }">
    <template #body>
      <form id="formato-maqueta" class="space-y-4" novalidate @submit.prevent="enviar">
        <label class="block text-sm font-medium text-profundo-700">Nombre del formato <span class="text-red-600">*</span>
          <input v-model="nombre" type="text" maxlength="150" placeholder="Ej. Formato de solicitud de Modalidad 40" :aria-invalid="!!errores.nombre" class="mt-1 block w-full rounded-lg border border-neutral-300 px-3 py-2 text-profundo-900">
          <span v-if="errores.nombre" class="text-xs text-red-700">{{ errores.nombre }}</span>
        </label>
        <label class="block text-sm font-medium text-profundo-700">Dependencia institucional <span class="text-red-600">*</span>
          <select :value="dependenciaId ?? ''" :disabled="estadoDependencias !== 'ready' || dependencias.length === 0 || enviando" :aria-invalid="!!errores.dependencia" class="mt-1 block w-full rounded-lg border border-neutral-300 bg-white px-3 py-2 text-profundo-900 disabled:opacity-60" @change="dependenciaId = ($event.target as HTMLSelectElement).value ? Number(($event.target as HTMLSelectElement).value) : null">
            <option value="">{{ estadoDependencias === 'loading' ? 'Cargando dependencias…' : estadoDependencias === 'error' ? 'No se pudieron cargar' : dependencias.length === 0 ? 'Sin dependencias disponibles' : 'Selecciona una dependencia' }}</option>
            <option v-if="formato && !dependencias.some(d => d.id === formato?.dependenciaId)" :value="formato.dependenciaId">{{ formato.dependencia }}</option>
            <option v-for="dependencia in dependencias" :key="dependencia.id" :value="dependencia.id">{{ dependencia.nombre }}</option>
          </select>
          <small v-if="estadoDependencias === 'error'" class="mt-1 block font-normal text-red-700">{{ errorDependencias }} <button type="button" class="underline" @click.prevent="recargarDependencias">Reintentar</button></small>
          <small v-else-if="estadoDependencias === 'ready' && dependencias.length === 0" class="mt-1 block font-normal text-neutral-500">No hay dependencias activas; no se puede registrar un formato.</small>
          <span v-if="errores.dependencia" class="text-xs text-red-700">{{ errores.dependencia }}</span>
        </label>
        <label class="block text-sm font-medium text-profundo-700">Descripción breve
          <textarea v-model="descripcion" maxlength="200" rows="3" placeholder="¿Para qué sirve este formato y qué institución lo emite?" class="mt-1 block w-full resize-none rounded-lg border border-neutral-300 px-3 py-2 text-profundo-900" />
          <span class="block text-right text-xs text-neutral-500">{{ descripcion.length }}/200</span>
        </label>
        <fieldset>
          <legend class="mb-2 text-sm font-medium text-profundo-700">Tipo de formato</legend>
          <div class="grid grid-cols-2 gap-4">
            <label class="flex cursor-pointer items-center gap-2 rounded-lg border border-neutral-300 px-4 py-3 text-sm has-[:checked]:border-profundo-500 has-[:checked]:bg-profundo-50"><input v-model="modo" type="radio" value="archivo" :disabled="!!formato" class="accent-profundo-500"> <UIcon name="i-lucide-upload" /> Archivo</label>
            <label class="flex cursor-pointer items-center gap-2 rounded-lg border border-neutral-300 px-4 py-3 text-sm has-[:checked]:border-profundo-500 has-[:checked]:bg-profundo-50"><input v-model="modo" type="radio" value="enlace" :disabled="!!formato" class="accent-profundo-500"> <UIcon name="i-lucide-link" /> Enlace</label>
          </div>
        </fieldset>
        <label v-if="modo === 'enlace'" class="block text-sm font-medium text-profundo-700">URL <span class="text-red-600">*</span>
          <input v-model="url" type="url" placeholder="https://institucion.gob.mx/formato" :aria-invalid="!!errores.url" class="mt-1 block w-full rounded-lg border border-neutral-300 px-3 py-2 text-profundo-900">
          <span v-if="errores.url" class="text-xs text-red-700">{{ errores.url }}</span>
        </label>
        <div v-else class="text-sm font-medium text-profundo-700">
          <span>Archivo <span v-if="!formato" class="text-red-600">*</span></span>
          <div v-if="formato" class="mt-1 flex items-center gap-3 rounded-lg border border-neutral-300 bg-marca-50 p-3 text-sm font-normal"><FormatosTipoIcono :tipo="formato.tipo" /><span class="min-w-0 truncate">{{ formato.archivoNombre ?? formato.nombre }}</span></div>
          <label v-else class="mt-1 flex cursor-pointer flex-col items-center rounded-xl border border-dashed border-profundo-300 bg-marca-50 px-4 py-6 text-center text-sm font-normal text-profundo-500" @dragover.prevent @drop.prevent="soltarArchivo">
            <UIcon name="i-lucide-upload" class="mb-2 size-7" />
            <span>{{ archivo ? archivo.name : 'Arrastra y suelta tu archivo aquí o selecciónalo desde tu equipo' }}</span>
            <small class="mt-1 text-neutral-500">PDF, DOC o DOCX · máximo 10 MiB</small>
            <input type="file" accept=".pdf,.doc,.docx" class="sr-only" @change="seleccionarArchivo">
          </label>
          <p v-if="formato" class="mt-1 text-xs font-normal text-neutral-500">El backend no admite el reemplazo físico de archivos mediante este formulario.</p>
          <span v-if="errores.archivo" class="text-xs text-red-700">{{ errores.archivo }}</span>
        </div>
        <p v-if="aviso" role="alert" class="rounded-lg bg-marca-50 p-3 text-sm text-profundo-700">{{ aviso }}</p>
      </form>
    </template>
    <template #footer>
      <div class="flex w-full justify-between gap-3"><UButton color="neutral" variant="outline" :disabled="enviando" @click="abierto = false">Cancelar</UButton><UButton type="submit" form="formato-maqueta" :loading="enviando" :disabled="enviando" class="bg-profundo-500 text-white">Guardar formato</UButton></div>
    </template>
  </UModal>
</template>
