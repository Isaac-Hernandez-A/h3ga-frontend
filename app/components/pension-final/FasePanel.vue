<script setup lang="ts">
import type { TableColumn } from "@nuxt/ui";
import type {
  DocumentoFinal,
  EstadoFase,
  FaseFinal,
  FaseId,
} from "~/types/pension-final";

import { etapasFinal } from "~/utils/pension-final-etapas";
import { usePensionFinalApi } from "~/composables/usePensionFinalApi";
import { ApiError } from "~/utils/api-error";
import { adaptarDocumento, ESTATUS_NO_APLICA_ID, estatusSeleccionablesPf, fechaIsoAVisible } from "~/utils/pension-final-api";
import type { ProcesoFinalEstatusApi } from "~/types/pension-final-api";

const props = defineProps<{
  fase: FaseFinal;
  clienteId: string;
}>();

const emit = defineEmits<{
  actualizado: [];
}>();

const api = usePensionFinalApi();
const toast = useToast();

// Estado del formulario
const estado = ref<EstadoFase>(props.fase.estado);
const accion = ref(props.fase.accion);
const compromiso = ref(props.fase.compromiso);
const estatusId = ref<number>(props.fase.estatusId);
const avanceBorrador = ref<number | string>(props.fase.avancePorcentaje ?? "");
const opcionesEstatus = ref<
  Array<{ id: number; nombre: string; label: string }>
>([]);
const guardando = ref(false);
const cargandoEstatus = ref(false);

// Filtros de documentos
const busqueda = ref("");
const formato = ref("Todos los formatos");
const orden = ref("Última actualización");

// Modales
// Modales
const subirAbierto = ref(false);
const eliminarAbierto = ref(false);
const seleccionado = ref<DocumentoFinal | null>(null);
const documentoEditar = ref<DocumentoFinal | null>(null);

function abrirSubir() {
  documentoEditar.value = null;
  subirAbierto.value = true;
}

function abrirEditar(d: DocumentoFinal) {
  documentoEditar.value = d;
  subirAbierto.value = true;
}

const aviso = ref("");
const guardandoDoc = ref(false);

const tipoOptions = computed(() => [
  "Todos los formatos",
  ...Array.from(
    new Set(props.fase.documentos.map((d) => d.tipo).filter(Boolean)),
  ),
]);

// Columnas de la tabla
const columnas: TableColumn<DocumentoFinal>[] = [
  { accessorKey: "nombre", header: "Documento" },
  { accessorKey: "creado", header: "Creado el" },
  { accessorKey: "tipo", header: "Tipo" },
  { id: "acciones", header: "Acciones" },
];

// Stepper de seguimiento
const idsEstatusStepper = [2, 3, 4, 5, 6];
const idsEstatusAlternativos = [7, 8, 9];

const motivoBloqueo = ref(props.fase.motivoRechazo ?? "");

const estadosAlternativos = computed(() =>
  idsEstatusAlternativos
    .map((id) => opcionesEstatus.value.find((o) => o.id === id))
    .filter((o) => o !== undefined),
);

const esEstadoAlternativo = computed(() =>
  idsEstatusAlternativos.includes(estatusId.value),
);

const esBloqueado = computed(() => estatusId.value === 7);

const paso = computed<number>({
  get() {
    return idsEstatusStepper.indexOf(estatusId.value);
  },

  set(nuevoPaso) {
    const nuevoEstatusId = idsEstatusStepper[nuevoPaso];

    if (nuevoEstatusId === undefined) return;

    seleccionarEstatus(nuevoEstatusId);
  },
});

const pasosSeguimiento = computed(() =>
  etapasFinal.map((titulo, index) => ({
    title: titulo,
    disabled: !opcionesEstatus.value.some(
      (opcion) => opcion.id === idsEstatusStepper[index],
    ),
  })),
);

function seleccionarEstatus(id: number) {
  if (guardando.value || cargandoEstatus.value) return;

  const opcion = opcionesEstatus.value.find((opcion) => opcion.id === id);

  if (!opcion || id === estatusId.value) return;

  const eraEditable = avanceEditable.value;

  estatusId.value = opcion.id;
  estado.value = etiquetaEstadoPorNombre(opcion.nombre);

  if (avanceEditable.value) {
    if (!eraEditable) {
      avanceBorrador.value = props.fase.avancePorcentaje ?? "";
    }
  } else if (id === props.fase.estatusId) {
    avanceBorrador.value = props.fase.avancePorcentaje ?? "";
  } else if (opcion.nombre.toLowerCase() === "por iniciar") {
    avanceBorrador.value = 10;
  } else if (opcion.nombre.toLowerCase() === "finalizado") {
    avanceBorrador.value = 100;
  } else {
    avanceBorrador.value = props.fase.avancePorcentaje ?? "";
  }
}

const apiBase = useApi();

async function cargarEstatus() {
  cargandoEstatus.value = true;
  try {
    const catalogo =
      await apiBase.get<ProcesoFinalEstatusApi[]>("/catalogos/estatus");
    opcionesEstatus.value = estatusSeleccionablesPf(catalogo).map((e) => ({
      id: e.id,
      nombre: e.nombre,
      label: e.nombre,
    }));
    // asegurar que el estatus actual esté presente
    if (
      props.fase.estatusId &&
      props.fase.estatusId !== ESTATUS_NO_APLICA_ID &&
      !opcionesEstatus.value.some((o) => o.id === props.fase.estatusId)
    ) {
      opcionesEstatus.value.unshift({
        id: props.fase.estatusId,
        nombre: props.fase.estatusNombre,
        label: props.fase.estatusNombre,
      });
    }
  } catch {
    // fallback: solo el estado actual
    opcionesEstatus.value = [
      {
        id: props.fase.estatusId,
        nombre: props.fase.estatusNombre,
        label: props.fase.estatusNombre || props.fase.estado,
      },
    ];
  } finally {
    cargandoEstatus.value = false;
  }
}

onMounted(() => {
  void cargarEstatus();
});

watch(
  () => props.fase,
  (f) => {
    estado.value = f.estado;
    accion.value = f.accion;
    compromiso.value = f.compromiso;
    estatusId.value = f.estatusId;
    motivoBloqueo.value = f.motivoRechazo ?? "";
    avanceBorrador.value = f.avancePorcentaje ?? "";
  },
  { deep: false },
);

const estadoSeleccionado = computed(
  () => opcionesEstatus.value.find((o) => o.id === estatusId.value) ?? null,
);

const avanceEditable = computed(() =>
  ["en proceso cliente", "en proceso asesor", "en proceso instituto"].includes(
    estadoSeleccionado.value?.nombre.toLowerCase() ?? "",
  ),
);

const avanceValido = computed(() => {
  if (!avanceEditable.value) return true;

  const avance = avanceBorrador.value;

  return (
    typeof avance === "number" &&
    Number.isInteger(avance) &&
    avance >= 20 &&
    avance <= 90
  );
});

const rangoAvance = computed(() => {
  if (avanceEditable.value) {
    return "Rango permitido: 20–90%";
  }

  switch (estadoSeleccionado.value?.nombre.toLowerCase()) {
    case "por iniciar":
      return "Avance fijo: 10%";

    case "finalizado":
      return "Avance fijo: 100%";

    default:
      return "Se conserva el avance anterior";
  }
});

// Filtrado y ordenamiento de documentos
const documentos = computed(() => {
  const q = busqueda.value.trim().toLocaleLowerCase();

  return props.fase.documentos
    .filter(
      (d) =>
        (!q || `${d.nombre} ${d.tipo}`.toLocaleLowerCase().includes(q)) &&
        (formato.value === "Todos los formatos" || d.tipo === formato.value),
    )
    .toSorted((a, b) => {
      const [da, ma, ya] = a.creado.split("/").map(Number);
      const [db, mb, yb] = b.creado.split("/").map(Number);

      const diff =
        new Date(ya!, ma! - 1, da!).getTime() -
        new Date(yb!, mb! - 1, db!).getTime();

      return orden.value === "Más antiguos" ? diff : -diff;
    });
});

// Cancelar cambios del formulario
function cancelar() {
  estado.value = props.fase.estado;
  accion.value = props.fase.accion;
  compromiso.value = props.fase.compromiso;
  estatusId.value = props.fase.estatusId;
  motivoBloqueo.value = props.fase.motivoRechazo ?? "";
  avanceBorrador.value = props.fase.avancePorcentaje ?? "";
  aviso.value = "";
}

function etiquetaEstadoPorNombre(nombre: string): EstadoFase {
  const n = nombre.toLowerCase();
  if (n.includes("finalizado") || n.includes("completado")) return "Finalizado";
  if (n.includes("proceso instituto")) return "Proceso instituto";
  if (n.includes("proceso asesor") || n.includes("en proceso asesor"))
    return "Proceso asesor";
  if (n.includes("en proceso cliente")) return "En proceso cliente";
  if (n.includes("en proceso")) return "Proceso asesor";
  if (n.includes("por iniciar")) return "Por iniciar";
  return props.fase.estado;
}

// Guardar seguimiento
async function guardar() {
  if (guardando.value || cargandoEstatus.value) return;

  if (!avanceValido.value) {
    toast.add({
      title: "Avance no válido",
      description: "Ingresa un porcentaje entero entre 20 y 90.",
      color: "warning",
    });

    return;
  }

  if (
    esBloqueado.value &&
    props.fase.estatusId !== 7 &&
    !motivoBloqueo.value.trim()
  ) {
    toast.add({
      title: "Ingresa el motivo de bloqueo",
      color: "warning",
    });
    return;
  }

  guardando.value = true;
  aviso.value = "";

  try {
    await api.actualizarEtapa(props.clienteId, props.fase.etapaTramiteId, {
      estatus_id: estatusId.value || undefined,
      accion_a_realizar: accion.value?.trim() || null,
      fecha_compromiso: compromiso.value || null,

      ...(avanceEditable.value
        ? {
            avance_porcentaje: Number(avanceBorrador.value),
          }
        : {}),

      ...(esBloqueado.value && motivoBloqueo.value.trim()
        ? {
            motivo_rechazo: motivoBloqueo.value.trim(),
          }
        : {}),
    });

    toast.add({
      title: "Cambios guardados",
      color: "success",
    });

    emit("actualizado");
  } catch (e) {
    toast.add({
      title: "No se pudo guardar",
      description: e instanceof ApiError ? e.message : "Intenta nuevamente.",
      color: "error",
    });
  } finally {
    guardando.value = false;
  }
}

// Subir o editar documento
async function subir(payload: {
  tipo_documento_id: number;
  archivo: File | null;
}) {
  if (guardandoDoc.value) return;

  const editando = documentoEditar.value;

  guardandoDoc.value = true;

  try {
    if (editando) {
      const respuesta = await api.actualizarDocumento(
        editando.id,
        {
          tipo_documento_id: payload.tipo_documento_id,
        },
        payload.archivo,
      );

      const actualizado = adaptarDocumento(respuesta);

      const indice = props.fase.documentos.findIndex(
        (d) => d.id === editando.id,
      );

      if (indice !== -1) {
        props.fase.documentos.splice(indice, 1, {
          ...editando,
          nombre: actualizado.nombre,
          tipo: actualizado.tipo,
        });
      }
    } else {
      if (!payload.archivo) {
        toast.add({
          title: "Selecciona un archivo",
          color: "warning",
        });
        return;
      }

      await api.crearDocumento(
        {
          tipo_documento_id: payload.tipo_documento_id,
          etapa_tramite_id: props.fase.etapaTramiteId,
          cliente_id: props.clienteId,
        },
        payload.archivo,
      );
    }

    subirAbierto.value = false;
    documentoEditar.value = null;

    toast.add({
      title: editando ? "Documento actualizado" : "Documento subido",
      color: "success",
    });

    emit("actualizado");
  } catch (e) {
    toast.add({
      title: editando
        ? "No se pudo editar el documento"
        : "No se pudo subir el documento",
      description: e instanceof ApiError ? e.message : "Intenta nuevamente.",
      color: "error",
    });
  } finally {
    guardandoDoc.value = false;
  }
}
// Visualizar documento
const visorAbierto = ref(false);
const visorDocumento = ref<DocumentoFinal | null>(null);
const visorUrl = ref("");
const visorCargando = ref(false);
const visorError = ref("");
const visorWord = ref<HTMLElement | null>(null);

const visorEsImagen = computed(() =>
  /\.(png|jpg|jpeg)$/i.test(visorDocumento.value?.nombre ?? ""),
);

const visorEsPdf = computed(() =>
  /\.pdf$/i.test(visorDocumento.value?.nombre ?? ""),
);

const visorEsWord = computed(() =>
  /\.docx$/i.test(visorDocumento.value?.nombre ?? ""),
);

let solicitudVisor = 0;

function limpiarVisor() {
  solicitudVisor++;

  if (visorUrl.value) {
    URL.revokeObjectURL(visorUrl.value);
  }

  if (visorWord.value) {
    visorWord.value.replaceChildren();
  }

  visorUrl.value = "";
  visorDocumento.value = null;
  visorError.value = "";
  visorCargando.value = false;
}

watch(visorAbierto, (abierto) => {
  if (!abierto) limpiarVisor();
});

onBeforeUnmount(limpiarVisor);

async function ver(d: DocumentoFinal) {
  limpiarVisor();

  const solicitud = solicitudVisor;

  visorDocumento.value = d;
  visorAbierto.value = true;
  visorCargando.value = true;

  try {
    const { blob } = await api.visualizarDocumento(d.id, d.nombre);

    if (solicitud !== solicitudVisor) return;

    visorUrl.value = URL.createObjectURL(blob);
  } catch (e) {
    if (solicitud !== solicitudVisor) return;

    visorError.value =
      e instanceof ApiError ? e.message : "No se pudo visualizar el documento.";
  } finally {
    if (solicitud === solicitudVisor) {
      visorCargando.value = false;
    }
  }
}

watch(
  visorWord,
  async (contenedor) => {
    if (!contenedor || !visorEsWord.value || !visorUrl.value) return;

    const solicitud = solicitudVisor;
    const url = visorUrl.value;

    try {
      const { renderAsync } = await import("docx-preview");

      const respuesta = await fetch(url);

      if (!respuesta.ok) {
        throw new Error("No se pudo leer el archivo Word.");
      }

      const blob = await respuesta.blob();

      if (solicitud !== solicitudVisor) return;

      contenedor.replaceChildren();

      await renderAsync(blob, contenedor, contenedor, {
        className: "docx",
        inWrapper: true,
        ignoreWidth: false,
        ignoreHeight: false,
        ignoreFonts: false,
        breakPages: true,
        renderHeaders: true,
        renderFooters: true,
        renderFootnotes: true,
        renderAltChunks: false,
      });
    } catch {
      if (solicitud === solicitudVisor) {
        visorError.value = "No se pudo mostrar el documento Word.";
      }
    }
  },
  { flush: "post" },
);
// Descargar documento
async function descargar(d: DocumentoFinal) {
  try {
    await api.descargarDocumento(d.id, d.nombre);
  } catch (e) {
    toast.add({
      title: "No se pudo descargar",
      description: e instanceof ApiError ? e.message : "Intenta nuevamente.",
      color: "error",
    });
  }
}

// Eliminar documento
async function eliminar() {
  if (!seleccionado.value || guardandoDoc.value) return;
  guardandoDoc.value = true;
  try {
    await api.eliminarDocumento(seleccionado.value.id);
    eliminarAbierto.value = false;
    seleccionado.value = null;
    toast.add({ title: "Documento eliminado", color: "success" });
    emit("actualizado");
  } catch (e) {
    toast.add({
      title: "No se pudo eliminar",
      description: e instanceof ApiError ? e.message : "Intenta nuevamente.",
      color: "error",
    });
  } finally {
    guardandoDoc.value = false;
  }
}

// Icono correspondiente a cada fase
function icono(id: FaseId) {
  if (id === "sar92") {
    return "i-lucide-shield-check";
  }

  if (id === "solicitud" || id === "negativa" || id === "juicio") {
    return "i-lucide-clipboard-list";
  }

  return "i-lucide-layers-2";
}
</script>

<template>
  <UCard class="text-profundo-500">
    <!-- Encabezado de la fase -->
    <div class="flex items-center gap-3 border-b border-neutral-200 pb-4">
      <span
        class="flex size-9 shrink-0 items-center justify-center rounded-full bg-neutral-200"
      >
        <UIcon :name="icono(fase.id)" class="size-5" />
      </span>

      <div>
        <h4 class="font-medium">
          {{ fase.nombre }}
        </h4>

        <p class="text-xs text-neutral-600">
          {{ fase.descripcion }}
        </p>
      </div>
    </div>

    <!-- Stepper de seguimiento -->
    <div class="mt-5 overflow-x-auto pb-2">
      <UStepper
        v-model="paso"
        :items="pasosSeguimiento"
        :disabled="cargandoEstatus || guardando"
        color="warning"
        size="lg"
        class="w-full min-w-[600px]"
        :ui="{
          trigger:
            'data-[state=active]:bg-acento-500 data-[state=completed]:bg-acento-500',
          separator: 'data-[state=completed]:bg-acento-500',
          title: 'text-xs font-semibold',
        }"
      />
    </div>

    <!-- Finales alternativos -->
    <div class="mt-4 flex flex-wrap items-center gap-2">
      <span class="text-sm text-neutral-500"> Finales alternativos: </span>

      <UButton
        v-for="alternativo in estadosAlternativos"
        :key="alternativo.id"
        type="button"
        color="neutral"
        variant="outline"
        :disabled="cargandoEstatus || guardando"
        :aria-pressed="estatusId === alternativo.id"
        :class="
          estatusId === alternativo.id
            ? 'bg-acento-300 ring-acento-500 text-profundo-900'
            : 'bg-white'
        "
        @click="seleccionarEstatus(alternativo.id)"
      >
        {{ alternativo.nombre }}
      </UButton>
    </div>

    <!-- Formulario de seguimiento -->
    <UForm
      :state="{
        estado,
        accion,
        compromiso,
        motivoBloqueo,
        avanceBorrador,
      }"
      class="mt-5 space-y-3"
      @submit="guardar"
    >
      <div class="grid gap-3 lg:grid-cols-2">
        <!-- Estado -->
        <UFormField label="Estado" name="estado">
          <select
            :value="String(estatusId)"
            :disabled="cargandoEstatus || guardando"
            class="mt-1 block w-full rounded-md border border-neutral-300 bg-white px-3 py-2 text-sm"
            @change="
              seleccionarEstatus(
                Number(($event.target as HTMLSelectElement).value),
              )
            "
          >
            <option
              v-for="opt in opcionesEstatus"
              :key="opt.id"
              :value="String(opt.id)"
            >
              {{ opt.label }}
            </option>
          </select>
        </UFormField>

        <!-- Aviso de seguimiento -->
        <div
          class="flex min-h-[60px] items-center gap-3 rounded-lg border-l-[5px] px-4 py-3 text-sm"
          :class="
            esEstadoAlternativo
              ? 'border-amber-500 bg-amber-50 text-amber-800'
              : 'border-cyan-400 bg-[#caeff2] text-profundo-500'
          "
        >
          <UIcon
            :name="
              esEstadoAlternativo
                ? 'i-lucide-triangle-alert'
                : 'i-lucide-thumbs-up'
            "
            class="size-6 shrink-0"
          />

          {{ estadoSeleccionado?.nombre ?? fase.estatusNombre }}
        </div>

        <!-- Porcentaje de avance -->
        <div class="lg:col-span-2">
          <label class="block text-sm">
            Avance (%)

            <div
              class="mt-1 flex w-fit items-center gap-2 rounded-md border border-neutral-300 px-3 py-2"
              :class="[
                avanceEditable ? 'bg-white' : 'bg-neutral-100',
                !avanceValido ? 'border-red-500' : '',
              ]"
            >
              <input
                v-model.number="avanceBorrador"
                type="number"
                :min="avanceEditable ? 20 : 0"
                :max="avanceEditable ? 90 : 100"
                step="1"
                :disabled="guardando || cargandoEstatus || !avanceEditable"
                class="w-14 bg-transparent outline-none"
              />
              <span class="text-xs text-neutral-500">%</span>
            </div>
          </label>

          <p
            class="mt-1 text-xs"
            :class="avanceValido ? 'text-neutral-500' : 'text-red-700'"
          >
            {{ rangoAvance }}
          </p>
        </div>

        <!-- Motivo de bloqueo -->
        <UFormField
          v-if="esBloqueado"
          label="Motivo de bloqueo"
          name="motivoBloqueo"
          :required="fase.estatusId !== 7"
          class="lg:col-span-2"
        >
          <UTextarea
            v-model="motivoBloqueo"
            :rows="2"
            :disabled="guardando"
            placeholder="Describe el motivo del bloqueo"
            class="w-full"
          />
        </UFormField>

        <!-- Acción pendiente -->
        <UFormField label="Acción pendiente" name="accion" hint="Opcional">
          <UInput v-model="accion" class="w-full" />
        </UFormField>

        <!-- Fecha compromiso -->
        <UFormField label="Fecha compromiso" name="compromiso" hint="Opcional">
          <UInput v-model="compromiso" type="date" class="w-full" />
        </UFormField>
      </div>

      <!-- Acciones del formulario -->
      <div class="flex justify-end gap-2">
        <UButton
          type="button"
          color="neutral"
          variant="outline"
          :disabled="guardando"
          @click="cancelar"
        >
          Cancelar
        </UButton>

        <UButton
          type="submit"
          :loading="guardando"
          :disabled="
            cargandoEstatus ||
            guardando ||
            !avanceValido ||
            (esBloqueado && fase.estatusId !== 7 && !motivoBloqueo.trim())
          "
          class="bg-acento-500 text-profundo-900 hover:bg-acento-400"
        >
          Guardar cambios
        </UButton>
      </div>
    </UForm>

    <!-- Sección de documentos -->
    <div class="mt-4 border-t border-neutral-200 pt-4">
      <!-- Encabezado de documentos -->
      <div class="flex items-center justify-between gap-3">
        <h5 class="flex items-center gap-2 font-medium">
          <UIcon name="i-lucide-folder" class="size-4" />
          Documentos
        </h5>

        <UButton
          icon="i-lucide-upload"
          class="bg-profundo-500 text-white hover:bg-profundo-600"
          @click="abrirSubir"
        >
          Subir archivo
        </UButton>
      </div>

      <!-- Filtros de documentos -->
      <div class="final-documentos-filtros mt-3 grid gap-2">
        <UInput
          v-model="busqueda"
          icon="i-lucide-search"
          placeholder="Buscar archivo o tipo..."
          aria-label="Buscar documento"
          class="w-full"
        />

        <USelect
          v-model="formato"
          :items="tipoOptions"
          aria-label="Filtrar por formato"
        />

        <USelect
          v-model="orden"
          :items="['Última actualización', 'Más antiguos']"
          aria-label="Ordenar documentos"
        />
      </div>

      <!-- Tabla de documentos -->
      <div class="final-documentos-tabla mt-3 overflow-x-auto">
        <UTable
          :data="documentos"
          :columns="columnas"
          empty="No hay documentos que coincidan."
          class="min-w-[600px]"
        >
          <!-- Nombre del documento -->
          <template #nombre-cell="{ row }">
            <span class="flex items-center gap-2 font-semibold">
              <span
                class="flex size-7 shrink-0 items-center justify-center rounded-full bg-acento-300"
              >
                <UIcon name="i-lucide-file-text" class="size-4" />
              </span>

              {{ row.original.nombre }}
            </span>
          </template>

          <!-- Acciones del documento -->
          <template #acciones-cell="{ row }">
            <div class="flex justify-end gap-1">
              <!-- Visualizar -->
              <UTooltip text="Ver">
                <UButton
                  icon="i-lucide-eye"
                  aria-label="Ver documento"
                  color="neutral"
                  variant="ghost"
                  @click="ver(row.original)"
                />
              </UTooltip>

              <!-- Descargar -->
              <UTooltip text="Descargar">
                <UButton
                  icon="i-lucide-download"
                  aria-label="Descargar documento"
                  color="neutral"
                  variant="ghost"
                  @click="descargar(row.original)"
                />
              </UTooltip>

              <!-- Editar -->
              <UTooltip text="Editar">
                <UButton
                  icon="i-lucide-pencil"
                  aria-label="Editar documento"
                  color="neutral"
                  variant="ghost"
                  @click="abrirEditar(row.original)"
                />
              </UTooltip>

              <!-- Eliminar -->
              <UTooltip text="Eliminar">
                <UButton
                  icon="i-lucide-trash-2"
                  aria-label="Eliminar documento"
                  color="neutral"
                  variant="ghost"
                  @click="
                    seleccionado = row.original;
                    eliminarAbierto = true;
                  "
                />
              </UTooltip>
            </div>
          </template>
        </UTable>
      </div>

      <!-- Notificaciones locales -->
      <p v-if="aviso" role="status" class="mt-3 text-sm text-marca-700">
        {{ aviso }}
      </p>
    </div>

    <!-- Modal para subir o editar documentos -->
    <PensionFinalSubirDocumentoModal
      v-model:open="subirAbierto"
      :cliente-id="clienteId"
      :etapa-tramite-id="fase.etapaTramiteId"
      :documento="documentoEditar"
      :guardando="guardandoDoc"
      @guardar="subir"
    />
    <!-- Modal para visualizar documentos -->
    <UModal
      v-model:open="visorAbierto"
      title="Visualizar documento"
      :description="visorDocumento?.nombre ?? 'Vista previa'"
      :ui="{ content: 'sm:max-w-[1000px]' }"
    >
      <template #body>
        <!-- Cargando -->
        <div
          v-if="visorCargando"
          class="flex min-h-[300px] items-center justify-center gap-3"
        >
          <UIcon name="i-lucide-loader-circle" class="size-6 animate-spin" />
          Cargando documento...
        </div>

        <!-- Error -->
        <UAlert
          v-else-if="visorError"
          color="error"
          icon="i-lucide-circle-alert"
          :description="visorError"
        />

        <!-- Vista previa -->
        <div
          v-else-if="visorUrl"
          class="overflow-hidden rounded-lg border border-neutral-200 bg-neutral-50"
        >
          <!-- Imágenes -->
          <img
            v-if="visorEsImagen"
            :src="visorUrl"
            :alt="visorDocumento?.nombre"
            class="mx-auto max-h-[65vh] w-full object-contain"
          />

          <!-- PDF -->
          <iframe
            v-else-if="visorEsPdf"
            :src="visorUrl"
            title="Vista previa del PDF"
            class="h-[65vh] w-full border-0"
          />

          <!-- Word -->
          <div
            v-else-if="visorEsWord"
            class="max-h-[65vh] overflow-auto bg-neutral-100"
          >
            <div ref="visorWord" />
          </div>

          <!-- Formato sin vista previa -->
          <div v-else class="flex flex-col items-center gap-4 p-10 text-center">
            <UIcon
              name="i-lucide-file-text"
              class="size-14 text-profundo-500"
            />

            <p>Este formato no permite una vista previa directa.</p>
          </div>
        </div>

        <!-- Botones -->
        <div class="mt-4 flex justify-end gap-2 border-t pt-4">
          <UButton
            v-if="visorDocumento"
            icon="i-lucide-download"
            color="neutral"
            variant="outline"
            @click="descargar(visorDocumento)"
          >
            Descargar
          </UButton>

          <UButton
            color="neutral"
            variant="outline"
            @click="visorAbierto = false"
          >
            Cerrar
          </UButton>
        </div>
      </template>
    </UModal>

    <!-- Modal para eliminar documentos -->
    <UModal
      v-model:open="eliminarAbierto"
      title="Eliminar documento"
      description="Esta acción eliminará el documento del expediente."
    >
      <template #body>
        <p v-if="seleccionado">¿Eliminar {{ seleccionado.nombre }}?</p>
      </template>

      <template #footer>
        <div class="flex w-full justify-end gap-2">
          <UButton
            color="neutral"
            variant="outline"
            @click="eliminarAbierto = false"
          >
            Cancelar
          </UButton>

          <UButton color="error" @click="eliminar"> Eliminar </UButton>
        </div>
      </template>
    </UModal>
  </UCard>
</template>

<style scoped>
.final-documentos-tabla :deep(thead) {
  background: #e4f7f9;
}

.final-documentos-tabla :deep(tbody tr:nth-child(even)) {
  background: #caeff2;
}

@media (min-width: 768px) {
  .final-documentos-filtros {
    grid-template-columns: minmax(0, 1fr) auto auto;
  }
}
</style>
