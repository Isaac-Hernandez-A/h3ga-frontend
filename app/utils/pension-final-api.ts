import type {
  ClienteFinal,
  CobranzaFinalMock,
  ContratoCobranza,
  DocumentoFinal,
  EstadoContratoCobranza,
  EstadoFase,
  EstadoFinancieroCobranza,
  EstadoPagoCobranza,
  FaseFinal,
  FaseId,
  PagoCobranza,
  ResumenFinancieroCobranza,
} from "~/types/pension-final";
import type {
  ProcesoFinalClienteCardApi,
  ProcesoFinalClienteDetalleApi,
  ProcesoFinalCobranzaApi,
  ProcesoFinalCobranzaContratoApi,
  ProcesoFinalCobranzaPagoApi,
  ProcesoFinalCompromisoApi,
  ProcesoFinalDocumentoApi,
  ProcesoFinalEtapaApi,
  ProcesoFinalEstatusApi,
  ProcesoFinalIndicadoresApi,
  TipoDocumentoCatalogoApi,
} from "~/types/pension-final-api";

/** Base de rutas (gestion-api ya antepone /api por apiBase). */
export const PROCESO_FINAL_BASE = "/gestion/proceso-final";

export const ETAPA_PASO_A_FASE: Record<number, FaseId> = {
  8: "imss",
  9: "afore",
  10: "sar92",
  11: "solicitud",
  12: "negativa",
  13: "juicio",
};

export const FASE_A_ETAPA_PASO: Record<FaseId, number> = {
  imss: 8,
  afore: 9,
  sar92: 10,
  solicitud: 11,
  negativa: 12,
  juicio: 13,
};

export const COBRANZA_FINAL_PASO = 14;
export const COBRANZA_FINAL_TAB_ID = "cobranza" as const;

export function faseIdPorNumeroPaso(numeroPaso: number): FaseId | null {
  return ETAPA_PASO_A_FASE[numeroPaso] ?? null;
}

export function numeroPasoPorFaseId(faseId: FaseId): number {
  return FASE_A_ETAPA_PASO[faseId];
}

export function esEtapaCobranzaFinal(numeroPaso: number): boolean {
  return numeroPaso === COBRANZA_FINAL_PASO;
}

export function esEtapaNoAplicable(
  estatus: { categoria?: string | null } | null | undefined,
): boolean {
  return normalizarTexto(estatus?.categoria) === "no_aplica";
}

function normalizarTexto(valor: string | null | undefined): string {
  if (!valor) return "";
  return valor
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .toLowerCase();
}

export function nombreCompletoPf(cliente: {
  nombre: string;
  apellido_paterno: string;
  apellido_materno: string | null;
}): string {
  return [cliente.nombre, cliente.apellido_paterno, cliente.apellido_materno]
    .filter(Boolean)
    .join(" ");
}

export function fechaIsoACivil(valor: string | null | undefined): string {
  if (valor == null || valor === "") return "";
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(valor);
  if (m) return `${m[1]}-${m[2]}-${m[3]}`;
  const d = new Date(valor);
  if (Number.isNaN(d.getTime())) return "";
  // Use UTC components to avoid local timezone day shifts for ISO timestamps/dates.
  const y = d.getUTCFullYear();
  const mo = String(d.getUTCMonth() + 1).padStart(2, "0");
  const da = String(d.getUTCDate()).padStart(2, "0");
  return `${y}-${mo}-${da}`;
}

/** Id del estatus «No aplica» en /catalogos/estatus; el backend lo rechaza (400) en Pensión final. */
export const ESTATUS_NO_APLICA_ID = 1;

/** Estatus que el asesor puede elegir en una etapa de Pensión final (sin «No aplica»). */
export function estatusSeleccionablesPf<T extends { id: number; nombre: string }>(
  catalogo: readonly T[] | null | undefined,
): T[] {
  return (catalogo ?? []).filter(
    (e) =>
      e.id !== ESTATUS_NO_APLICA_ID &&
      e.nombre.trim().toLowerCase() !== "no aplica",
  );
}

const formatoCancun = new Intl.DateTimeFormat("en-CA", {
  timeZone: "America/Cancun",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

/**
 * Día civil (AAAA-MM-DD) de un INSTANTE (timestamp UTC de la base) en America/Cancun.
 * Solo para campos con hora (ultima_actualizacion, fecha_carga, fecha_registro...).
 * Las fechas civiles (fecha_ingreso, fecha_compromiso...) siguen usando fechaIsoACivil.
 */
export function instanteACivilCancun(valor: string | null | undefined): string {
  if (valor == null || valor === "") return "";
  const d = new Date(valor);
  if (Number.isNaN(d.getTime())) return "";
  return formatoCancun.format(d);
}

export function instanteAVisibleCancun(
  valor: string | null | undefined,
): string | null {
  const civil = instanteACivilCancun(valor);
  if (!civil) return null;
  const [y, m, d] = civil.split("-");
  return `${d}/${m}/${y}`;
}

export function fechaIsoAVisible(
  valor: string | null | undefined,
): string | null {
  const civil = fechaIsoACivil(valor);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(civil))
    return valor == null || valor === "" ? null : null;
  const [y, m, d] = civil.split("-");
  return `${d}/${m}/${y}`;
}

export function fechaVisibleAIso(
  valor: string | null | undefined,
): string | null | undefined {
  if (valor === undefined) return undefined;
  if (valor === null) return null;
  const t = valor.trim();
  if (t === "") return null;
  const m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(t);
  if (!m) return undefined;
  const dd = Number(m[1]);
  const mm = Number(m[2]);
  const yyyy = Number(m[3]);
  const date = new Date(Date.UTC(yyyy, mm - 1, dd));
  const valida =
    date.getUTCFullYear() === yyyy &&
    date.getUTCMonth() === mm - 1 &&
    date.getUTCDate() === dd;
  if (!valida) return undefined;
  return `${m[3]}-${m[2]}-${m[1]}`;
}

export interface EstadoUiMapeado {
  /** Estado visual existente; null cuando no hay correspondencia verificable. */
  estadoVisual:
    | "Por iniciar"
    | "En proceso cliente"
    | "Proceso asesor"
    | "Proceso instituto"
    | "Finalizado"
    | null;
  etiquetaBackend: string;
  categoria: string;
  bloqueado: boolean;
  restringido: boolean;
  noAplica: boolean;
  finalizado: boolean;
  /** true cuando el estado backend es conocido pero no encaja en la UI actual. */
  mapeoPendiente: boolean;
}

export function mapearEstadoEtapa(
  estatus: ProcesoFinalEstatusApi | null | undefined,
): EstadoUiMapeado {
  const nombre = estatus?.nombre ?? "";
  const categoria = normalizarTexto(estatus?.categoria);
  const nombreNorm = normalizarTexto(nombre);
  const noAplica = categoria === "no_aplica";
  const finalizado = categoria === "completado";
  const bloqueado = nombreNorm.includes("bloquead") || estatus?.id === 7;
  const restringido = categoria === "excepcion";

  if (noAplica) {
    return {
      estadoVisual: null,
      etiquetaBackend: nombre || "No aplica",
      categoria,
      bloqueado,
      restringido,
      noAplica,
      finalizado,
      mapeoPendiente: true,
    };
  }
  if (
    finalizado ||
    nombreNorm === "finalizado" ||
    nombreNorm === "completado"
  ) {
    return {
      estadoVisual: "Finalizado",
      etiquetaBackend: nombre || "Finalizado",
      categoria,
      bloqueado,
      restringido,
      noAplica,
      finalizado: true,
      mapeoPendiente: false,
    };
  }
  if (categoria === "por_iniciar" || nombreNorm === "por iniciar") {
    return {
      estadoVisual: "Por iniciar",
      etiquetaBackend: nombre || "Por iniciar",
      categoria,
      bloqueado,
      restringido,
      noAplica,
      finalizado,
      mapeoPendiente: false,
    };
  }
  if (categoria === "en_proceso") {
    // Mapeo explícito solo cuando el nombre coincide con estados visuales conocidos.
    if (nombreNorm === "en proceso cliente") {
      return {
        estadoVisual: "En proceso cliente",
        etiquetaBackend: nombre,
        categoria,
        bloqueado,
        restringido,
        noAplica,
        finalizado,
        mapeoPendiente: false,
      };
    }
    if (nombreNorm === "proceso asesor" || nombreNorm === "en proceso asesor") {
      return {
        estadoVisual: "Proceso asesor",
        etiquetaBackend: nombre,
        categoria,
        bloqueado,
        restringido,
        noAplica,
        finalizado,
        mapeoPendiente: false,
      };
    }
    if (
      nombreNorm === "proceso instituto" ||
      nombreNorm === "en proceso instituto"
    ) {
      return {
        estadoVisual: "Proceso instituto",
        etiquetaBackend: nombre,
        categoria,
        bloqueado,
        restringido,
        noAplica,
        finalizado,
        mapeoPendiente: false,
      };
    }
    // Backend puede usar "En proceso" genérico (id 3) sin equivalencia UI verificable.
    return {
      estadoVisual: null,
      etiquetaBackend: nombre || "En proceso",
      categoria,
      bloqueado,
      restringido,
      noAplica,
      finalizado,
      mapeoPendiente: true,
    };
  }
  if (restringido) {
    return {
      estadoVisual: null,
      etiquetaBackend: nombre || "Restringido",
      categoria,
      bloqueado,
      restringido,
      noAplica,
      finalizado,
      mapeoPendiente: true,
    };
  }
  return {
    estadoVisual: null,
    etiquetaBackend: nombre || "Desconocido",
    categoria: categoria || "desconocido",
    bloqueado,
    restringido,
    noAplica,
    finalizado,
    mapeoPendiente: true,
  };
}

export function filtrarEtapasAplicables<
  T extends { estatus_tramite?: { categoria?: string } | null },
>(etapas: T[]): T[] {
  return etapas.filter((e) => !esEtapaNoAplicable(e.estatus_tramite));
}

export interface CompromisoUi {
  id: string;
  clienteId: string;
  clienteNombre: string | null;
  etapaNombre: string;
  numeroPaso: number;
  accion: string | null;
  fechaCompromiso: string | null;
  fechaCompromisoVisible: string | null;
  clasificacion: "vencido" | "hoy" | "proximo";
  estatus: EstadoUiMapeado;
}

export function adaptarCompromiso(
  compromiso: ProcesoFinalCompromisoApi,
): CompromisoUi {
  return {
    id: compromiso.etapa_tramite_id,
    clienteId: compromiso.cliente_id,
    clienteNombre: compromiso.cliente
      ? nombreCompletoPf(compromiso.cliente)
      : null,
    etapaNombre: compromiso.etapa.nombre,
    numeroPaso: compromiso.etapa.numero_paso,
    accion: compromiso.accion_a_realizar,
    fechaCompromiso: compromiso.fecha_compromiso,
    fechaCompromisoVisible: fechaIsoAVisible(compromiso.fecha_compromiso),
    clasificacion: compromiso.clasificacion,
    estatus: mapearEstadoEtapa(compromiso.estatus),
  };
}

export interface DocumentoUi {
  id: string;
  nombre: string;
  tipo: string;
  tipoId: number;
  creado: string | null;
  creadoVisible: string | null;
  etapaTramiteId: string | null;
  clienteId: string;
  nombreArchivoOriginal: string | null;
  mimeType: string | null;
  disponible: boolean;
  estatus: string | null;
  numeroReferencia: string | null;
  observaciones: string | null;
}

export function adaptarDocumento(
  doc:
    | ProcesoFinalDocumentoApi
    | (NonNullable<ProcesoFinalEtapaApi["documentos"]>[number] & {
        cliente_id?: string;
        etapa_tramite_id?: string | null;
      }),
): DocumentoUi {
  const d = doc as ProcesoFinalDocumentoApi;
  return {
    id: d.id,
    nombre:
      d.nombre_archivo_original ?? d.tipo_documento?.nombre ?? "Documento",
    tipo: d.tipo_documento?.nombre ?? "No disponible",
    tipoId: d.tipo_documento_id,
    creado: d.fecha_carga ?? null,
    creadoVisible: instanteAVisibleCancun(d.fecha_carga),
    etapaTramiteId: d.etapa_tramite_id ?? d.fase?.id ?? null,
    clienteId: d.cliente_id ?? "",
    nombreArchivoOriginal: d.nombre_archivo_original ?? null,
    mimeType: d.mime_type ?? null,
    disponible:
      d.archivo?.disponible ??
      !(d as { eliminado_en?: string | null }).eliminado_en,
    estatus: d.estatus ?? null,
    numeroReferencia: d.numero_referencia ?? null,
    observaciones: d.observaciones ?? null,
  };
}

export interface ClienteListadoUi {
  id: string;
  nombre: string;
  fechaIngreso: string | null;
  fechaIngresoVisible: string | null;
  ultimaActualizacion: string | null;
  ultimaActualizacionVisible: string | null;
  estado: ProcesoFinalClienteCardApi["estado"];
  etapasAplicables: number;
  etapasCompletadas: number;
  avancePorcentaje: number | null;
  proximoCompromiso: string | null;
  proximoCompromisoVisible: string | null;
  fasesActivas: {
    id: FaseId;
    nombre: string;
    estatus: string;
  }[];
}

export function adaptarClienteListado(
  cliente: ProcesoFinalClienteCardApi,
): ClienteListadoUi {
  return {
    id: cliente.cliente_id,
    nombre: cliente.nombre,
    fechaIngreso: cliente.fecha_ingreso,
    fechaIngresoVisible: fechaIsoAVisible(cliente.fecha_ingreso),
    ultimaActualizacion: cliente.ultima_actualizacion ?? null,
    ultimaActualizacionVisible: instanteAVisibleCancun(cliente.ultima_actualizacion),
    estado: cliente.estado,
    etapasAplicables: cliente.etapas_aplicables,
    etapasCompletadas: cliente.etapas_completadas,
    avancePorcentaje: cliente.avance_porcentaje,
    proximoCompromiso: cliente.proximo_compromiso,
    proximoCompromisoVisible: fechaIsoAVisible(cliente.proximo_compromiso),
    fasesActivas: cliente.fases_activas.flatMap((fase) => {
      const id = faseIdPorNumeroPaso(fase.numero_paso);

      if (!id) return [];

      return [
        {
          id,
          nombre: fase.nombre,
          estatus: fase.estatus,
        },
      ];
    }),
  };
}

export interface EtapaUi {
  id: string;
  clienteId: string;
  numeroPaso: number;
  faseId: FaseId | null;
  nombre: string;
  estatus: EstadoUiMapeado;
  estatusId: number;
  avancePorcentaje: number;
  accion: string | null;
  fechaCompromiso: string | null;
  fechaCompromisoVisible: string | null;
  fechaCompletada: string | null;
  motivoRechazo: string | null;
  documentos: DocumentoUi[];
  datosInstitucionales:
    | ProcesoFinalEtapaApi["pension_final_datos_tramite"]
    | null;
}

export function adaptarEtapa(etapa: ProcesoFinalEtapaApi): EtapaUi {
  return {
    id: etapa.id,
    clienteId: etapa.cliente_id,
    numeroPaso: etapa.etapas_proceso.numero_paso,
    faseId: faseIdPorNumeroPaso(etapa.etapas_proceso.numero_paso),
    nombre: etapa.etapas_proceso.nombre,
    estatus: mapearEstadoEtapa(etapa.estatus_tramite),
    estatusId: etapa.estatus_id,
    avancePorcentaje: etapa.avance_porcentaje,
    accion: etapa.accion_a_realizar,
    fechaCompromiso: etapa.fecha_compromiso,
    fechaCompromisoVisible: fechaIsoAVisible(etapa.fecha_compromiso),
    fechaCompletada: etapa.fecha_completada,
    motivoRechazo: etapa.motivo_rechazo,
    documentos: (etapa.documentos ?? []).map((d) =>
      adaptarDocumento({
        ...d,
        cliente_id: etapa.cliente_id,
        etapa_tramite_id: etapa.id,
        tipo_documento: d.tipo_documento,
      } as ProcesoFinalDocumentoApi),
    ),
    datosInstitucionales: etapa.pension_final_datos_tramite ?? null,
  };
}

export interface ClienteDetalleUi {
  id: string;
  nombre: string;
  afore: string | null;
  regimen: string | null;
  fasesActivas: FaseId[];
  etapas: EtapaUi[];
  compromisos: CompromisoUi[];
}

export function adaptarClienteDetalle(
  cliente: ProcesoFinalClienteDetalleApi,
): ClienteDetalleUi {
  return {
    id: cliente.id,
    nombre: nombreCompletoPf(cliente),
    afore: cliente.afore?.nombre ?? null,
    regimen: cliente.regimen_principal?.nombre ?? null,

    fasesActivas: (cliente.fases_activas ?? [])
      .filter(
        (fase) =>
          fase.numero_paso >= 8 &&
          fase.numero_paso <= 10,
      )
      .map((fase) => faseIdPorNumeroPaso(fase.numero_paso))
      .filter((id): id is FaseId => id != null),

    etapas: (cliente.etapas ?? []).map(adaptarEtapa),
    compromisos: (cliente.compromisos ?? []).map(adaptarCompromiso),
  };
}

const DESCRIPCION_FASE: Record<FaseId, string> = {
  imss: "Revisión de historial",
  afore: "Consolidación de cuentas individuales",
  sar92: "Recuperación de recursos del SAR 92",
  solicitud: "Trámite formal ante la institución",
  negativa: "Seguimiento de la respuesta negativa de la institución y definición de la ruta a seguir",
  juicio: "Seguimiento del juicio para la resolución del caso de pensión",
};

const NOMBRE_FASE: Record<FaseId, string> = {
  imss: "IMSS-ISSSTE",
  afore: "Unificación de afore",
  sar92: "SAR 92",
  solicitud: "Solicitud de Pensión",
  negativa: "Negativa de Pensión",
  juicio: "Juicio Final",
};

function estadoFaseDesdeUi(estatus: EstadoUiMapeado): EstadoFase {
  if (estatus.estadoVisual) return estatus.estadoVisual;
  const cat = normalizarTexto(estatus.categoria);
  if (cat === "completado") return "Finalizado";
  if (cat === "por_iniciar" || cat === "no_aplica") return "Por iniciar";
  // Fallback conservador para estados en_proceso/excepcion sin mapeo visual exacto.
  return "Proceso asesor";
}

function documentoFinalDesdeUi(doc: DocumentoUi): DocumentoFinal {
  return {
    id: doc.id,
    nombre: doc.nombre,
    tipo: doc.tipo,
    creado: doc.creadoVisible ?? "No disponible",
  };
}

export function adaptarEtapaAFaseFinal(etapa: EtapaUi): FaseFinal | null {
  if (!etapa.faseId) return null;

  return {
    id: etapa.faseId,
    etapaTramiteId: etapa.id,
    nombre: etapa.nombre || NOMBRE_FASE[etapa.faseId],
    descripcion: DESCRIPCION_FASE[etapa.faseId],
    estado: estadoFaseDesdeUi(etapa.estatus),
    estatusId: etapa.estatusId,
    estatusNombre: etapa.estatus.etiquetaBackend,
    avancePorcentaje: etapa.avancePorcentaje,
    motivoRechazo: etapa.motivoRechazo ?? null,
    accion: etapa.accion ?? "",
    compromiso: fechaIsoACivil(etapa.fechaCompromiso) ?? "",
    documentos: (etapa.documentos ?? []).map(documentoFinalDesdeUi),
  };
}

export interface ClientePersonaApiMin {
  id: string;
  nombre: string;
  apellido_paterno: string;
  apellido_materno?: string | null;
  telefono?: string | null;
  correo_electronico?: string | null;
  domicilio?: string | null;
  fecha_nacimiento?: string | null;
  fecha_ingreso?: string | null;
  objetivo_cliente?: string | null;
  nss?: string | null;
  curp?: string | null;
  rfc?: string | null;
  subdelegacion_imss_probable?: string | null;
  ine?: string | null;
  afore?: { nombre?: string | null } | null;
  afore_id?: number | null;
  asesor_id?: string | null;
  fecha_primer_alta_imss?: string | null;
  fecha_ultima_baja?: string | null;
  fecha_vencimiento_conservacion_derechos?: string | null;
  semanas_a_recuperar?: number | null;
  semanas_efectivas_pension?: number | null;
  semanas_imss_reconocidas?: number | null;
}

export interface DatosInstitucionalesPfMin {
  regimen: { nombre: string | null } | null;
  primer_alta_imss: string | null;
  ultima_baja_laboral: { fecha: string | null; ultimo_patron: string | null } | null;
  conservacion_derechos: { fecha_vencimiento: string | null } | null;
  cita_imss: { subdelegacion: string | null; fecha: string | null } | null;
  semanas: {
    a_recuperar: number | null;
    efectivas_pension: number | null;
    imss_reconocidas: number | null;
  } | null;
}

export interface HistorialLaboralPfMin {
  ultimo_patron: string | null;
}

const OBJETIVO_CLIENTE_LABEL: Record<string, string> = {
  pensionarse_asap: "Pensionarse lo antes posible",
  mejorar_monto_pension: "Mejorar monto de pensión",
  negativa_pension: "Negativa de pensión",
};

export function adaptarClienteFinalDetalle(params: {
  clientePersona: ClientePersonaApiMin | null;
  detalle: ClienteDetalleUi;
  objetivosNombres: string[];
  datosInstitucionales?: DatosInstitucionalesPfMin | null;
  historialLaboral?: HistorialLaboralPfMin | null;
  asesorNombre?: string | null;
}): ClienteFinal {
  const { clientePersona, detalle, objetivosNombres, datosInstitucionales, historialLaboral, asesorNombre } = params;
  const nombre = clientePersona
    ? nombreCompletoPf({
        nombre: clientePersona.nombre,
        apellido_paterno: clientePersona.apellido_paterno,
        apellido_materno: clientePersona.apellido_materno ?? null,
      })
    : detalle.nombre;

  const etapasPf = detalle.etapas
    .filter((e) => e.numeroPaso >= 8 && e.numeroPaso <= 14)
    .slice()
    .sort((a, b) => a.numeroPaso - b.numeroPaso);

  const fasesActivas = detalle.fasesActivas;

// Etapas asignadas: F8–F10 solo si la fase está activa; F11–F14 salvo «No aplica».
const etapasAsignadas = etapasPf.filter((e) => {
    if (e.numeroPaso >= 8 && e.numeroPaso <= 10) {
      return (
        !!e.faseId &&
        fasesActivas.includes(e.faseId)
      );
    }

    return !e.estatus.noAplica;
  });

const fases = etapasAsignadas
  .map(adaptarEtapaAFaseFinal)
  .filter((f): f is FaseFinal => !!f);

  // Objetivo principal: usar objetivo del cliente (F0) como fuente; si no existe, caer a primer objetivo específico.
  const objetivo = clientePersona?.objetivo_cliente
    ? (OBJETIVO_CLIENTE_LABEL[clientePersona.objetivo_cliente] ?? clientePersona.objetivo_cliente)
    : (objetivosNombres[0] ?? "");

  const whatsappDigitos = (clientePersona?.telefono ?? "").replace(/\D/g, "");

  return {
    id: detalle.id,
    nombre,
    asesor: asesorNombre?.trim() || "No disponible",
    whatsapp: whatsappDigitos,
    ingreso: fechaIsoAVisible(clientePersona?.fecha_ingreso) ?? "",
    actualizado: fechaIsoAVisible(
      detalle.etapas
        .map((e) =>
          e.fechaCompletada
            ? instanteACivilCancun(e.fechaCompletada)
            : fechaIsoACivil(e.fechaCompromiso),
        )
        .filter((v) => !!v)
        .sort()
        .at(-1),
    ) ?? "",
    estado: "Por iniciar",
    fasesActivas,
    telefono: clientePersona?.telefono ?? "",
    correo: clientePersona?.correo_electronico ?? "",
    direccion: clientePersona?.domicilio ?? "",
    nacimiento: fechaIsoAVisible(clientePersona?.fecha_nacimiento) ?? "",
    nacimientoIso: fechaIsoACivil(clientePersona?.fecha_nacimiento) ?? "",
    objetivo,
    etapasActuales: etapasAsignadas.map((e) => ({
      numero_paso: e.numeroPaso,
      nombre: e.nombre,
      estado: e.estatus.etiquetaBackend || e.estatus.estadoVisual || "No disponible",
    })),
    afores: detalle.afore ?? clientePersona?.afore?.nombre ?? "",
    nss: clientePersona?.nss ?? "",
    curp: clientePersona?.curp ?? "",
    rfc: clientePersona?.rfc ?? "",
    subdelegacion: clientePersona?.subdelegacion_imss_probable ?? datosInstitucionales?.cita_imss?.subdelegacion ?? "",
    identificacion: clientePersona?.ine ?? "",
    regimen: datosInstitucionales?.regimen?.nombre ?? detalle.regimen ?? "",
    primerAltaImss: fechaIsoAVisible(clientePersona?.fecha_primer_alta_imss ?? datosInstitucionales?.primer_alta_imss) ?? "",
    ultimaBajaLaboral: fechaIsoAVisible(clientePersona?.fecha_ultima_baja ?? datosInstitucionales?.ultima_baja_laboral?.fecha) ?? "",
    ultimoPatron: datosInstitucionales?.ultima_baja_laboral?.ultimo_patron ?? historialLaboral?.ultimo_patron ?? "",
    vencimientoConservacion: fechaIsoAVisible(clientePersona?.fecha_vencimiento_conservacion_derechos ?? datosInstitucionales?.conservacion_derechos?.fecha_vencimiento) ?? "",
    citaSubdelegacion: datosInstitucionales?.cita_imss?.subdelegacion ?? clientePersona?.subdelegacion_imss_probable ?? "",
    semanasRecuperar: datosInstitucionales?.semanas?.a_recuperar ?? clientePersona?.semanas_a_recuperar ?? null,
    semanasEfectivas: datosInstitucionales?.semanas?.efectivas_pension ?? clientePersona?.semanas_efectivas_pension ?? null,
    semanasReconocidas: datosInstitucionales?.semanas?.imss_reconocidas ?? clientePersona?.semanas_imss_reconocidas ?? null,
    fases,
  };
}
export function adaptarIndicadores(indicadores: ProcesoFinalIndicadoresApi) {
  return {
    etapasPorIniciar: indicadores.etapas_por_iniciar,
etapasEnProceso: indicadores.etapas_en_proceso,
    etapasFinalizadas: indicadores.etapas_finalizadas,
    etapasRestringidas: indicadores.etapas_restringidas,
    etapasConAccionesVencidas: indicadores.etapas_con_acciones_vencidas,
    clientesConCompromisosProgramados:
      indicadores.clientes_con_compromisos_programados,
  };
}

export function construirQueryClientes(params: {
  page?: number;
  limit?: number;
  q?: string;
  etapa_paso?: number;
  estatus_id?: number;
  orden?: "nombre" | "compromiso" | "recientes" | "antiguos";
}) {
  const query: Record<string, string | number> = {};
  if (params.page !== undefined) query.page = params.page;
  if (params.limit !== undefined) query.limit = params.limit;
  const q = params.q?.trim();
  if (q) query.q = q;
  if (params.etapa_paso !== undefined) query.etapa_paso = params.etapa_paso;
  if (params.estatus_id !== undefined) query.estatus_id = params.estatus_id;
  if (params.orden) query.orden = params.orden;
  return query;
}

export function construirFormDataDocumento(input: {
  file?: File | null;
  tipo_documento_id?: number;
  etapa_tramite_id?: string;
  cliente_id?: string;
}): FormData {
  const form = new FormData();

  if (input.file) {
    form.append("archivo", input.file);
  }

  if (input.tipo_documento_id !== undefined) {
    form.append(
      "tipo_documento_id",
      String(input.tipo_documento_id),
    );
  }

  if (input.etapa_tramite_id !== undefined) {
    form.append("etapa_tramite_id", input.etapa_tramite_id);
  }

  if (input.cliente_id !== undefined) {
    form.append("cliente_id", input.cliente_id);
  }

  return form;
}

function decimalANumero(
  valor: string | number | null | undefined,
): number | null {
  if (valor === null || valor === undefined || valor === "") return null;
  if (typeof valor === "number") return Number.isFinite(valor) ? valor : null;
  const n = Number(valor);
  return Number.isFinite(n) ? n : null;
}

function mapearEstadoFinanciero(
  estado: string | null | undefined,
): EstadoFinancieroCobranza {
  switch (normalizarTexto(estado)) {
    case "pagado":
      return "Pagado";
    case "con_saldo_pendiente":
      return "Con saldo pendiente";
    case "sin_contratos":
    case "sin_pagos_registrados":
    case "no_determinable":
      return "Sin información";
    default:
      return "Sin información";
  }
}

function mapearEstadoContrato(
  nombre: string | null | undefined,
  totalContratado: string | null,
  tieneSobrepago: boolean,
): EstadoContratoCobranza {
  if (tieneSobrepago) return "Pagado";
  const n = normalizarTexto(nombre);
  if (n.includes("cancel")) return "Cancelado";
  if (n.includes("pagad")) return "Pagado";
  if (n.includes("cobran")) return "En cobranza";
  if (n.includes("activ")) return "Activo";
  if (totalContratado === null) return "Sin total definido";
  return "Activo";
}

function mapearEstadoPago(
  nombre: string | null | undefined,
): EstadoPagoCobranza {
  const n = normalizarTexto(nombre);
  if (n === "validado") return "Validado";
  if (n.includes("revision")) return "Pendiente de revisión financiera";
  if (n.includes("autoriz")) return "Pendiente de autorización";
  if (n.includes("observ")) return "Observado";
  if (n.includes("rechaz")) return "Rechazado";
  if (n.includes("cancel")) return "Cancelado";
  // Sin correspondencia exacta verificada: conservar como pendiente de revisión para no inventar estados UI.
  return "Pendiente de revisión financiera";
}

export function adaptarContratoCobranza(
  contrato: ProcesoFinalCobranzaContratoApi,
): ContratoCobranza {
  return {
    id: contrato.contrato_id,
    folio: contrato.folio ?? "Sin folio",
    servicio: contrato.servicio?.nombre ?? "Servicio no disponible",
    estado: mapearEstadoContrato(
      contrato.estado_contrato?.nombre,
      contrato.total_contratado,
      contrato.tiene_sobrepago,
    ),
    fecha_contrato:
      fechaIsoAVisible(contrato.fecha_contrato) ?? "No disponible",
    fecha_estimada_termino: fechaIsoAVisible(contrato.fecha_termino_estimada),
    importe_contratado: decimalANumero(contrato.total_contratado),
    total_pagado: decimalANumero(contrato.total_pagado) ?? 0,
    saldo_pendiente: decimalANumero(contrato.saldo_pendiente),
    porcentaje_cobranza: contrato.porcentaje_cobranza,
    tiene_sobrepago: contrato.tiene_sobrepago,
    monto_contratado_evaluable: contrato.monto_contratado_evaluable,
  };
}

export function adaptarPagoCobranza(
  pago: ProcesoFinalCobranzaPagoApi,
): PagoCobranza {
  return {
    id: pago.id,
    fecha_pago:
      fechaIsoAVisible(pago.fecha_pago) ??
      instanteAVisibleCancun(pago.fecha_registro) ??
      "No disponible",
    contrato_folio: pago.contrato?.folio ?? "Sin folio",
    monto: decimalANumero(pago.monto) ?? 0,
    forma_pago: pago.forma_pago?.nombre ?? "No disponible",
    referencia: pago.referencia_pago ?? "",
    folio_recibo: pago.folio_recibo ?? "",
    estado: mapearEstadoPago(pago.estado_pago?.nombre),
    contabiliza_para_cobranza: pago.contabiliza_para_cobranza,
  };
}

export function adaptarResumenCobranza(
  cobranza: ProcesoFinalCobranzaApi,
): ResumenFinancieroCobranza {
  const r = cobranza.resumen_financiero;
  const estado = mapearEstadoFinanciero(r.estado_financiero);
  // Preservar sobrepago visible si algún contrato lo marca, sin recalcular importes.
  const tieneSobrepago = cobranza.contratos.some((c) => c.tiene_sobrepago);
  return {
    total_contratado: decimalANumero(r.total_contratado),
    total_pagado: decimalANumero(r.total_pagado) ?? 0,
    saldo_pendiente: decimalANumero(r.saldo_pendiente),
    porcentaje_cobranza: r.porcentaje_cobranza,
    estado_financiero:
      tieneSobrepago && estado === "Pagado" ? "Con sobrepago" : estado,
    ultimo_pago: fechaIsoAVisible(r.ultimo_pago),
    numero_contratos: r.numero_contratos,
    numero_contratos_con_total_definido: r.numero_contratos_con_total_definido,
    numero_contratos_sin_total_definido: r.numero_contratos_sin_total_definido,
    numero_pagos: r.numero_pagos,
    numero_pagos_contabilizados: r.numero_pagos_contabilizados,
  };
}

export function adaptarCobranza(
  cobranza: ProcesoFinalCobranzaApi,
): CobranzaFinalMock {
  return {
    etapa: "Cobranza Final",
    identificacion_cobranza_final: {
      cliente_id: cobranza.etapa.cliente_id,
      nombre_cliente: "No disponible", // el endpoint de cobranza no devuelve nombre; se conserva placeholder explícito sin inventar
    },
    alcance: cobranza.alcance,
    limitacion: cobranza.limitacion,
    limitaciones: cobranza.limitaciones ?? [],
    resumen_financiero: adaptarResumenCobranza(cobranza),
    contratos: (cobranza.contratos ?? []).map(adaptarContratoCobranza),
    pagos: (cobranza.pagos ?? []).map(adaptarPagoCobranza),
    reglas_calculo: {
      solo_pagos_validados: true,
      porcentaje_base:
        cobranza.reglas_calculo?.porcentaje_cobranza ??
        "total_pagado_confirmado / total_contratado",
      manejo_sobrepago:
        cobranza.reglas_calculo?.saldo_pendiente ??
        "Se muestra como estado especial; no se ajusta automáticamente.",
    },
  };
}

export function obtenerTiposDocumentoCatalogo(
  catalogo: TipoDocumentoCatalogoApi[],
) {
  return [...catalogo].sort((a, b) => a.id - b.id);
}

export function construirRutasProcesoFinal() {
  return {
    clientes: () => `${PROCESO_FINAL_BASE}/clientes`,
    indicadores: () => `${PROCESO_FINAL_BASE}/indicadores`,
    compromisos: () => `${PROCESO_FINAL_BASE}/compromisos`,
    cliente: (clienteId: string) =>
      `${PROCESO_FINAL_BASE}/clientes/${encodeURIComponent(clienteId)}`,
    compromisosCliente: (clienteId: string) =>
      `${PROCESO_FINAL_BASE}/clientes/${encodeURIComponent(clienteId)}/compromisos`,
    cobranzaFinal: (clienteId: string) =>
      `${PROCESO_FINAL_BASE}/clientes/${encodeURIComponent(clienteId)}/cobranza-final`,
    etapa: (clienteId: string, etapaTramiteId: string) =>
      `${PROCESO_FINAL_BASE}/clientes/${encodeURIComponent(clienteId)}/etapas/${encodeURIComponent(etapaTramiteId)}`,
    etapaDocumentos: (clienteId: string, etapaTramiteId: string) =>
      `${PROCESO_FINAL_BASE}/clientes/${encodeURIComponent(clienteId)}/etapas/${encodeURIComponent(etapaTramiteId)}/documentos`,
    etapaDatosInstitucionales: (clienteId: string, etapaTramiteId: string) =>
      `${PROCESO_FINAL_BASE}/clientes/${encodeURIComponent(clienteId)}/etapas/${encodeURIComponent(etapaTramiteId)}/datos-institucionales`,
    documentos: () => `${PROCESO_FINAL_BASE}/documentos`,
    documento: (documentoId: string) =>
      `${PROCESO_FINAL_BASE}/documentos/${encodeURIComponent(documentoId)}`,
    documentoVisualizar: (documentoId: string) =>
      `${PROCESO_FINAL_BASE}/documentos/${encodeURIComponent(documentoId)}/visualizar`,
    documentoDescargar: (documentoId: string) =>
      `${PROCESO_FINAL_BASE}/documentos/${encodeURIComponent(documentoId)}/descargar`,
  };
}
