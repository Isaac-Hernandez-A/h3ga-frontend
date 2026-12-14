// GET /gestion/documental/clientes/:clienteId/expediente
export interface ExpedienteGestion {
  id: string
  nombre: string
  apellido_paterno: string
  apellido_materno: string | null
  asesor_id: string | null
  fechas_institucionales?: FechaInstitucionalGestion[]
}

export interface FechaInstitucionalGestion {
  etapa_tramite_id: string
  etapa: { numero_paso: number, nombre: string }
  fecha_solicitud: string | null
  fecha_resolucion: string | null
}

// GET /gestion/documental/clientes/:clienteId/datos-institucionales
// Los campos sin dato llegan como null; los estados se conservan tal como los guarda el backend.
export interface DatosInstitucionalesGestion {
  cliente_id: string
  regimen: { id: number, nombre: string } | null
  primer_alta_imss: string | null
  ultima_baja_laboral: {
    fecha: string | null
    ultimo_patron: string | null
  }
  conservacion_derechos: {
    fecha_vencimiento: string | null
    tiene_conservacion_derechos: string | null
    dentro_de_conservacion: string | null
  }
  cita_imss: {
    subdelegacion: string | null
    fecha: string | null
  }
  semanas: {
    a_recuperar: number | null
    efectivas_pension: number | null
    imss_reconocidas: number | null
  }
}

// GET /ruta/clientes/:clienteId: F0 plano, sin etapa ni asesor anidados.
export interface DetalleClienteGestion {
  id: string
  pausado?: boolean
  nombre?: string
  apellido_paterno?: string
  apellido_materno?: string | null
  telefono: string | null
  correo_electronico: string | null
  domicilio?: string | null
  fecha_ingreso?: string | null
  fecha_nacimiento?: string | null
  curp?: string | null
  rfc?: string | null
  nss?: string | null
  ine?: string | null
  subdelegacion_imss_probable?: string | null
  objetivo_cliente?: string | null
  afore_id?: number | null
}

export interface DocumentoGestion {
  id: string
  cliente_id: string
  nombre_archivo_original: string | null
  mime_type: string | null
  estatus: 'si' | 'no' | 'por_confirmar' | null
  fecha_carga: string
  observaciones: string | null
  numero_referencia: string | null
  tipo_documento: { nombre: string } | null
  etapa_tramite: { etapas_proceso: { nombre: string } | null } | null
}

export interface TareaGestion {
  id: string
  cliente_id: string
  auxiliar_id: string
  asignado_por?: string
  titulo: string
  instrucciones: string
  estatus: string
  creado_en: string
  etapa_tramite_id?: string | null
}


export interface EnvioGestion {
  id: string
  tarea_id: string | null
  titulo: string
  tipo_documento_id: number
  actualizado_en: string
  tipo_documento: {
    id: number
    nombre: string
  } | null
  estatus_envio_documento: {
    id: number
    nombre: string
    orden: number
    es_final: boolean
  } | null
  versiones_documento: {
    id: string
    numero_version: number
    nombre_archivo_original: string | null
    mime_type: string | null
    fecha_carga: string
    comentario?: string | null
  }[]
}
