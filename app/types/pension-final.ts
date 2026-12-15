export type EstadoFase = 'Por iniciar' | 'En proceso cliente' | 'Proceso asesor' | 'Proceso instituto' | 'Finalizado'
export type FaseId = 'imss' | 'afore' | 'sar92' | 'solicitud' | 'negativa' | 'juicio'
export type PestanaFinal = 'preparacion' | 'resolucion' | 'agenda'

export interface DocumentoFinal {
  id: string
  nombre: string
  tipo: string
  creado: string
  archivo?: File
}

export interface FaseFinal {
  id: FaseId
  nombre: string
  descripcion: string
  estado: EstadoFase
  accion: string
  compromiso: string
  documentos: DocumentoFinal[]
}

export interface ClienteFinal {
  id: string
  nombre: string
  asesor: string
  ingreso: string
  actualizado: string
  estado: 'Finalizado' | 'Cancelado' | 'Por iniciar'
  fasesActivas: FaseId[]
  telefono: string
  correo: string
  direccion: string
  nacimiento: string
  objetivo: string
  etapasActuales: { nombre: string, estado: string }[]
  afores: string
  nss: string
  curp: string
  rfc: string
  subdelegacion: string
  identificacion: string
  fases: FaseFinal[]
}

export interface AlertaFinal {
  id: string
  titulo: string
  fecha: string
}
