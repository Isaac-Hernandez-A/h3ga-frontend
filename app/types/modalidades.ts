export type ModalidadId = 'm10' | 'm40' | 'm40r'
export type EstadoModalidad = 'Por iniciar' | 'En proceso cliente' | 'En proceso asesor' | 'En proceso Instituto' | 'Finalizado' | 'Bloqueado' | 'Cancelado' | 'Detenido'
export type EstadoGeneral = 'PENDIENTE' | 'EN PROCESO' | 'FINALIZADO' | 'CANCELADO'
export interface SeguimientoModalidad {
  estado: EstadoModalidad
  cita: string
  salario: string
}

export interface PerfilModalidad {
  afore: string | null
  nss: string | null
  curp: string | null
  rfc: string | null
  subdelegacion: string | null
  ine: string | null
  primerAltaImss: string | null
  regimen: string | null
  ultimaBajaLaboral: string | null
  ultimoPatron: string | null
  vencimientoConservacion: string | null
  citaSubdelegacion: string | null
  semanasRecuperar: number | null
  semanasEfectivas: number | null
  semanasReconocidas: number | null
}

export interface DocumentoModalidad {
  id: string
  clienteId: string
  modalidad: ModalidadId
  nombre: string
  tipo: string
  fecha: string
  referencia: string
  observaciones: string
  confirmado: boolean
  archivo?: File
}

export interface ClienteModalidad {
  id: string
  nombre: string
  asesor: string
  ingreso: string
  telefono: string
  correo: string
  direccion: string
  nacimiento: string
  objetivo: string
  modalidades: ModalidadId[]
  seguimiento: Partial<Record<ModalidadId, SeguimientoModalidad>>
}
