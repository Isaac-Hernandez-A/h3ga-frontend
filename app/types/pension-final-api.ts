/**
 * Tipos de contratos API para Pensión Final (backend /api/gestion/proceso-final).
 * Basados en inspección read-only de controladores/DTOs/servicios del backend.
 * No incluir propiedades inventadas.
 */

export type ProcesoFinalCategoriaEstatus =
  | 'por_iniciar'
  | 'en_proceso'
  | 'completado'
  | 'excepcion'
  | 'no_aplica'

export interface ProcesoFinalEstatusApi {
  id: number
  nombre: string
  categoria: ProcesoFinalCategoriaEstatus | string
}

export interface ProcesoFinalEtapaProcesoApi {
  id?: number
  numero_paso: number
  nombre: string
}

export interface ProcesoFinalPaginacionApi {
  page: number
  limit: number
  total: number
  totalPages: number
}
export interface ProcesoFinalFaseActivaApi {
  numero_paso: number
  nombre: string
  estatus: string
}

export interface ProcesoFinalClienteCardApi {
  cliente_id: string
  nombre: string
  fecha_ingreso: string | null
  ultima_actualizacion?: string | null
  estado: 'Pendiente' | 'En proceso' | 'Finalizado' | 'Cancelado' | null
  etapas_aplicables: number
  etapas_completadas: number
  avance_porcentaje: number | null
  proximo_compromiso: string | null
  fases_activas: ProcesoFinalFaseActivaApi[]
}

export interface ProcesoFinalClientesRespuestaApi {
  data: ProcesoFinalClienteCardApi[]
  pagination: ProcesoFinalPaginacionApi
}

export interface ProcesoFinalIndicadoresApi {
  etapas_por_iniciar: number
  etapas_en_proceso: number
  etapas_finalizadas: number
  etapas_restringidas: number
  etapas_con_acciones_vencidas: number
  clientes_con_compromisos_programados: number
}

export interface ProcesoFinalClienteResumenApi {
  id: string
  nombre: string
  apellido_paterno: string
  apellido_materno: string | null
}

export interface ProcesoFinalCompromisoApi {
  etapa_tramite_id: string
  cliente_id: string
  cliente?: ProcesoFinalClienteResumenApi
  etapa: ProcesoFinalEtapaProcesoApi
  estatus: ProcesoFinalEstatusApi
  accion_a_realizar: string | null
  fecha_compromiso: string | null
  clasificacion: 'vencido' | 'hoy' | 'proximo'
}

export interface ProcesoFinalDocumentoTipoApi {
  id: number
  nombre: string
}

export interface ProcesoFinalDocumentoArchivoApi {
  nombre: string | null
  mime_type: string | null
  disponible: boolean
}

export interface ProcesoFinalDocumentoApi {
  id: string
  cliente_id: string
  tipo_documento_id: number
  etapa_tramite_id: string | null
  nombre_archivo_original: string | null
  mime_type: string | null
  estatus: string | null
  numero_referencia: string | null
  fecha_carga: string | null
  observaciones: string | null
  subido_por?: string | null
  cliente?: {
    id: string
    nombre_completo: string
  }
  fase?: {
    id: string
    numero_paso: number
    nombre: string
  }
  tipo_documento: ProcesoFinalDocumentoTipoApi
  archivo?: ProcesoFinalDocumentoArchivoApi
  etapa_tramite?: {
    id: string
    cliente_id: string
    estatus_id: number
    etapas_proceso: ProcesoFinalEtapaProcesoApi & { id: number }
    estatus_tramite: ProcesoFinalEstatusApi
  } | null
}

export interface ProcesoFinalDatosInstitucionalesApi {
  etapa_tramite_id: string
  institucion: string | null
  folio_institucional: string | null
  numero_expediente: string | null
  fecha_solicitud: string | null
  fecha_resolucion: string | null
  resultado_resolucion: string | null
  observaciones: string | null
  actualizado_el?: string | null
}

export interface ProcesoFinalEtapaApi {
  id: string
  cliente_id: string
  estatus_id: number
  avance_porcentaje: number
  accion_a_realizar: string | null
  fecha_compromiso: string | null
  fecha_completada: string | null
  reactivado_en: string | null
  motivo_rechazo: string | null
  actualizado_el: string | null
  etapas_proceso: ProcesoFinalEtapaProcesoApi & { id: number }
  estatus_tramite: ProcesoFinalEstatusApi
  documentos?: Array<{
    id: string
    nombre_archivo_original: string | null
    mime_type: string | null
    fecha_carga: string | null
    estatus: string | null
    tipo_documento_id: number
    archivo_path?: string
    numero_referencia?: string | null
    observaciones?: string | null
    subido_por?: string | null
    tipo_documento: ProcesoFinalDocumentoTipoApi
  }>
  pension_final_datos_tramite?: ProcesoFinalDatosInstitucionalesApi | null
}

export interface ProcesoFinalClienteDetalleApi {
  id: string
  nombre: string
  apellido_paterno: string
  apellido_materno: string | null
  afore: { id: number, nombre: string } | null
  regimen_principal: { id: number, nombre: string } | null
  fases_activas: ProcesoFinalFaseActivaApi[]
  etapas: ProcesoFinalEtapaApi[]
  compromisos: ProcesoFinalCompromisoApi[]
}

export interface ProcesoFinalClientesQueryApi {
  page?: number
  limit?: number
  q?: string
  etapa_paso?: number
  estatus_id?: number
  orden?: 'nombre' | 'compromiso' | 'recientes' | 'antiguos'
}

export interface UpdateProcesoFinalEtapaDtoApi {
  estatus_id?: number
  avance_porcentaje?: number
  accion_a_realizar?: string | null
  fecha_compromiso?: string | null
  motivo_rechazo?: string | null
}

export interface UpsertProcesoFinalDatosInstitucionalesDtoApi {
  institucion?: string | null
  folio_institucional?: string | null
  numero_expediente?: string | null
  fecha_solicitud?: string | null
  fecha_resolucion?: string | null
  resultado_resolucion?: string | null
  observaciones?: string | null
}

export interface CreateProcesoFinalDocumentoDtoApi {
  tipo_documento_id: number
  etapa_tramite_id: string
  cliente_id: string
}

export interface UpdateProcesoFinalDocumentoDtoApi {
  tipo_documento_id?: number
  etapa_tramite_id?: string
  cliente_id?: string
}

export interface ProcesoFinalCobranzaContratoApi {
  contrato_id: string
  folio: string | null
  servicio: { id: number, nombre: string, codigo_folio: string | null } | null
  estado_contrato: { id: number, nombre: string } | null
  fecha_contrato: string | null
  fecha_termino_estimada: string | null
  plazo_indefinido: boolean | null
  total_contratado: string | null
  total_pagado: string
  saldo_pendiente: string | null
  porcentaje_cobranza: number | null
  ultimo_pago: string | null
  numero_pagos: number
  numero_pagos_contabilizados: number
  tiene_sobrepago: boolean
  monto_contratado_evaluable: boolean
}

export interface ProcesoFinalCobranzaPagoApi {
  id: string
  contrato_id: string
  contrato: {
    id: string
    folio: string | null
    servicio: { id: number, nombre: string, codigo_folio: string | null } | null
    estado: { id: number, nombre: string } | null
  }
  monto: string
  fecha_pago: string | null
  fecha_registro: string | null
  referencia_pago: string | null
  folio_recibo: string | null
  observaciones: string | null
  estado_pago: { id: number, nombre: string } | null
  forma_pago: { id: number, nombre: string } | null
  contabiliza_para_cobranza: boolean
}

export type ProcesoFinalEstadoFinancieroApi =
  | 'pagado'
  | 'con_saldo_pendiente'
  | 'sin_contratos'
  | 'sin_pagos_registrados'
  | 'no_determinable'

export interface ProcesoFinalCobranzaResumenApi {
  total_contratado: string | null
  total_pagado: string
  saldo_pendiente: string | null
  porcentaje_cobranza: number | null
  estado_financiero: ProcesoFinalEstadoFinancieroApi | string
  ultimo_pago: string | null
  numero_contratos: number
  numero_contratos_con_total_definido: number
  numero_contratos_sin_total_definido: number
  numero_pagos: number
  numero_pagos_contabilizados: number
}

export interface ProcesoFinalCobranzaApi {
  etapa: ProcesoFinalEtapaApi
  identificacion_cobranza_final: boolean
  alcance: string
  limitacion: string
  limitaciones: string[]
  resumen_financiero: ProcesoFinalCobranzaResumenApi
  contratos: ProcesoFinalCobranzaContratoApi[]
  pagos: ProcesoFinalCobranzaPagoApi[]
  reglas_calculo: Record<string, string>
}

/** Catálogo compartido de tipos de documento (GET /catalogos/tipos-documento). */
export interface TipoDocumentoCatalogoApi {
  id: number
  nombre: string
  grupo: 'cliente' | 'oficial' | 'h3ga' | string
  etiqueta_grupo: string
}
