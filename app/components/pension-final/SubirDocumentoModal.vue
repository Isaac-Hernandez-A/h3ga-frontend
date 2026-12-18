<script setup lang="ts">
import { useDocumentos } from '~/composables/useDocumentos'
import type { TipoDocumento, DocumentoCliente } from '~/types/expediente'

const props = defineProps<{
  clienteId: string
  etapaTramiteId: string
  documento?: {
    id: string
    nombre: string
    tipo: string
  } | null
  guardando?: boolean
}>()

const abierto = defineModel<boolean>('open', { required: true })

const emit = defineEmits<{
  guardar: [payload: {
    tipo_documento_id: number
    archivo: File | null
  }]
}>()

const apiDocumentos = useDocumentos()
const tipos = ref<TipoDocumento[]>([])
const documentosExistentes = ref<DocumentoCliente[]>([])

const cargandoTipos = ref(false)
const cargandoDocumentos = ref(false)
const errorConsulta = ref('')
const tipoId = ref<number | null>(null)
const archivo = ref<File | null>(null)
const error = ref('')

const editando = computed(() => !!props.documento)

// Tipos documentales únicos del sistema
const tiposUnicos = [
  'Acta de nacimiento certificada',
  'CURP actualizada',
  'Identificación oficial vigente (INE)',
  'Comprobante de domicilio reciente',
  'RFC / constancia de situación fiscal',
  'Constancia de semanas cotizadas IMSS',
]

const extensionesPermitidas = [
  '.docx', '.png', '.pdf', '.jpg', '.jpeg',
]

const mimePermitidos = [
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'image/png',
  'application/pdf',
  'image/jpeg',
]

const tipoOptions = computed(() =>
  tipos.value.map(t => ({
    label: t.nombre,
    value: t.id,
  })),
)

// Validación de documentos duplicados
const documentoDuplicado = computed(() => {
  const tipo = tipos.value.find(t => t.id === tipoId.value)

  if (!tipo || !tiposUnicos.includes(tipo.nombre)) {
    return false
  }

  return documentosExistentes.value.some(d =>
    d.tipo_documento_id === tipo.id &&
    d.id !== props.documento?.id,
  )
})

const advertenciaDuplicado = computed(() => {
  if (!documentoDuplicado.value) return ''

  const tipo = tipos.value.find(t => t.id === tipoId.value)

  return `Ya existe un documento vigente de tipo "${tipo?.nombre}" en el expediente del cliente.`
})

async function cargarTipos() {
  if (tipos.value.length) return

  cargandoTipos.value = true

  try {
    tipos.value = await apiDocumentos.tipos()
  } catch {
    error.value = 'No se pudieron cargar los tipos de documento.'
  } finally {
    cargandoTipos.value = false
  }
}

// Consultar documentos reales del expediente
async function cargarDocumentos() {
  cargandoDocumentos.value = true
  documentosExistentes.value = []
  errorConsulta.value = ''

  try {
    documentosExistentes.value = await apiDocumentos.listar(
      props.clienteId,
    )
  } catch {
    errorConsulta.value = 'No se pudieron consultar los documentos del expediente.'
  } finally {
    cargandoDocumentos.value = false
  }
}

watch(abierto, async (v) => {
  if (!v) return

  error.value = ''
  archivo.value = null
  tipoId.value = null

  await Promise.all([
    cargarTipos(),
    cargarDocumentos(),
  ])

  if (props.documento) {
    const tipoActual = tipos.value.find(
      t => t.nombre.trim().toLowerCase()
        === props.documento?.tipo.trim().toLowerCase(),
    )

    tipoId.value = tipoActual?.id ?? null
  } else {
    tipoId.value = tipos.value[0]?.id ?? null
  }
})

function validarArchivo(file: File | null): string | null {
  if (!file) {
    return editando.value ? null : 'Selecciona un archivo.'
  }

  const nombre = file.name.toLowerCase()

  const extOk = extensionesPermitidas.some(
    ext => nombre.endsWith(ext),
  )

  const mimeOk = !file.type || mimePermitidos.includes(file.type)

  if (!extOk || !mimeOk) {
    return 'Formato no permitido. Usa DOCX, PNG, PDF, JPG o JPEG.'
  }

  if (file.size > 10 * 1024 * 1024) {
    return 'El archivo no debe superar los 10 MB.'
  }

  return null
}

function onArchivoSeleccionado(file: File | null | undefined) {
  archivo.value = file ?? null
  error.value = validarArchivo(archivo.value) ?? ''
}

function guardar() {
  if (
    props.guardando ||
    cargandoTipos.value ||
    cargandoDocumentos.value ||
    errorConsulta.value ||
    documentoDuplicado.value
  ) return

  const err = validarArchivo(archivo.value)

  if (err) {
    error.value = err
    return
  }

  if (!tipoId.value) {
    error.value = 'Selecciona un tipo de documento.'
    return
  }

  emit('guardar', {
    tipo_documento_id: tipoId.value,
    archivo: archivo.value,
  })
}
</script>

<template>
  <UModal
    v-model:open="abierto"
    :title="editando ? 'Editar documento' : 'Subir documentos'"
    :description="editando
      ? 'Modifica el tipo de documento o reemplaza el archivo actual.'
      : 'Selecciona o arrastra los documentos requeridos para el expediente del cliente.'"
    :ui="{ content: 'sm:max-w-[730px]' }"
  >
    <template #body>
      <UForm
        :state="{ tipoId, archivo }"
        class="space-y-4"
        @submit="guardar"
      >
        <UFormField label="Tipo" required>
          <USelectMenu
            v-model="tipoId"
            :items="tipoOptions"
            value-key="value"
            label-key="label"
            :loading="cargandoTipos || cargandoDocumentos"
            :disabled="cargandoDocumentos || guardando"
            placeholder="Selecciona un tipo de documento"
            class="w-full"
          />

          <!-- Advertencia de documento duplicado -->
          <p
            v-if="advertenciaDuplicado"
            role="alert"
            class="mt-2 flex items-start gap-2 text-sm text-red-700"
          >
            <UIcon
              name="i-lucide-triangle-alert"
              class="mt-0.5 size-4 shrink-0"
            />
            {{ advertenciaDuplicado }}
          </p>
        </UFormField>

        <p v-if="documento" class="text-sm text-neutral-600">
          Archivo actual: {{ documento.nombre }}
        </p>

        <UFormField
          :label="editando ? 'Reemplazar archivo' : 'Archivo'"
          :required="!editando"
          :hint="editando ? 'Opcional' : undefined"
        >
          <UFileUpload
            :model-value="archivo ?? undefined"
            accept=".docx,.png,.pdf,.jpg,.jpeg,application/vnd.openxmlformats-officedocument.wordprocessingml.document,image/png,application/pdf,image/jpeg"
            icon="i-lucide-upload"
            label="Arrastra o selecciona los archivos del cliente aquí"
            description="DOCX, PNG, PDF, JPG, JPEG"
            class="w-full"
            @update:model-value="onArchivoSeleccionado"
          />
        </UFormField>

        <p
          v-if="error || errorConsulta"
          role="alert"
          class="text-sm text-red-700"
        >
          {{ errorConsulta || error }}
        </p>

        <div class="flex justify-end gap-2 border-t border-neutral-200 pt-4">
          <UButton
            type="button"
            color="neutral"
            variant="outline"
            :disabled="guardando"
            @click="abierto = false"
          >
            Cancelar
          </UButton>

          <UButton
            type="submit"
            class="bg-acento-500 text-profundo-900 hover:bg-acento-400"
            :disabled="
              cargandoTipos ||
              cargandoDocumentos ||
              documentoDuplicado ||
              !!errorConsulta
            "
            :loading="guardando"
          >
            Guardar cambios
          </UButton>
        </div>
      </UForm>
    </template>
  </UModal>
</template>