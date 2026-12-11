// Modelo de presentación del módulo de Gestión Auxiliar. No describe un contrato de API.
import type { ResultadoRevisionEnvio } from '~/types/gestion-auxiliar-api'

export interface AuxiliarResumen {
  id: string
  nombre: string
  correo: string | null
  iniciales: string
  clientes: number
  tareasPendientes: number
  vinculado: boolean
  activo: boolean
}

export interface ClienteAuxiliarAsignado {
  asignacionId: string
  clienteId: string
  nombre: string
  activo: boolean
  fechaAutorizacion: string
  fechaIngreso: string | null
  afore: string | null
}

export interface FaseAuxiliar {
  id: string
  nombre: string
  numeroPaso: number
}

export type EstadoDocumentoAuxiliar = 'pendiente' | 'validado' | 'no_validado' | 'cerrado'

export interface DocumentoEnvioAuxiliar {
  id: string
  clienteId: string
  clienteNombre: string
  titulo: string
  tipoDocumento: string
  nombreArchivo: string
  descripcion: string
  fase: string | null
  observaciones: string
  estatusNombre: string
  estado: EstadoDocumentoAuxiliar
  resultado: ResultadoRevisionEnvio | null
  esFinal: boolean
  actualizadoEn: string
  versionId: string | null
  creadoPor: string
  tareaId: string | null
}

export interface ClienteOpcionAuxiliar {
  id: string
  nombre: string
}

export interface OpcionAuxiliar {
  id: string
  nombre: string
}

export interface AccionTareaAuxiliar {
  accion: 'iniciar' | 'enviar_revision' | 'correcciones' | 'validar' | 'cancelar'
  etiqueta: string
  nuevoEstatus: 'en_proceso' | 'en_revision' | 'correcciones' | 'validada' | 'cancelada'
  color: 'primary' | 'warning' | 'success' | 'error'
}
