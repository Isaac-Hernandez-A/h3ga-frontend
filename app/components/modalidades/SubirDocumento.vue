<script setup lang="ts">
import type { ModalidadId } from "~/types/modalidades";
import type { TipoDocumento } from "~/types/expediente";
import { nombresModalidad } from "./datos";
import { useModalidadesApi } from "~/composables/useModalidadesApi";
import { useDocumentos } from "~/composables/useDocumentos";

const props = defineProps<{
  clienteId: string;
  clienteNombre: string;
  modalidad: ModalidadId;
  modalidades: ModalidadId[];
}>();

const emit = defineEmits<{
  cerrar: [];
  subido: [];
}>();

const busquedaTipo = ref("");

function normalizarTexto(valor: string) {
  return valor
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

const tiposOptions = computed(() => {
  const termino = normalizarTexto(busquedaTipo.value);

  const opciones = tiposDocumento.value.map((tipo) => ({
    label: tipo.nombre,
    value: tipo.id,
  }));

  if (!termino) return opciones;

  return opciones.filter((opcion) =>
    normalizarTexto(opcion.label).includes(termino),
  );
});

const apiModalidades = useModalidadesApi();
const apiDocumentos = useDocumentos();
const toast = useToast();

const tipo = ref<number | undefined>(undefined);
const modalidadSeleccionada = ref<ModalidadId>(props.modalidad);
const archivo = ref<File | null>(null);
const error = ref("");
const input = ref<HTMLInputElement | null>(null);

const tiposDocumento = ref<TipoDocumento[]>([]);
const cargandoTipos = ref(false);
const subiendo = ref(false);
const arrastrando = ref(false);

const extensionesPermitidas = [
  "pdf",
  "doc",
  "docx",
  "jpg",
  "jpeg",
  "png",
];

const tamanoMaximo = 10 * 1024 * 1024;

const puedeSubir = computed(() =>
  Boolean(
    tipo.value &&
    archivo.value &&
    props.modalidades.includes(modalidadSeleccionada.value) &&
    !subiendo.value &&
    !cargandoTipos.value
  )
);

// ======================================================
// CATÁLOGO DE TIPOS DOCUMENTALES
// ======================================================

async function cargarTipos() {
  cargandoTipos.value = true;
  error.value = "";

  try {
    tiposDocumento.value = await apiDocumentos.tipos();
  } catch (e) {
    error.value =
      e instanceof Error
        ? e.message
        : "No se pudieron cargar los tipos de documento.";
  } finally {
    cargandoTipos.value = false;
  }
}

onMounted(cargarTipos);

// ======================================================
// SELECCIÓN Y VALIDACIÓN DEL ARCHIVO
// ======================================================

function seleccionarArchivo(nuevoArchivo: File | null) {
  error.value = "";
  archivo.value = null;

  if (!nuevoArchivo) return;

  const extension = nuevoArchivo.name
    .split(".")
    .pop()
    ?.toLowerCase();

  if (!extension || !extensionesPermitidas.includes(extension)) {
    error.value = "El formato del archivo no está permitido.";
    if (input.value) input.value.value = "";
    return;
  }

  if (nuevoArchivo.size === 0) {
    error.value = "El archivo está vacío.";
    if (input.value) input.value.value = "";
    return;
  }

  if (nuevoArchivo.size > tamanoMaximo) {
    error.value = "El archivo no debe superar los 10 MiB.";
    if (input.value) input.value.value = "";
    return;
  }

  archivo.value = nuevoArchivo;
}

function alCambiarArchivo(event: Event) {
  const elemento = event.target as HTMLInputElement;

  seleccionarArchivo(elemento.files?.[0] ?? null);
}

function soltarArchivo(event: DragEvent) {
  arrastrando.value = false;

  if (subiendo.value) return;

  const archivos = event.dataTransfer?.files;

  if (!archivos?.length) return;

  if (archivos.length > 1) {
    retirar();
    error.value = "Selecciona un solo archivo por carga.";
    return;
  }

  seleccionarArchivo(archivos[0] ?? null);
}

function retirar() {
  if (subiendo.value) return;

  archivo.value = null;
  error.value = "";

  if (input.value) {
    input.value.value = "";
  }
}

function cerrar() {
  if (subiendo.value) return;

  emit("cerrar");
}

// ======================================================
// SUBIR DOCUMENTO
// ======================================================

async function aceptar() {
  if (subiendo.value) return;

  error.value = "";

  if (!tipo.value) {
    error.value = "Selecciona un tipo de documento.";
    return;
  }

  if (!props.modalidades.includes(modalidadSeleccionada.value)) {
    error.value = "Selecciona una modalidad asignada al cliente.";
    return;
  }

  if (!archivo.value) {
    error.value = "Selecciona un archivo.";
    return;
  }

  const datos = new FormData();

  datos.append("tipo_documento_id", String(tipo.value));
  datos.append("archivo", archivo.value);

  subiendo.value = true;

  try {
    await apiModalidades.subirDocumento(
      props.clienteId,
      modalidadSeleccionada.value,
      datos
    );

    toast.add({
      title: "Documento registrado",
      description: "El archivo se subió correctamente.",
      color: "success",
    });

    emit("subido");
  } catch (e) {
    error.value =
      e instanceof Error
        ? e.message
        : "No se pudo subir el documento.";
  } finally {
    subiendo.value = false;
  }
}
</script>

<template>
  <div
    class="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
    @click.self="cerrar"
  >
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="titulo-subir"
      class="w-full max-w-[730px] max-h-[90vh] overflow-y-auto rounded-xl bg-white text-profundo-500 shadow-xl"
    >
      <!-- Encabezado -->
      <div class="flex items-start justify-between p-6 pb-2">
        <div>
          <h2
            id="titulo-subir"
            class="flex items-center gap-2 font-display text-2xl font-semibold"
          >
            <UIcon name="i-lucide-upload" />
            Subir documento
          </h2>

          <p class="mt-1 text-sm text-neutral-600">
            Registra un documento relacionado con la modalidad del cliente.
          </p>
        </div>

        <UButton
          icon="i-lucide-x"
          variant="ghost"
          color="neutral"
          aria-label="Cerrar"
          :disabled="subiendo"
          @click="cerrar"
        />
      </div>

      <form
        class="space-y-3 px-6 pb-6"
        @submit.prevent="aceptar"
      >
        <!-- Cliente -->
        <label class="block text-sm">
          Cliente

          <input
            :value="clienteNombre"
            readonly
            class="mt-1 block w-full rounded-md border border-neutral-300 bg-neutral-100 px-3 py-2 outline-none"
          >
        </label>

        <!-- Tipo de documento -->
<UFormField label="Tipo de documento" required>
  <USelectMenu
    v-model="tipo"
    v-model:search-term="busquedaTipo"
    :items="tiposOptions"
    :disabled="cargandoTipos || subiendo"
    :ignore-filter="true"
    value-key="value"
    label-key="label"
    :placeholder="
      cargandoTipos
        ? 'Cargando tipos...'
        : 'Selecciona un tipo de documento'
    "
    :search-input="{
      placeholder: 'Buscar tipo de documento...',
      icon: 'i-lucide-search',
    }"
    class="w-full"
  >
    <template #empty>
      No se encontraron tipos de documento
    </template>
  </USelectMenu>
</UFormField>

        <!-- Modalidad -->
        <label class="block text-sm">
          Modalidad asignada
          <span aria-hidden="true">*</span>

          <select
            v-model="modalidadSeleccionada"
            :disabled="subiendo || modalidades.length === 1"
            class="mt-1 block w-full rounded-md border border-neutral-300 bg-white px-3 py-2 disabled:bg-neutral-100"
          >
            <option
              v-for="opcion in modalidades"
              :key="opcion"
              :value="opcion"
            >
              {{ nombresModalidad[opcion] }}
            </option>
          </select>
        </label>

        <!-- Zona de carga -->
        <div
          class="rounded-lg border-2 border-dashed p-6 text-center transition-colors"
          :class="
            arrastrando
              ? 'border-profundo-500 bg-marca-100'
              : 'border-neutral-400 bg-neutral-100'
          "
          @dragover.prevent="arrastrando = !subiendo"
          @dragleave.prevent="arrastrando = false"
          @drop.prevent="soltarArchivo"
        >
          <UIcon
            name="i-lucide-upload"
            class="mx-auto size-7"
          />

          <p class="mt-2 text-sm">
            Arrastra o selecciona el archivo del cliente aquí
          </p>

          <UButton
            type="button"
            icon="i-lucide-folder-open"
            variant="link"
            color="neutral"
            :disabled="subiendo"
            @click="input?.click()"
          >
            Seleccionar archivo
          </UButton>

          <p class="text-xs text-neutral-500">
            PDF, DOC, DOCX, JPG, PNG · máximo 10 MiB
          </p>

          <input
            ref="input"
            type="file"
            accept=".pdf,.doc,.docx,.jpg,.jpeg,.png"
            class="sr-only"
            aria-label="Archivo"
            :disabled="subiendo"
            @change="alCambiarArchivo"
          >
        </div>

        <!-- Archivo seleccionado -->
        <div
          v-if="archivo"
          class="flex items-center justify-between gap-3 rounded-lg bg-marca-100 p-3 text-sm"
        >
          <UIcon
            name="i-lucide-file-text"
            class="size-6 shrink-0"
          />

          <div class="min-w-0 flex-1">
            <p class="truncate font-semibold">
              {{ archivo.name }}
            </p>

            <p class="text-xs text-neutral-600">
              {{ (archivo.size / 1024 / 1024).toFixed(2) }}
              MiB · listo para registrar
            </p>
          </div>

          <UButton
            type="button"
            icon="i-lucide-x"
            variant="link"
            color="neutral"
            :disabled="subiendo"
            @click="retirar"
          >
            Retirar
          </UButton>
        </div>

        <!-- Errores -->
        <p
          v-if="error"
          role="alert"
          class="text-sm text-red-700"
        >
          {{ error }}
        </p>

        <!-- Botones -->
        <div class="flex justify-end gap-2 border-t pt-4">
          <UButton
            type="button"
            variant="outline"
            color="neutral"
            :disabled="subiendo"
            @click="cerrar"
          >
            Cancelar
          </UButton>

          <UButton
            type="submit"
            color="warning"
            :loading="subiendo"
            :disabled="!puedeSubir"
          >
            {{ subiendo ? "Subiendo..." : "Aceptar" }}
          </UButton>
        </div>
      </form>
    </div>
  </div>
</template>