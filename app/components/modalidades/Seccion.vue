<script setup lang="ts">
import type { ModalidadId } from "~/types/modalidades";
import type {
  ActualizarModalidad,
  CatalogosModalidades,
  DetalleModalidadBackend,
  DocumentoBackend,
  SeguimientoBackend,
} from "~/types/modalidades-api";
import { nombresModalidad } from "./datos";
import { pasosModalidad } from "~/utils/modalidades-estado-general";
import {
  estatusSeleccionables,
  fechaCivil,
  fechaVisible,
  modalidadBackend,
} from "~/utils/modalidades-api";
import { useModalidadesApi } from "~/composables/useModalidadesApi";
import { useDocumentos } from "~/composables/useDocumentos";

import { ApiError } from "~/utils/api-error";
import type { TipoDocumento } from "~/types/expediente";

const props = defineProps<{
  clienteId: string;
  modalidad: ModalidadId;
  modalidadesDisponibles: ModalidadId[];
  documentos: DocumentoBackend[];
  seguimiento: SeguimientoBackend;
  detalle: DetalleModalidadBackend | null;
  catalogos: CatalogosModalidades | null;
  guardando: boolean;
  cargandoDetalle: boolean;
  errorDetalle: string;
}>();

const emit = defineEmits<{
  actualizar: [cambios: ActualizarModalidad];
  documentosActualizados: [];
  subirDocumento: [modalidad: ModalidadId];
}>();

const pasos = pasosModalidad.map((paso) => ({ title: paso, value: paso }));
const fechaBorrador = ref(fechaCivil(props.seguimiento.fecha_cita_imss));

const salarioBorrador = ref<string>(
  props.seguimiento.ultimo_salario_diario_registrado ?? "",
);

const estatusBorradorId = ref<number | null>(
  props.seguimiento.estatus?.id ?? null,
);
const motivoBloqueo = ref(props.seguimiento.motivo_cierre ?? "");
const avanceBorrador = ref<number | string>(
  props.seguimiento.avance_porcentaje ?? "",
);
const estatusPersistidoId = computed(
  () => props.seguimiento.estatus?.id ?? null,
);
const opcionesEstatus = computed(() => estatusSeleccionables(props.catalogos));
const estatusBorrador = computed(() =>
  estatusBorradorId.value === estatusPersistidoId.value
    ? props.seguimiento.estatus
    : (opcionesEstatus.value.find(
        (item) => item.id === estatusBorradorId.value,
      ) ?? null),
);

const resultadoEstatus = computed(() => {
  const nombre = estatusBorrador.value?.nombre;

  switch (nombre) {
    case "En proceso cliente":
    case "En proceso asesor":
    case "En proceso Instituto":
      return {
        texto: "En proceso",
        icono: "i-lucide-thumbs-up",
        clases: "border-blue-200 bg-blue-50 text-blue-600",
      };

    case "Finalizado":
      return {
        texto: "Seguimiento finalizado.",
        icono: "i-lucide-check",
        clases: "border-green-200 bg-green-50 text-green-600",
      };

    case "Cancelado":
      return {
        texto: "Modalidad cancelada.",
        icono: "i-lucide-ban",
        clases: "border-red-200 bg-red-50 text-red-600",
      };

    case "Bloqueado":
      return {
        texto: "Modalidad bloqueada.",
        icono: "i-lucide-ban",
        clases: "border-red-200 bg-red-50 text-red-600",
      };

    default:
      return {
        texto: nombre ?? "Estatus no disponible",
        icono: "i-lucide-clock",
        clases: "border-neutral-200 bg-neutral-50 text-neutral-600",
      };
  }
});

const valorSelectorEstatus = computed(() =>
  opcionesEstatus.value.some((item) => item.id === estatusBorradorId.value)
    ? String(estatusBorradorId.value)
    : "",
);
const pasoActual = computed(() => {
  const nombre = estatusBorrador.value?.nombre;
  // Nuxt UI interpreta undefined como el primer paso. El índice -1 deja los cinco pasos inactivos.
  return pasosModalidad.indexOf(nombre as (typeof pasosModalidad)[number]);
});
watch(
  () => props.seguimiento.fecha_cita_imss,
  (fecha) => {
    fechaBorrador.value = fechaCivil(fecha);
  },
);
watch(
  () => props.seguimiento.ultimo_salario_diario_registrado,
  (salario) => {
    salarioBorrador.value = salario ?? "";
  },
);
watch(
  () => props.seguimiento.estatus?.id,
  (id) => {
    estatusBorradorId.value = id ?? null;
    motivoBloqueo.value = props.seguimiento.motivo_cierre ?? "";
    avanceBorrador.value = props.seguimiento.avance_porcentaje ?? "";
  },
);
watch(
  () => props.seguimiento.motivo_cierre,
  (motivo) => {
    motivoBloqueo.value = motivo ?? "";
  },
);

watch(
  () => props.seguimiento.avance_porcentaje,
  (avance) => {
    avanceBorrador.value = avance ?? "";
  },
);

const cambiosAvancePendientes = computed(
  () => avanceBorrador.value !== (props.seguimiento.avance_porcentaje ?? ""),
);

const avanceEditable = computed(() =>
  ["En proceso cliente", "En proceso asesor", "En proceso Instituto"].includes(
    estatusBorrador.value?.nombre ?? "",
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
  if (avanceEditable.value) return "Rango permitido: 20–90%";

  switch (estatusBorrador.value?.nombre) {
    case "Por iniciar":
      return "Avance fijo: 10%";
    case "Finalizado":
      return "Avance fijo: 100%";
    default:
      return "Se conserva el avance anterior";
  }
});

const cambiosPendientes = computed(
  () =>
    fechaBorrador.value !== fechaCivil(props.seguimiento.fecha_cita_imss) ||
    String(salarioBorrador.value ?? "").trim() !==
      String(props.seguimiento.ultimo_salario_diario_registrado ?? "").trim(),
);
const salarioNormalizado = computed(() =>
  String(salarioBorrador.value ?? "").trim(),
);
const salarioValido = computed(() => {
  const valor = salarioNormalizado.value;
  if (!valor) return true;
  // Contrato real backend/DB: decimal no negativo, hasta 8 enteros y 2 decimales (Decimal(10,2)).
  if (!/^(?:0|[1-9]\d{0,7})(?:\.\d{1,2})?$/.test(valor)) return false;
  const numero = Number(valor);
  return Number.isFinite(numero) && numero >= 0;
});
const esBloqueadoBorrador = computed(
  () => estatusBorrador.value?.nombre === "Bloqueado",
);
const motivoBloqueoValido = computed(
  () => !esBloqueadoBorrador.value || motivoBloqueo.value.trim().length > 0,
);

const cambiosMotivoBloqueo = computed(
  () =>
    esBloqueadoBorrador.value &&
    motivoBloqueo.value.trim() !==
      (props.seguimiento.motivo_cierre ?? "").trim(),
);

const cambiosEstatusPendientes = computed(
  () =>
    estatusBorradorId.value !== estatusPersistidoId.value ||
    cambiosMotivoBloqueo.value,
);

function cancelarDatos() {
  fechaBorrador.value = fechaCivil(props.seguimiento.fecha_cita_imss);
  salarioBorrador.value =
    props.seguimiento.ultimo_salario_diario_registrado ?? "";
}

function cancelarEstatus() {
  estatusBorradorId.value = props.seguimiento.estatus?.id ?? null;
  motivoBloqueo.value = props.seguimiento.motivo_cierre ?? "";
  avanceBorrador.value = props.seguimiento.avance_porcentaje ?? "";
}
function cancelarTodo() {
  cancelarDatos();
  cancelarEstatus();
}

const puedeGuardar = computed(() => {
  if (
    props.guardando ||
    !motivoBloqueoValido.value ||
    ((cambiosEstatusPendientes.value || cambiosAvancePendientes.value) &&
      !avanceValido.value)
  ) {
    return false;
  }

  const incluirDatos = cambiosPendientes.value && salarioValido.value;

  const incluirEstatus =
    cambiosEstatusPendientes.value &&
    !!estatusBorradorId.value &&
    motivoBloqueoValido.value;

  const incluirAvance = avanceEditable.value && cambiosAvancePendientes.value;

  return incluirDatos || incluirEstatus || incluirAvance;
});

function guardarCambios() {
  if (!puedeGuardar.value) return;

  const cambios: ActualizarModalidad = {};

  if (cambiosPendientes.value && salarioValido.value) {
    if (fechaBorrador.value !== fechaCivil(props.seguimiento.fecha_cita_imss)) {
      cambios.fecha_cita_imss = fechaBorrador.value || null;
    }

    if (
      salarioNormalizado.value !==
      String(props.seguimiento.ultimo_salario_diario_registrado ?? "").trim()
    ) {
      cambios.ultimo_salario_diario_registrado =
        salarioNormalizado.value || null;
    }
  }

  if (cambiosEstatusPendientes.value && estatusBorradorId.value !== null) {
    cambios.estatus_id = estatusBorradorId.value;

    if (esBloqueadoBorrador.value) {
      cambios.motivo_rechazo = motivoBloqueo.value.trim();
    }
  }

  if (
    avanceEditable.value &&
    (cambiosAvancePendientes.value || cambiosEstatusPendientes.value)
  ) {
    cambios.avance_porcentaje = Number(avanceBorrador.value);
  }

  if (Object.keys(cambios).length === 0) return;

  emit("actualizar", cambios);
}
function seleccionarBorradorEstatus(id: number) {
  if (props.guardando || !id || id === estatusBorradorId.value) return;
  const estatus = opcionesEstatus.value.find((item) => item.id === id);
  if (!estatus) return;
  const eraEditable = avanceEditable.value;
  estatusBorradorId.value = id;

  // Los cambios de estatus iniciados por el usuario son independientes de las lecturas y la cancelación.
  if (avanceEditable.value) {
    if (!eraEditable) avanceBorrador.value = props.seguimiento.avance_porcentaje ?? "";
  } else if (id === estatusPersistidoId.value) {
    avanceBorrador.value = props.seguimiento.avance_porcentaje ?? "";
  } else if (estatus.nombre === "Por iniciar") {
    avanceBorrador.value = 10;
  } else if (estatus.nombre === "Finalizado") {
    avanceBorrador.value = 100;
  } else {
    avanceBorrador.value = props.seguimiento.avance_porcentaje ?? "";
  }

  if (id === estatusPersistidoId.value) {
    motivoBloqueo.value = props.seguimiento.motivo_cierre ?? "";
  } else {
    motivoBloqueo.value = "";
  }
}
function seleccionarPaso(value: string | number | undefined) {
  if (props.guardando) return;
  const estatus = opcionesEstatus.value.find(
    (item) => item.nombre === String(value),
  );
  if (estatus) seleccionarBorradorEstatus(estatus.id);
}
function seleccionarEstado(event: Event) {
  if (props.guardando) return;
  const id = Number((event.target as HTMLSelectElement).value);
  if (id) seleccionarBorradorEstatus(id);
}
const diagnostico = computed(() => props.detalle?.diagnostico_referencia);
const retro = computed(
  () => diagnostico.value?.analisis_modalidad40_retroactivo,
);
type Campo = [string, string];
const valor = (dato: string | number | boolean | null | undefined) =>
  dato === null || dato === undefined || dato === ""
    ? "No disponible"
    : typeof dato === "boolean"
      ? dato
        ? "Sí"
        : "No"
      : String(dato);
const dinero = (dato: string | null | undefined) =>
  dato == null || dato === ""
    ? "No disponible"
    : `$${Number(dato).toLocaleString("es-MX", { maximumFractionDigits: 2 })}`;
const grupos = computed<{ titulo: string; campos: Campo[] }[]>(() => {
  const d = diagnostico.value;
  if (props.modalidad === "m10")
    return [
      {
        titulo: "Actividad independiente",
        campos: [
          ["Trabaja por cuenta propia", valor(d?.trabaja_cuenta_propia)],
          ["Actividad económica", valor(d?.actividad_economica)],
          ["Ingreso mensual aproximado", dinero(d?.ingreso_mensual_aproximado)],
        ],
      },
      {
        titulo: "Datos del cliente",
        campos: [
          ["NSS", valor(props.detalle?.cliente.nss)],
          ["Régimen", valor(props.detalle?.cliente.regimen_principal?.nombre)],
          ["AFORE", valor(props.detalle?.cliente.afore?.nombre)],
          [
            "Semanas cotizadas",
            valor(props.detalle?.cliente.semanas_imss_reconocidas),
          ],
        ],
      },
    ];
  if (props.modalidad === "m40")
    return [
      {
        titulo: "Baja y salario",
        campos: [
          ["Fecha de baja IMSS", fechaVisible(d?.fecha_ultima_baja)],
          ["Salario diario propuesto", dinero(d?.salario_propuesto_m40)],
          ["Meses propuestos de cotización", valor(d?.meses_propuestos_m40)],
        ],
      },
      {
        titulo: "Conservación de derechos",
        campos: [
          ["Vigente", "No disponible"],
          ["Fecha de vencimiento", "No disponible"],
          ["Requiere reactivación", "No disponible"],
        ],
      },
      {
        titulo: "Semanas cotizadas",
        campos: [
          [
            "Reconocidas al momento de la baja",
            valor(d?.semanas_reconocidas_al_baja),
          ],
        ],
      },
    ];
  return [
    {
      titulo: "Baja y fechas",
      campos: [
        ["Fecha de baja IMSS", "No disponible"],
        ["Tiempo transcurrido desde la baja", "No disponible"],
        [
          "Fecha propuesta de inicio",
          fechaVisible(retro.value?.fecha_propuesta_inicio_m40),
        ],
        ["Fecha de solicitud", fechaVisible(retro.value?.fecha_solicitud)],
        [
          "Meses retroactivos estimados",
          valor(retro.value?.meses_retroactivos_estimados),
        ],
      ],
    },
    {
      titulo: "Estimación de pago",
      campos: [
        [
          "Salario diario propuesto",
          dinero(retro.value?.salario_diario_propuesto),
        ],
        ["Cuotas estimadas", dinero(retro.value?.cuotas_estimadas)],
        [
          "Recargos y actualizaciones",
          dinero(retro.value?.recargos_actualizaciones_estimadas),
        ],
        ["Total estimado a pagar", dinero(retro.value?.total_estimado_pagar)],
      ],
    },
    {
      titulo: "Plazo de reingreso",
      campos: [
        ["Baja por mora previa", valor(retro.value?.baja_por_mora_previa)],
        [
          "Dentro de plazo de reingreso",
          valor(retro.value?.dentro_de_plazo_reingreso),
        ],
      ],
    },
  ];
});
const objetivos = computed(() =>
  props.modalidad === "m10"
    ? (diagnostico.value?.diagnostico_objetivos_m10?.map(
        (item) => item.objetivo_modalidad_10.nombre,
      ) ?? [])
    : props.modalidad === "m40"
      ? (diagnostico.value?.diagnostico_objetivos_m40?.map(
          (item) => item.objetivo_modalidad_40.nombre,
        ) ?? [])
      : [],
);
const criterios = computed(() =>
  props.modalidad === "m10"
    ? (diagnostico.value?.modalidad10_criterios ?? [])
    : props.modalidad === "m40"
      ? (diagnostico.value?.modalidad40_criterios ?? [])
      : [],
);

// ======================================================
// OPERACIONES DOCUMENTALES
// ======================================================

const apiModalidades = useModalidadesApi();
const apiDocumentos = useDocumentos();
const toast = useToast();
const busquedaDocumento = ref("");
const formatoDocumento = ref("");

function normalizarBusqueda(texto: string): string {
  return texto
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

function obtenerFormato(documento: DocumentoBackend): string {
  const extension = documento.nombre_archivo_original
    ?.split(".")
    .pop()
    ?.toLowerCase();

  return extension === "jpeg" ? "jpg" : (extension ?? "");
}

const documentosModalidad = computed(() =>
  props.documentos.filter(
    (documento) =>
      documento.cliente_id === props.clienteId &&
      documento.modalidad === modalidadBackend[props.modalidad],
  ),
);

const documentosFiltrados = computed(() => {
  const busqueda = normalizarBusqueda(busquedaDocumento.value);

  return documentosModalidad.value.filter((documento) => {
    const texto = normalizarBusqueda(
      [documento.nombre_archivo_original, documento.tipo_documento?.nombre]
        .filter(Boolean)
        .join(" "),
    );

    const coincideBusqueda = texto.includes(busqueda);

    const coincideFormato =
      !formatoDocumento.value ||
      obtenerFormato(documento) === formatoDocumento.value;

    return coincideBusqueda && coincideFormato;
  });
});

watch(
  () => [props.clienteId, props.modalidad],
  () => {
    busquedaDocumento.value = "";
    formatoDocumento.value = "";
  },
);

// Estado de los modales
const modalEditar = ref(false);
const modalVer = ref(false);
const modalEliminar = ref(false);

const procesandoDoc = ref(false);
const errorDoc = ref("");

const documentoSeleccionado = ref<DocumentoBackend | null>(null);

// Campos de edición
const nombreEditado = ref("");
const tipoEditado = ref<number | undefined>(undefined);
const modalidadDestino = ref<ModalidadId>(props.modalidad);
const archivoNuevo = ref<File | null>(null);

// Catálogo de tipos documentales
const tiposDocumento = ref<TipoDocumento[]>([]);
const cargandoTipos = ref(false);
const busquedaTipo = ref("");

const tiposOptions = computed(() => {
  const termino = normalizarBusqueda(busquedaTipo.value);

  const opciones = tiposDocumento.value.map((tipo) => ({
    label: tipo.nombre,
    value: tipo.id,
  }));

  if (!termino) return opciones;

  return opciones.filter((opcion) =>
    normalizarBusqueda(opcion.label).includes(termino),
  );
});

// Visualización documental
const nombreVista = ref("");
const tipoVista = ref("");
const urlVista = ref("");
const MIME_DOCX =
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document";

const docxContainer = ref<HTMLElement | null>(null);
const cargandoVista = ref(false);
const errorVista = ref("");
let turnoVista = 0;

// ======================================================
// MANEJO DE ERRORES
// ======================================================

function mensajeErrorDocumento(error: unknown): string {
  if (error instanceof ApiError || error instanceof Error) {
    return error.message;
  }

  return "No se pudo completar la operación documental.";
}

// ======================================================
// CATÁLOGO DE TIPOS DOCUMENTALES
// ======================================================

async function cargarTiposDocumento() {
  if (tiposDocumento.value.length || cargandoTipos.value) return;

  cargandoTipos.value = true;

  try {
    tiposDocumento.value = await apiDocumentos.tipos();
  } catch (error) {
    errorDoc.value = mensajeErrorDocumento(error);
  } finally {
    cargandoTipos.value = false;
  }
}

// ======================================================
// EDITAR DOCUMENTO
// ======================================================

async function editarDocumento(documento: DocumentoBackend) {
  if (procesandoDoc.value) return;

  documentoSeleccionado.value = documento;

  nombreEditado.value = documento.nombre_archivo_original ?? "";
  tipoEditado.value = documento.tipo_documento_id;
  modalidadDestino.value = props.modalidad;
  archivoNuevo.value = null;

  busquedaTipo.value = "";

  errorDoc.value = "";
  modalEditar.value = true;

  await cargarTiposDocumento();
}

function cerrarEditar() {
  if (procesandoDoc.value) return;

  modalEditar.value = false;
  documentoSeleccionado.value = null;
  archivoNuevo.value = null;
  errorDoc.value = "";
}

function alCambiarArchivo(event: Event) {
  const input = event.target as HTMLInputElement;
  const archivo = input.files?.[0] ?? null;

  archivoNuevo.value = null;
  errorDoc.value = "";

  if (!archivo) return;

  const extensionesPermitidas = ["pdf", "doc", "docx", "jpg", "jpeg", "png"];

  const extension = archivo.name.split(".").pop()?.toLowerCase();

  if (!extension || !extensionesPermitidas.includes(extension)) {
    errorDoc.value = "El formato del archivo no está permitido.";
    input.value = "";
    return;
  }

  if (archivo.size > 10 * 1024 * 1024) {
    errorDoc.value = "El archivo no debe superar los 10 MB.";
    input.value = "";
    return;
  }

  archivoNuevo.value = archivo;
}

async function guardarEdicion() {
  const documento = documentoSeleccionado.value;

  if (!documento || procesandoDoc.value) return;

  errorDoc.value = "";

  const nombre = nombreEditado.value.trim();

  if (!nombre) {
    errorDoc.value = "Ingresa el nombre del documento.";
    return;
  }

  if (!tipoEditado.value) {
    errorDoc.value = "Selecciona un tipo de documento.";
    return;
  }

  if (!props.modalidadesDisponibles.includes(modalidadDestino.value)) {
    errorDoc.value = "Selecciona una modalidad asignada al cliente.";
    return;
  }

  const datos = new FormData();

  if (nombre !== documento.nombre_archivo_original) {
    datos.append("nombre_archivo_original", nombre);
  }

  if (tipoEditado.value !== documento.tipo_documento_id) {
    datos.append("tipo_documento_id", String(tipoEditado.value));
  }

  if (modalidadDestino.value !== props.modalidad) {
    datos.append("modalidad_destino", modalidadBackend[modalidadDestino.value]);
  }

  if (archivoNuevo.value) {
    datos.append("archivo", archivoNuevo.value);
  }

  if ([...datos.keys()].length === 0) {
    errorDoc.value = "No hay cambios para guardar.";
    return;
  }

  procesandoDoc.value = true;

  try {
    await apiModalidades.editarDocumento(
      props.clienteId,
      props.modalidad,
      documento.id,
      datos,
    );

    modalEditar.value = false;
    documentoSeleccionado.value = null;
    archivoNuevo.value = null;

    emit("documentosActualizados");

    toast.add({
      title: "Documento actualizado",
      description: "Los cambios se guardaron correctamente.",
      color: "success",
    });
  } catch (error) {
    errorDoc.value = mensajeErrorDocumento(error);
  } finally {
    procesandoDoc.value = false;
  }
}

// ======================================================
// VISUALIZAR DOCUMENTO
// ======================================================

function liberarUrlVista() {
  if (urlVista.value) {
    URL.revokeObjectURL(urlVista.value);
    urlVista.value = "";
  }
}

async function verDocumento(documento: DocumentoBackend) {
  cerrarVer();

  const turno = turnoVista;

  documentoSeleccionado.value = documento;
  nombreVista.value = documento.nombre_archivo_original || "Documento";

  tipoVista.value = "";
  errorVista.value = "";
  cargandoVista.value = true;
  modalVer.value = true;

  try {
    const { blob, nombre } = await apiModalidades.obtenerDocumento(
      props.clienteId,
      props.modalidad,
      documento.id,
      nombreVista.value,
    );

    if (turno !== turnoVista) return;

    nombreVista.value = nombre || nombreVista.value;

    const extension = nombreVista.value.split(".").pop()?.toLowerCase();

    const mime = blob.type || documento.mime_type || "";

    if (extension === "docx" || mime === MIME_DOCX) {
      tipoVista.value = MIME_DOCX;
    } else if (mime === "application/pdf" || extension === "pdf") {
      tipoVista.value = "application/pdf";
    } else if (mime === "image/jpeg" || mime === "image/png") {
      tipoVista.value = mime;
    } else if (extension === "jpg" || extension === "jpeg") {
      tipoVista.value = "image/jpeg";
    } else if (extension === "png") {
      tipoVista.value = "image/png";
    } else {
      errorVista.value =
        "Este formato no admite vista previa. Puedes descargar el documento.";
      return;
    }

    const archivoVista = new Blob([blob], {
      type: tipoVista.value,
    });

    urlVista.value = URL.createObjectURL(archivoVista);

    if (tipoVista.value === MIME_DOCX) {
      const { renderAsync } = await import("docx-preview");

      if (turno !== turnoVista) return;

      await nextTick();

      const contenedor = docxContainer.value;

      if (turno !== turnoVista || !contenedor) return;

      contenedor.innerHTML = "";

      await renderAsync(blob, contenedor, undefined, {
        breakPages: true,
        inWrapper: true,
      });
    }
  } catch (e) {
    if (turno !== turnoVista) return;

    errorVista.value =
      e instanceof Error ? e.message : "No se pudo visualizar el documento.";
  } finally {
    if (turno === turnoVista) {
      cargandoVista.value = false;
    }
  }
}

function cerrarVer() {
  turnoVista++;

  modalVer.value = false;
  cargandoVista.value = false;

  liberarUrlVista();

  nombreVista.value = "";
  tipoVista.value = "";
  errorVista.value = "";

  if (docxContainer.value) {
    docxContainer.value.innerHTML = "";
  }
}

onBeforeUnmount(cerrarVer);

// ======================================================
// DESCARGAR DOCUMENTO
// ======================================================

async function descargarDocumento(documento: DocumentoBackend) {
  if (procesandoDoc.value) return;

  procesandoDoc.value = true;

  try {
    await apiModalidades.descargarDocumento(
      props.clienteId,
      props.modalidad,
      documento.id,
      documento.nombre_archivo_original ?? "documento",
    );
  } catch (error) {
    toast.add({
      title: "Error al descargar",
      description: mensajeErrorDocumento(error),
      color: "error",
    });
  } finally {
    procesandoDoc.value = false;
  }
}

// ======================================================
// ELIMINAR DOCUMENTO
// ======================================================

function abrirEliminar(documento: DocumentoBackend) {
  if (procesandoDoc.value) return;

  documentoSeleccionado.value = documento;
  errorDoc.value = "";
  modalEliminar.value = true;
}

async function eliminarDocumento() {
  const documento = documentoSeleccionado.value;

  if (!documento || procesandoDoc.value) return;

  procesandoDoc.value = true;
  errorDoc.value = "";

  try {
    await apiModalidades.eliminarDocumento(
      props.clienteId,
      props.modalidad,
      documento.id,
    );

    modalEliminar.value = false;
    documentoSeleccionado.value = null;

    emit("documentosActualizados");

    toast.add({
      title: "Documento eliminado",
      description: "El documento se eliminó correctamente.",
      color: "success",
    });
  } catch (error) {
    errorDoc.value = mensajeErrorDocumento(error);
  } finally {
    procesandoDoc.value = false;
  }
}
</script>

<template>
  <div class="space-y-3 text-profundo-500">
    <section class="rounded-xl border border-neutral-200 bg-white p-4 sm:p-6">
      <div class="flex justify-between gap-3 text-sm">
        <h3 class="font-semibold">
          <span class="mr-2 rounded-full bg-slate-900 px-2 py-1 text-white"
            >1</span
          >Estatus del trámite
        </h3>
        <span
          class="inline-flex w-fit items-center gap-1 rounded-md border-2 border-marca-500 bg-marca-100 px-3 py-1 text-xs text-black"
        >
          <template v-if="seguimiento.avance_porcentaje != null">
            Avance de la modalidad:
            <strong class="font-bold">
              {{ seguimiento.avance_porcentaje }}%
            </strong>
          </template>

          <template v-else> Avance independiente de la modalidad </template>
        </span>
      </div>
      <div
        class="mt-6 overflow-x-auto pb-2"
        :class="guardando || !catalogos ? 'pointer-events-none opacity-60' : ''"
      >
        <UStepper
          :items="pasos"
          :model-value="pasoActual"
          :linear="false"
          color="warning"
          class="min-w-[650px]"
          @update:model-value="seleccionarPaso"
        />
      </div>
      <div
        class="mt-4 flex flex-wrap items-center gap-2 text-xs text-neutral-500"
      >
        <span>Finales alternativos:</span
        ><UButton
          v-for="estado in opcionesEstatus.filter((item) => item.alternativo)"
          :key="estado.id"
          variant="outline"
          color="neutral"
          :disabled="guardando"
          :class="
            estatusBorradorId === estado.id
              ? 'border-acento-500 bg-acento-200'
              : ''
          "
          @click="seleccionarBorradorEstatus(estado.id)"
          >{{ estado.nombre }}</UButton
        >
      </div>

      <div class="mt-5 grid items-start gap-4 sm:grid-cols-2">
        <div class="min-w-0 space-y-3">
          <!-- Selector de estatus -->
          <label class="block text-sm">
            Estatus
            <select
              :value="valorSelectorEstatus"
              :disabled="guardando || !catalogos"
              class="mt-1 block w-full rounded-md border border-neutral-300 bg-white px-3 py-2"
              @change="seleccionarEstado"
            >
              <option value="" disabled>Selecciona un estado</option>

              <option
                v-for="estado in opcionesEstatus"
                :key="estado.id"
                :value="String(estado.id)"
              >
                {{ estado.nombre }}
              </option>
            </select>
          </label>

          <!-- Porcentaje de avance -->
          <div>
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
                  :disabled="guardando || !catalogos || !avanceEditable"
                  class="w-14 bg-transparent outline-none"
                >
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
        </div>

        <!-- Tarjeta de resultado -->
        <div
          role="status"
          class="flex min-h-16 w-full items-center gap-3 rounded-lg border px-4 py-3 text-sm font-medium transition-colors duration-200"
          :class="resultadoEstatus.clases"
        >
          <UIcon :name="resultadoEstatus.icono" class="size-6 shrink-0" />

          <span>{{ resultadoEstatus.texto }}</span>
        </div>
      </div>

      <label v-if="esBloqueadoBorrador" class="mt-4 block text-sm">
        Motivo de bloqueo
        <textarea
          v-model="motivoBloqueo"
          rows="2"
          :disabled="guardando"
          class="mt-1 block w-full rounded-md border border-neutral-300 bg-white px-3 py-2"
          placeholder="Describe el motivo de bloqueo"
        />
      </label>
      <p
        v-if="esBloqueadoBorrador && !motivoBloqueoValido"
        role="alert"
        class="mt-1 text-xs text-red-700"
      >
        El motivo de bloqueo es obligatorio.
      </p>
      <div
        class="mt-5 flex flex-wrap items-center justify-between gap-3 border-t pt-4 text-sm"
      >
        <span
          >Última actualización:
          <strong>{{ fechaVisible(seguimiento.actualizado_el) }}</strong></span
        >
        <div class="flex gap-2">
          <UButton
            variant="outline"
            color="neutral"
            :disabled="
              guardando ||
              (!cambiosPendientes &&
                !cambiosEstatusPendientes &&
                !cambiosAvancePendientes)
            "
            @click="cancelarTodo"
          >
            Cancelar
          </UButton>

          <UButton
            color="warning"
            :loading="guardando"
            :disabled="!puedeGuardar"
            @click="guardarCambios"
          >
            Guardar cambios
          </UButton>
        </div>
      </div>
    </section>
    <section class="rounded-xl border border-neutral-200 bg-white p-4 sm:p-6">
      <h3 class="text-sm font-semibold">
        <span class="mr-2 rounded-full bg-slate-900 px-2 py-1 text-white"
          >2</span
        >Datos del trámite
      </h3>
      <p class="mt-1 text-xs text-neutral-500">
        Los campos F1 vienen del diagnóstico especializado y son de solo lectura
      </p>
      <h4 class="mt-5 font-semibold">Se captura en este módulo</h4>
      <div
        class="mt-2 grid gap-3 rounded-lg bg-marca-200 p-3 sm:grid-cols-[1fr_1fr_auto] sm:items-end"
      >
        <label class="text-sm font-medium"
          >Fecha de cita IMSS<input
            v-model="fechaBorrador"
            type="date"
            :disabled="guardando"
            class="mt-1 block w-full rounded-md border bg-white px-3 py-2" ></label
        ><label class="text-sm font-medium"
          >Último salario diario registrado
          <div class="mt-1 flex items-center rounded-md border bg-white px-2">
            <span>$</span
            ><input
              v-model="salarioBorrador"
              type="number"
              inputmode="decimal"
              :disabled="guardando"
              class="min-w-0 flex-1 px-2 py-2 outline-none focus:ring-0"
            ><span class="text-xs text-neutral-500">MXN</span>
          </div></label
        ><UButton
  color="warning"
  :loading="guardando"
  :disabled="!puedeGuardar"
  @click="guardarCambios"
>
  Guardar cambios
</UButton>
      </div>
      <p v-if="!salarioValido" role="alert" class="mt-1 text-xs text-red-700">
        Ingresa un salario válido (máximo 8 enteros y hasta 2 decimales).
      </p>
      <p v-if="cargandoDetalle" role="status" class="mt-5 text-sm">
        Cargando diagnóstico…
      </p>
      <p
        v-else-if="errorDetalle"
        role="alert"
        class="mt-5 text-sm text-red-700"
      >
        {{ errorDetalle }}
      </p>
      <template v-else
        ><div v-for="grupo in grupos" :key="grupo.titulo" class="mt-6">
          <h4 class="mb-3 text-sm font-medium">{{ grupo.titulo }}</h4>
          <dl class="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            <div v-for="[etiqueta, contenido] in grupo.campos" :key="etiqueta">
              <dt class="text-xs font-semibold text-neutral-500">
                {{ etiqueta }}
                <span class="rounded bg-neutral-200 px-1 text-[10px]">F1</span>
              </dt>
              <dd
                class="mt-1 rounded-lg bg-neutral-50 px-3 py-3 text-sm font-medium"
              >
                {{ contenido }}
              </dd>
            </div>
          </dl>
        </div>
        <div v-if="modalidad !== 'm40r'" class="mt-6">
          <h4 class="mb-2 text-sm font-medium">
            Objetivos de {{ nombresModalidad[modalidad] }}
          </h4>
          <div class="flex flex-wrap gap-2">
            <span
              v-for="objetivo in objetivos"
              :key="objetivo"
              class="rounded-full border border-profundo-500 bg-profundo-500 px-3 py-1 text-xs text-white"
              ><UIcon
                name="i-lucide-check"
                class="mr-1 inline-block size-4"
              />{{ objetivo }}</span
            ><span v-if="!objetivos.length" class="text-sm text-neutral-500"
              >Sin objetivos disponibles.</span
            >
          </div>
        </div>
        <h4 class="mt-6 mb-2 text-sm font-medium">
          {{
            modalidad === "m40r"
              ? "Preguntas de conveniencia"
              : "Criterios de procedencia"
          }}
        </h4>
        <div class="overflow-x-auto">
          <table class="w-full min-w-[540px] text-left text-sm">
            <thead class="bg-marca-100">
              <tr>
                <th class="p-3">Criterio</th>
                <th class="p-3">Resultado</th>
                <th class="p-3">Observación</th>
              </tr>
            </thead>
            <tbody>
              <tr
                v-for="criterio in criterios"
                :key="criterio.criterio"
                class="even:bg-marca-200"
              >
                <th class="p-3 font-semibold">{{ criterio.criterio }}</th>
                <td class="p-3 font-semibold">
                  {{ criterio.cumplimiento ?? valor(criterio.cumple) }}
                </td>
                <td class="p-3">
                  {{ criterio.observaciones ?? "No disponible" }}
                </td>
              </tr>
              <tr v-if="!criterios.length">
                <td colspan="3" class="p-3 text-neutral-500">
                  Sin información disponible.
                </td>
              </tr>
            </tbody>
          </table>
        </div>
        <div v-if="modalidad === 'm40'" class="mt-6">
          <h4 class="mb-2 text-sm font-semibold uppercase">
            Escenario estimado
          </h4>
          <dl
            class="grid gap-3 rounded-xl bg-profundo-500 p-5 text-white sm:grid-cols-4"
          >
            <div
              v-for="etiqueta in [
                'Costo mensual estimado',
                'Inversión total estimada',
                'Pensión mensual estimada',
                'Meses de recuperación',
              ]"
              :key="etiqueta"
            >
              <dt class="text-xs text-neutral-200">{{ etiqueta }}</dt>
              <dd class="mt-2 text-lg font-bold">No disponible</dd>
            </div>
          </dl>
        </div></template
      >
    </section>
    <section
      id="documentos"
      class="rounded-xl border border-neutral-200 bg-white p-4 sm:p-6"
    >
      <!-- Encabezado -->
      <div class="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 class="text-sm font-semibold">
            <span
              class="mr-2 inline-flex size-7 shrink-0 items-center justify-center rounded-full bg-slate-900 text-sm font-semibold text-white"
            >
              3
            </span>
            Documentación
          </h3>

          <p class="mt-1 text-xs text-neutral-500">
            Documentos de {{ nombresModalidad[modalidad] }}
          </p>
        </div>

        <UButton
          icon="i-lucide-upload"
          class="bg-profundo-500 text-white hover:bg-profundo-600"
          :disabled="procesandoDoc"
          @click="emit('subirDocumento', modalidad)"
        >
          Subir documento
        </UButton>
      </div>

      <!-- Filtros -->
      <div class="mt-5 grid gap-3 sm:grid-cols-[1fr_auto]">
        <!-- Buscador -->
        <div
          class="flex min-w-0 items-center gap-2 rounded-md border border-neutral-300 bg-white px-3"
        >
          <UIcon
            name="i-lucide-search"
            class="size-5 shrink-0 text-neutral-400"
          />

          <input
            v-model="busquedaDocumento"
            type="search"
            aria-label="Buscar documento"
            placeholder="Buscar archivo o tipo..."
            class="min-w-0 w-full bg-transparent py-2 text-sm outline-none focus:ring-0"
          >

          <button
            v-if="busquedaDocumento"
            type="button"
            title="Limpiar búsqueda"
            aria-label="Limpiar búsqueda"
            class="flex items-center text-neutral-400 hover:text-profundo-500"
            @click="busquedaDocumento = ''"
          >
            <UIcon name="i-lucide-x" class="size-4" />
          </button>
        </div>

        <!-- Filtro por formato -->
        <select
          v-model="formatoDocumento"
          aria-label="Filtrar por formato"
          class="rounded-md border border-neutral-300 bg-white px-3 py-2 text-sm"
        >
          <option value="">Todos los formatos</option>
          <option value="pdf">PDF</option>
          <option value="doc">DOC</option>
          <option value="docx">DOCX</option>
          <option value="jpg">JPG / JPEG</option>
          <option value="png">PNG</option>
        </select>
      </div>

      <!-- Tabla de documentos -->
      <div class="mt-4 overflow-x-auto">
        <table class="w-full min-w-[540px] text-left text-sm">
          <thead class="bg-marca-100 text-profundo-500">
            <tr>
              <th class="px-3 py-3 font-semibold">Documento</th>
              <th class="px-3 py-3 font-semibold">Creado el</th>
              <th class="px-3 py-3 font-semibold">Tipo</th>
              <th class="px-3 py-3 font-semibold">Acciones</th>
            </tr>
          </thead>

          <tbody class="divide-y divide-neutral-200">
            <tr
              v-for="documento in documentosFiltrados"
              :key="documento.id"
              class="hover:bg-neutral-50"
            >
              <!-- Nombre del documento -->
              <td class="px-3 py-3">
                <div class="flex items-center gap-2">
                  <UIcon
                    name="i-lucide-file-text"
                    class="size-4 shrink-0 text-profundo-500"
                  />

                  <span class="break-all">
                    {{ documento.nombre_archivo_original ?? "Sin nombre" }}
                  </span>
                </div>
              </td>

              <!-- Fecha de creación -->
              <td class="whitespace-nowrap px-3 py-3">
                {{ fechaVisible(documento.fecha_carga) }}
              </td>

              <!-- Tipo de documento -->
              <td class="px-3 py-3">
                {{ documento.tipo_documento?.nombre ?? "No disponible" }}
              </td>

              <!-- Acciones -->
              <td class="px-3 py-3">
                <div class="flex items-center gap-2">
                  <!-- Eliminar -->
                  <button
                    type="button"
                    title="Eliminar documento"
                    aria-label="Eliminar documento"
                    :disabled="procesandoDoc"
                    class="flex cursor-pointer items-center rounded p-1 text-red-600 hover:bg-red-50 disabled:opacity-50"
                    @click="abrirEliminar(documento)"
                  >
                    <UIcon name="i-lucide-trash-2" class="size-4" />
                  </button>

                  <!-- Editar -->
                  <button
                    type="button"
                    title="Editar documento"
                    aria-label="Editar documento"
                    :disabled="procesandoDoc"
                    class="flex cursor-pointer items-center rounded p-1 text-acento-600 hover:bg-acento-50 disabled:opacity-50"
                    @click="editarDocumento(documento)"
                  >
                    <UIcon name="i-lucide-pencil" class="size-4" />
                  </button>

                  <!-- Visualizar -->
                  <button
                    type="button"
                    title="Visualizar documento"
                    aria-label="Visualizar documento"
                    :disabled="procesandoDoc"
                    class="flex cursor-pointer items-center rounded p-1 text-profundo-500 hover:bg-marca-100 disabled:opacity-50"
                    @click="verDocumento(documento)"
                  >
                    <UIcon name="i-lucide-eye" class="size-4" />
                  </button>

                  <!-- Descargar -->
                  <button
                    type="button"
                    title="Descargar documento"
                    aria-label="Descargar documento"
                    :disabled="procesandoDoc"
                    class="flex cursor-pointer items-center rounded p-1 text-profundo-500 hover:bg-marca-100 disabled:opacity-50"
                    @click="descargarDocumento(documento)"
                  >
                    <UIcon name="i-lucide-download" class="size-4" />
                  </button>
                </div>
              </td>
            </tr>

            <!-- Sin documentos asignados -->
            <tr v-if="!documentosModalidad.length">
              <td colspan="4" class="px-3 py-4 text-neutral-500">
                Sin documentos para esta modalidad.
              </td>
            </tr>

            <!-- Sin coincidencias -->
            <tr v-else-if="!documentosFiltrados.length">
              <td colspan="4" class="px-3 py-4 text-neutral-500">
                No se encontraron documentos con los filtros seleccionados.
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>
    <div
      v-if="modalEditar"
      class="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
      @click.self="cerrarEditar"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="titulo-editar-doc"
        class="w-full max-w-[730px] overflow-hidden rounded-xl bg-white text-profundo-500 shadow-xl"
      >
        <div class="flex items-start justify-between p-6 pb-2">
          <div>
            <h2
              id="titulo-editar-doc"
              class="flex items-center gap-2 font-display text-2xl font-semibold"
            >
              <UIcon name="i-lucide-pencil" />Editar documento
            </h2>
            <p class="mt-1 text-sm text-neutral-600">
              Actualiza nombre, tipo, modalidad o reemplaza el archivo.
            </p>
          </div>
          <UButton
            icon="i-lucide-x"
            variant="ghost"
            color="neutral"
            aria-label="Cerrar"
            :disabled="procesandoDoc"
            @click="cerrarEditar"
          />
        </div>
        <form class="space-y-3 px-6 pb-6" @submit.prevent="guardarEdicion">
          <label class="block text-sm"
            >Nombre del documento<input
              v-model="nombreEditado"
              type="text"
              maxlength="255"
              :disabled="procesandoDoc"
              class="mt-1 block w-full rounded-md border border-neutral-300 bg-white px-3 py-2"
          ></label>
          <UFormField label="Tipo de documento" required>
            <USelectMenu
              v-model="tipoEditado"
              v-model:search-term="busquedaTipo"
              :items="tiposOptions"
              :disabled="procesandoDoc || cargandoTipos"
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
              <template #empty> No se encontraron tipos de documento </template>
            </USelectMenu>
          </UFormField>
          <label class="block text-sm"
            >Modalidad asignada<select
              v-model="modalidadDestino"
              :disabled="procesandoDoc"
              class="mt-1 block w-full rounded-md border border-neutral-300 bg-white px-3 py-2"
            >
              <option
                v-for="opcion in modalidadesDisponibles"
                :key="opcion"
                :value="opcion"
              >
                {{ nombresModalidad[opcion] }}
              </option>
            </select></label
          >
          <label class="block text-sm"
            >Reemplazar archivo (opcional)<input
              type="file"
              accept=".pdf,.doc,.docx,.jpg,.jpeg,.png"
              :disabled="procesandoDoc"
              class="mt-1 block w-full rounded-md border border-neutral-300 bg-white px-3 py-2 text-sm"
              @change="alCambiarArchivo"
          ></label>
          <p class="text-xs text-neutral-500">
            Si no seleccionas archivo nuevo, se conserva el actual. PDF, DOC,
            DOCX, JPG o PNG.
          </p>
          <p v-if="errorDoc" role="alert" class="text-sm text-red-700">
            {{ errorDoc }}
          </p>
          <div class="flex justify-end gap-2 border-t pt-4">
            <UButton
              variant="outline"
              color="neutral"
              :disabled="procesandoDoc"
              @click="cerrarEditar"
              >Cancelar</UButton
            ><UButton
              type="submit"
              color="warning"
              :loading="procesandoDoc"
              :disabled="procesandoDoc"
              >Guardar cambios</UButton
            >
          </div>
        </form>
      </div>
    </div>

    <div
      v-if="modalVer"
      class="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
      @click.self="cerrarVer"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="titulo-ver-doc"
        class="w-full max-w-[980px] overflow-hidden rounded-xl bg-white text-profundo-500 shadow-xl"
      >
        <div class="flex items-start justify-between gap-3 p-4 pb-2">
          <div class="min-w-0">
            <h2
              id="titulo-ver-doc"
              class="truncate font-display text-xl font-semibold"
            >
              {{ nombreVista }}
            </h2>
            <p class="mt-1 text-sm text-neutral-600">
              Visualización del documento.
            </p>
          </div>
          <div class="flex items-center gap-2">
            <UButton
              v-if="documentoSeleccionado"
              icon="i-lucide-download"
              variant="outline"
              color="neutral"
              size="sm"
              @click="descargarDocumento(documentoSeleccionado)"
              >Descargar</UButton
            ><UButton
              icon="i-lucide-x"
              variant="ghost"
              color="neutral"
              aria-label="Cerrar"
              @click="cerrarVer"
            />
          </div>
        </div>
        <div class="relative h-[75vh] overflow-auto bg-neutral-100 p-2">
          <!-- Cargando documento -->
          <div
            v-if="cargandoVista"
            class="absolute inset-0 z-10 flex flex-col items-center justify-center gap-3 bg-neutral-100"
          >
            <UIcon
              name="i-lucide-loader-circle"
              class="size-8 animate-spin text-profundo-500"
            />
            <p class="text-sm text-neutral-500">Cargando documento...</p>
          </div>

          <!-- Error o formato no compatible -->
          <div
            v-if="errorVista"
            class="flex h-full flex-col items-center justify-center gap-3 p-4 text-center text-sm text-neutral-600"
          >
            <UIcon
              name="i-lucide-file-warning"
              class="size-10 text-neutral-400"
            />

            <p>{{ errorVista }}</p>

            <UButton
              v-if="documentoSeleccionado"
              icon="i-lucide-download"
              color="warning"
              @click="descargarDocumento(documentoSeleccionado)"
            >
              Descargar documento
            </UButton>
          </div>

          <!-- Imágenes JPG, JPEG y PNG -->
          <div
            v-else-if="urlVista && tipoVista.startsWith('image/')"
            class="flex h-full items-center justify-center"
          >
            <img
              :src="urlVista"
              :alt="nombreVista"
              class="max-h-full max-w-full rounded object-contain"
            >
          </div>

          <!-- Documentos PDF -->
          <iframe
            v-else-if="urlVista && tipoVista === 'application/pdf'"
            :src="urlVista"
            :title="nombreVista"
            class="h-full w-full rounded border border-neutral-200 bg-white"
          />

          <!-- Documentos Word DOCX -->
          <div
            v-else-if="urlVista && tipoVista === MIME_DOCX"
            ref="docxContainer"
            class="docx-preview-container"
          />
        </div>
      </div>
    </div>

    <div
      v-if="modalEliminar"
      class="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
      @click.self="!procesandoDoc && (modalEliminar = false)"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="titulo-eliminar-doc"
        class="w-full max-w-[560px] overflow-hidden rounded-xl bg-white text-profundo-500 shadow-xl"
      >
        <div class="p-6">
          <h2
            id="titulo-eliminar-doc"
            class="font-display text-2xl font-semibold"
          >
            Eliminar documento
          </h2>
          <p class="mt-2 text-sm text-neutral-600">
            ¿Deseas eliminar
            <strong>{{
              documentoSeleccionado?.nombre_archivo_original || "este documento"
            }}</strong
            >? Esta acción aplica eliminación lógica según el backend.
          </p>
          <p v-if="errorDoc" role="alert" class="mt-3 text-sm text-red-700">
            {{ errorDoc }}
          </p>
          <div class="mt-6 flex justify-end gap-2">
            <UButton
              variant="outline"
              color="neutral"
              :disabled="procesandoDoc"
              @click="modalEliminar = false"
              >Cancelar</UButton
            ><UButton
              color="error"
              :loading="procesandoDoc"
              :disabled="procesandoDoc"
              @click="eliminarDocumento"
              >Eliminar</UButton
            >
          </div>
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.docx-preview-container {
  width: 100%;
  height: 100%;
  overflow: auto;
  background: #e5e7eb;
}

.docx-preview-container :deep(.docx-wrapper) {
  padding: 20px;
  background: #e5e7eb;
  min-width: max-content;
}

.docx-preview-container :deep(.docx-wrapper > section.docx) {
  margin: 0 auto 20px;
  background: white;
  box-shadow: 0 2px 8px rgb(0 0 0 / 12%);
}
</style>
