export type EstadoFase = 'Por iniciar' | 'En proceso cliente' | 'Proceso asesor' | 'Proceso instituto' | 'Finalizado'
export type FaseId = 'imss' | 'afore' | 'sar92' | 'solicitud' | 'negativa' | 'juicio'
export type PestanaFinal = 'preparacion' | 'resolucion' | 'agenda'
export type PestanaResolucion = FaseId | 'cobranza'

export interface DocumentoFinal {
  id: string
  nombre: string
  tipo: string
  creado: string
  archivo?: File
}

export interface FaseFinal {
  id: FaseId
  etapaTramiteId: string
  nombre: string
  descripcion: string
  estado: EstadoFase
  estatusId: number
  estatusNombre: string
  avancePorcentaje?: number
  motivoRechazo?: string | null
  accion: string
  compromiso: string
  documentos: DocumentoFinal[]
}

export interface ClienteFinal {
  id: string
  nombre: string
  asesor: string
  whatsapp: string
  ingreso: string
  actualizado: string
  estado: 'Finalizado' | 'Cancelado' | 'Por iniciar'
  fasesActivas: FaseId[]
  telefono: string
  correo: string
  direccion: string
  nacimiento: string
  nacimientoIso: string
  objetivo: string
  etapasActuales: {  numero_paso: number, nombre: string, estado: string }[]
  afores: string
  nss: string
  curp: string
  rfc: string
  subdelegacion: string
  identificacion: string
  regimen: string
  primerAltaImss: string
  ultimaBajaLaboral: string
  ultimoPatron: string
  vencimientoConservacion: string
  citaSubdelegacion: string
  semanasRecuperar: number | null
  semanasEfectivas: number | null
  semanasReconocidas: number | null
  fases: FaseFinal[]
}

export interface AlertaFinal {
  id: string
  titulo: string
  fecha: string
}

export type EstadoPagoCobranza = 'Validado' | 'Pendiente de revisión financiera' | 'Pendiente de autorización' | 'Observado' | 'Rechazado' | 'Cancelado'
export type EstadoContratoCobranza = 'Activo' | 'Pagado' | 'En cobranza' | 'Sin total definido' | 'Cancelado'
export type EstadoFinancieroCobranza = 'Al corriente' | 'Con saldo pendiente' | 'Pagado' | 'Sin información' | 'Con sobrepago'

export interface ResumenFinancieroCobranza {
  total_contratado: number | null
  total_pagado: number
  saldo_pendiente: number | null
  porcentaje_cobranza: number | null
  estado_financiero: EstadoFinancieroCobranza
  ultimo_pago: string | null
  numero_contratos: number
  numero_contratos_con_total_definido: number
  numero_contratos_sin_total_definido: number
  numero_pagos: number
  numero_pagos_contabilizados: number
}

export interface ContratoCobranza {
  id: string
  folio: string
  servicio: string
  estado: EstadoContratoCobranza
  fecha_contrato: string
  fecha_estimada_termino: string | null
  importe_contratado: number | null
  total_pagado: number
  saldo_pendiente: number | null
  porcentaje_cobranza: number | null
  tiene_sobrepago: boolean
  monto_contratado_evaluable: boolean
}

export interface PagoCobranza {
  id: string
  fecha_pago: string
  contrato_folio: string
  monto: number
  forma_pago: string
  referencia: string
  folio_recibo: string
  estado: EstadoPagoCobranza
  contabiliza_para_cobranza: boolean
}

export interface CobranzaFinalMock {
  etapa: 'Cobranza Final'
  identificacion_cobranza_final: { cliente_id: string, nombre_cliente: string }
  alcance: string
  limitacion: string
  limitaciones: string[]
  resumen_financiero: ResumenFinancieroCobranza
  contratos: ContratoCobranza[]
  pagos: PagoCobranza[]
  reglas_calculo: {
    solo_pagos_validados: boolean
    porcentaje_base: string
    manejo_sobrepago: string
  }
}
