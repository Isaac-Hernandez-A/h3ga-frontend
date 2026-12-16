export interface ClienteServicio { id: string, nombre: string, apellido_paterno: string, apellido_materno: string | null }
export interface CatalogoServicio { id: number, nombre: string, descripcion: string | null }
export interface EstadoServicio { id: number, nombre: string, avance_porcentaje_fijo: number }
export interface CatalogosServicio { servicios: CatalogoServicio[], estados: EstadoServicio[] }
export interface PaginacionServicio { page: number, limit: number, total: number }
export interface PaginaServicio<T> { data: T[], pagination: PaginacionServicio }

export interface HistorialServicio {
  id: string
  estatus_anterior_id: number | null
  estatus_nuevo_id: number
  observaciones: string | null
  cambiado_por: string
  fecha_cambio: string
}

export interface SolicitudServicio {
  id: string
  cliente_id: string
  servicio_id: number
  contrato_id: string | null
  estatus_id: number
  avance_porcentaje: number
  accion_a_realizar: string | null
  fecha_compromiso: string | null
  fecha_completada: string | null
  observaciones: string | null
  creado_el: string
  actualizado_el: string
  clientes: ClienteServicio
  servicios: CatalogoServicio
  estatus_tramite: { id: number, nombre: string, categoria: string | null }
}

export interface DetalleSolicitudServicio extends SolicitudServicio { historial: HistorialServicio[] }

export interface DocumentoServicio {
  id: string
  cliente_id: string
  tipo_documento_id: number
  nombre_archivo_original: string | null
  mime_type: string | null
  estatus: string | null
  numero_referencia: string | null
  fecha_carga: string | null
  observaciones: string | null
  tipo_documento: { nombre: string }
}

export interface VinculoDocumentoServicio { id: string, creado_el: string, documento: DocumentoServicio }
export interface DocumentoExistenteServicio { id: string, tipo_documento_id: number, nombre_archivo_original: string | null }
export interface TipoDocumentoServicio { id: number, nombre: string }

export interface AvisoServicio {
  id: string
  aviso: {
    id: string
    fecha_alerta: string | null
    atendido: boolean
    eventos_agenda: { id: string, fecha: string | null, hora: string | null, motivo: string, estatus: string } | null
  }
}

export interface CrearAlertaServicio {
  motivo: string
  fecha: string
  hora: string
}

export interface NuevaAlertaServicio {
  id: string
  aviso: { id: string, tipo: string, fecha_alerta: string | null, atendido: boolean, eventos_agenda: { id: string, fecha: string, hora: string, motivo: string, estatus: string } }
}
