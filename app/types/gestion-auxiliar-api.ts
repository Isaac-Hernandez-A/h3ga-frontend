// Contratos verificados de Gestión Auxiliar en el backend real (prefijo /api).
// No se inventan campos: solo se declaran los que devuelven los endpoints existentes.

export type EstatusTareaAuxiliar = 'pendiente' | 'en_proceso' | 'en_revision' | 'correcciones' | 'validada' | 'cancelada'
export type ResultadoRevisionEnvio = 'validado' | 'no_validado'
export type AccionRevisionEnvio = ResultadoRevisionEnvio | 'cancelado'

// GET /gestion/auxiliares/disponibles
export interface UsuarioAuxiliarGestion {
  id: string
  nombre: string
  apellido_paterno: string
  apellido_materno: string | null
  correo_electronico: string | null
}

interface PersonaGestion {
  id: string
  nombre: string
  apellido_paterno: string
  apellido_materno: string | null
}

// GET /gestion/auxiliares/asignaciones
export interface AsignacionAuxiliarGestion {
  id: string
  cliente_id: string
  auxiliar_id: string
  autorizado_por: string
  fecha_autorizacion: string
  activo: boolean
  clientes: {
    id: string
    nombre: string
    apellido_paterno: string
    apellido_materno: string | null
    asesor_id: string | null
    asesor: PersonaGestion | null
    fecha_ingreso: string | null
    afore_id: number | null
    afore: { id: number, nombre: string } | null
  }
  usuario_auxiliar: {
    id: string
    nombre: string
    apellido_paterno: string
    correo_electronico: string | null
  }
}

// GET /gestion/auxiliares/tareas
export interface TareaAuxiliarGestion {
  id: string
  cliente_id: string
  titulo: string
  instrucciones: string
  asignado_por: string
  auxiliar_id: string
  estatus: EstatusTareaAuxiliar
  creado_en: string
  completado_en: string | null
  validado_por: string | null
  validado_en: string | null
  etapa_tramite_id: string | null
  clientes: {
    id: string
    nombre: string
    apellido_paterno: string
    apellido_materno: string | null
  } | null
  usuarios_tareas_auxiliar_asignado_porTousuarios: {
    id: string
    nombre: string
    apellido_paterno: string
  } | null
  usuarios_tareas_auxiliar_auxiliar_idTousuarios: {
    id: string
    nombre: string
    apellido_paterno: string
  } | null
}

// GET /gestion/documental/clientes/:clienteId/envios
export interface EstatusEnvioDocumentoGestion {
  id: number
  nombre: string
  orden: number
  es_final: boolean
}

export interface VersionDocumentoEnvioGestion {
  id: string
  numero_version: number
  nombre_archivo_original: string | null
  mime_type: string | null
  fecha_carga: string
  resultado: ResultadoRevisionEnvio | null
  comentario: string | null
  fecha_revision: string | null
  subido_por: string
  revisor_id: string | null
}

export interface EnvioDocumentoClienteGestion {
  id: string
  cliente_id: string
  tarea_id: string | null
  titulo: string
  tipo_documento_id: number
  creado_por: string
  creado_en: string
  actualizado_en: string
  cerrado_en: string | null
  estatus_envio_documento: EstatusEnvioDocumentoGestion | null
  tipo_documento: { id: number, nombre: string } | null
  versiones_documento: VersionDocumentoEnvioGestion[]
}

// GET /clientes/:clienteId/etapas (módulo de etapas de Gestión)
export interface FaseClienteGestion {
  id: string
  nombre: string
  numero_paso: number
  estatus_id: number
}

export interface EtapasClienteAuxiliarGestion {
  avance_global: number
  etapas: FaseClienteGestion[]
}
