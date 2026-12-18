import type {
  AsignacionAuxiliarGestion,
  EnvioDocumentoClienteGestion,
  EstatusTareaAuxiliar,
  TareaAuxiliarGestion,
  UsuarioAuxiliarGestion,
} from "~/types/gestion-auxiliar-api";
import type {
  AccionTareaAuxiliar,
  AuxiliarResumen,
  ClienteAuxiliarAsignado,
  DocumentoEnvioAuxiliar,
  EstadoDocumentoAuxiliar,
  FaseAuxiliar,
} from "~/types/gestion-auxiliar";
import { ApiError } from "~/utils/api-error";

const ESTADOS_TAREA_PENDIENTE: EstatusTareaAuxiliar[] = [
  "pendiente",
  "en_proceso",
  "en_revision",
  "correcciones",
];

export function nombreCompleto(
  persona:
    | {
        nombre?: string | null;
        apellido_paterno?: string | null;
        apellido_materno?: string | null;
      }
    | null
    | undefined,
): string {
  return [persona?.nombre, persona?.apellido_paterno, persona?.apellido_materno]
    .filter(
      (parte): parte is string =>
        typeof parte === "string" && parte.trim().length > 0,
    )
    .join(" ")
    .trim();
}

export function iniciales(nombre: string): string {
  const partes = nombre.trim().split(/\s+/).filter(Boolean);
  if (partes.length === 0) return "?";
  const primera = partes[0]?.[0] ?? "";
  const segunda = partes.length > 1 ? (partes[1]?.[0] ?? "") : "";
  return `${primera}${segunda}`.toUpperCase();
}

export function esTareaPendienteAuxiliar(
  estatus: EstatusTareaAuxiliar | string | null | undefined,
): boolean {
  return !!estatus && (ESTADOS_TAREA_PENDIENTE as string[]).includes(estatus);
}

export function contarAsignacionesActivas(
  asignaciones: AsignacionAuxiliarGestion[],
  auxiliarId: string,
): number {
  const clientes = new Set<string>();
  for (const asignacion of asignaciones) {
    if (asignacion.auxiliar_id === auxiliarId && asignacion.activo)
      clientes.add(asignacion.cliente_id);
  }
  return clientes.size;
}

export function contarTareasPendientes(
  tareas: TareaAuxiliarGestion[],
  auxiliarId: string,
): number {
  return tareas.filter(
    (tarea) =>
      tarea.auxiliar_id === auxiliarId &&
      esTareaPendienteAuxiliar(tarea.estatus),
  ).length;
}

export function estaVinculado(
  asignaciones: AsignacionAuxiliarGestion[],
  auxiliarId: string,
): boolean {
  return asignaciones.some(
    (asignacion) => asignacion.auxiliar_id === auxiliarId,
  );
}

// Une los auxiliares activos con los que solo aparecen en asignaciones históricas, para no
// ocultar registros desactivados. Los conteos salen de las asignaciones y tareas autorizadas.
export function resumirAuxiliares(
  usuarios: UsuarioAuxiliarGestion[],
  asignaciones: AsignacionAuxiliarGestion[],
  tareas: TareaAuxiliarGestion[],
): AuxiliarResumen[] {
  const base = new Map<
    string,
    { id: string; nombre: string; correo: string | null; activo: boolean }
  >();
  for (const usuario of usuarios) {
    base.set(usuario.id, {
      id: usuario.id,
      nombre: nombreCompleto(usuario) || "Auxiliar sin nombre",
      correo: usuario.correo_electronico,
      activo: true,
    });
  }
  for (const asignacion of asignaciones) {
    const auxiliar = asignacion.usuario_auxiliar;
    if (!auxiliar || base.has(auxiliar.id)) continue;
    base.set(auxiliar.id, {
      id: auxiliar.id,
      nombre: nombreCompleto(auxiliar) || "Auxiliar sin nombre",
      correo: auxiliar.correo_electronico,
      // Solo se conoce el dato de una asignación histórica; el rol activo no se puede afirmar.
      activo: false,
    });
  }
  return [...base.values()]
    .map((auxiliar) => ({
      ...auxiliar,
      iniciales: iniciales(auxiliar.nombre),
      clientes: contarAsignacionesActivas(asignaciones, auxiliar.id),
      tareasPendientes: contarTareasPendientes(tareas, auxiliar.id),
      vinculado: estaVinculado(asignaciones, auxiliar.id),
    }))
    .sort((a, b) =>
      a.nombre.localeCompare(b.nombre, "es", { sensitivity: "base" }),
    );
}

export function clientesDeAuxiliar(
  asignaciones: AsignacionAuxiliarGestion[],
  auxiliarId: string,
  incluirInactivos = true,
): ClienteAuxiliarAsignado[] {
  const vistos = new Set<string>();
  return asignaciones
    .filter(
      (asignacion) =>
        asignacion.auxiliar_id === auxiliarId &&
        (incluirInactivos || asignacion.activo),
    )
    .flatMap((asignacion) => {
      if (vistos.has(asignacion.cliente_id)) return [];
      vistos.add(asignacion.cliente_id);
      const cliente = asignacion.clientes;
      return [
        {
          asignacionId: asignacion.id,
          clienteId: asignacion.cliente_id,
          nombre: nombreCompleto(cliente) || "Cliente sin nombre",
          activo: asignacion.activo,
          fechaAutorizacion: asignacion.fecha_autorizacion,
          fechaIngreso: cliente.fecha_ingreso,
          afore: cliente.afore?.nombre ?? null,
        },
      ];
    })
    .sort((a, b) =>
      a.nombre.localeCompare(b.nombre, "es", { sensitivity: "base" }),
    );
}

// Reglas de transición reales del backend: el auxiliar solo inicia o envía a revisión;
// el asesor solo corrige, valida o cancela.
export function accionesTarea(
  rol: string | null | undefined,
  estatus: EstatusTareaAuxiliar | string | null | undefined,
): AccionTareaAuxiliar[] {
  if (!estatus) return [];
  if (rol === "auxiliar administrativo") {
    if (estatus === "pendiente" || estatus === "correcciones") {
      return [
        {
          accion: "iniciar",
          etiqueta: "Iniciar tarea",
          nuevoEstatus: "en_proceso",
          color: "primary",
        },
      ];
    }
    if (estatus === "en_proceso") {
      return [
        {
          accion: "enviar_revision",
          etiqueta: "Enviar a revisión",
          nuevoEstatus: "en_revision",
          color: "primary",
        },
      ];
    }
    return [];
  }
  if (rol === "asesor") {
    if (estatus === "validada" || estatus === "cancelada") return [];
    const acciones: AccionTareaAuxiliar[] = [];
    if (estatus === "en_revision") {
      acciones.push({
        accion: "correcciones",
        etiqueta: "Solicitar correcciones",
        nuevoEstatus: "correcciones",
        color: "warning",
      });
      acciones.push({
        accion: "validar",
        etiqueta: "Validar tarea",
        nuevoEstatus: "validada",
        color: "success",
      });
    }
    acciones.push({
      accion: "cancelar",
      etiqueta: "Cancelar",
      nuevoEstatus: "cancelada",
      color: "error",
    });
    return acciones;
  }
  return [];
}

export function estadoDocumento(
  envio: EnvioDocumentoClienteGestion,
): EstadoDocumentoAuxiliar {
  const estatus =
    envio.estatus_envio_documento?.nombre?.trim().toLocaleLowerCase("es") ?? "";

  if (estatus === "cancelado") return "cerrado";
  if (estatus === "validado") return "validado";
  if (estatus === "no validado") return "no_validado";

  const version = envio.versiones_documento?.[0];

  if (version?.resultado === "validado") return "validado";
  if (version?.resultado === "no_validado") return "no_validado";
  if (envio.estatus_envio_documento?.es_final) return "cerrado";

  return "pendiente";
}

export function etiquetaEstadoDocumento(
  estado: EstadoDocumentoAuxiliar,
): string {
  return {
    pendiente: "Pendiente",
    validado: "Validado",
    no_validado: "No validado",
    cerrado: "Finalizado",
  }[estado];
}

export function colorEstadoDocumento(
  estado: EstadoDocumentoAuxiliar,
): "warning" | "success" | "error" | "neutral" {
  return {
    pendiente: "warning",
    validado: "success",
    no_validado: "error",
    cerrado: "neutral",
  }[estado] as "warning" | "success" | "error" | "neutral";
}

const ETIQUETAS_ESTATUS_TAREA: Record<EstatusTareaAuxiliar, string> = {
  pendiente: "Pendiente",
  en_proceso: "En proceso",
  en_revision: "En revisión",
  correcciones: "Correcciones",
  validada: "Validada",
  cancelada: "Cancelada",
};

export function etiquetaEstatusTarea(
  estatus: EstatusTareaAuxiliar | string | null | undefined,
): string {
  if (!estatus) return "Sin estado";
  return ETIQUETAS_ESTATUS_TAREA[estatus as EstatusTareaAuxiliar] ?? estatus;
}

export function colorEstatusTarea(
  estatus: EstatusTareaAuxiliar | string | null | undefined,
): "neutral" | "info" | "warning" | "success" | "error" {
  if (estatus === "en_proceso") return "info";
  if (estatus === "en_revision" || estatus === "correcciones") return "warning";
  if (estatus === "validada") return "success";
  if (estatus === "cancelada") return "error";
  return "neutral";
}

export function puedeRevisarDocumento(
  rol: string | null | undefined,
  estado: EstadoDocumentoAuxiliar,
): boolean {
  return rol === "asesor" && estado === "pendiente";
}

// Traduce el error del backend a un mensaje accionable. Nunca se convierte un 401/403/404/409
// en una lista vacía ni en un falso éxito.
export function mensajeErrorOperacion(error: unknown): string {
  const status = error instanceof ApiError ? error.status : 0;
  const mensaje = error instanceof Error ? error.message.trim() : "";

  if (status === 401)
    return "La sesión de Gestión venció. Inicia sesión de nuevo.";

  if (status === 403) return "No tienes permiso para realizar esta acción.";

  if (status === 404)
    return "El registro ya no está disponible. Actualiza la lista e inténtalo de nuevo.";

  if (status === 409) {
    if (
      mensaje
        .toLowerCase()
        .includes(
          "el documento vigente de este tipo está confirmado o referenciado",
        )
    ) {
      return "El cliente ya cuenta con un documento vigente de este tipo. Solo se permite un documento y el existente no puede reemplazarse.";
    }

    return "La operación no está permitida en el estado actual. Actualiza la lista e inténtalo de nuevo.";
  }

  if (status === 429)
    return "Se alcanzó el límite de solicitudes. Espera un momento antes de reintentar.";

  if (status === 0 && error instanceof ApiError)
    return "No se pudo conectar con el servidor de Gestión.";

  return mensaje || "No se pudo completar la operación. Inténtalo de nuevo.";
}

interface OpcionesDocumentos {
  asignaciones: AsignacionAuxiliarGestion[];
  tareas: TareaAuxiliarGestion[];
  fasesPorCliente: Record<string, FaseAuxiliar[]>;
  // Solo se conservan los envíos del auxiliar que se está consultando.
  auxiliarId?: string | null;
}

// Consolida envíos con y sin tarea de todos los clientes del auxiliar. Deduplica por id porque
// una misma respuesta podría repetirse si un cliente aparece en más de una asignación histórica.
export function consolidarDocumentos(
  envios: EnvioDocumentoClienteGestion[],
  opciones: OpcionesDocumentos,
): DocumentoEnvioAuxiliar[] {
  const clientes = new Map<string, string>();
  for (const asignacion of opciones.asignaciones) {
    clientes.set(
      asignacion.cliente_id,
      nombreCompleto(asignacion.clientes) || "Cliente sin nombre",
    );
  }
  const tareas = new Map(opciones.tareas.map((tarea) => [tarea.id, tarea]));
  const fases = new Map<string, string>();
  for (const [clienteId, etapas] of Object.entries(opciones.fasesPorCliente)) {
    for (const etapa of etapas)
      fases.set(`${clienteId}:${etapa.id}`, etapa.nombre);
  }

  const vistos = new Set<string>();
  const resultado: DocumentoEnvioAuxiliar[] = [];
  for (const envio of envios) {
    if (vistos.has(envio.id)) continue;
    const version = envio.versiones_documento?.[0] ?? null;
    // El envío lo crea quien sube el archivo; se compara también la versión por si el registro
    // fue creado por otro usuario y la carga corresponde al auxiliar consultado.
    if (
      opciones.auxiliarId &&
      envio.creado_por !== opciones.auxiliarId &&
      version?.subido_por !== opciones.auxiliarId
    )
      continue;
    vistos.add(envio.id);
    const tarea = envio.tarea_id ? (tareas.get(envio.tarea_id) ?? null) : null;
    const fase = tarea?.etapa_tramite_id
      ? (fases.get(`${envio.cliente_id}:${tarea.etapa_tramite_id}`) ?? null)
      : null;
    const observaciones = version?.comentario?.trim() || "Sin descripción";
    resultado.push({
      id: envio.id,
      clienteId: envio.cliente_id,
      clienteNombre: clientes.get(envio.cliente_id) ?? "Cliente sin nombre",
      titulo: envio.titulo,
      tipoDocumento: envio.tipo_documento?.nombre ?? "No disponible",
      nombreArchivo: version?.nombre_archivo_original || envio.titulo,
      descripcion: tarea?.instrucciones?.trim() || "Sin descripción",
      fase,
      observaciones,
      estatusNombre: envio.estatus_envio_documento?.nombre ?? "Pendiente",
      estado: estadoDocumento(envio),
      resultado: version?.resultado ?? null,
      esFinal: envio.estatus_envio_documento?.es_final ?? false,
      actualizadoEn: envio.actualizado_en,
      versionId: version?.id ?? null,
      creadoPor: envio.creado_por,
      tareaId: envio.tarea_id,
    });
  }
  return resultado.sort(
    (a, b) =>
      new Date(b.actualizadoEn).getTime() - new Date(a.actualizadoEn).getTime(),
  );
}
