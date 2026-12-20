// Contrato de Modalidades 4.0.5 (estatus_tramite / etapas_tramite), backend h3ga_backend.
export type ModalidadBackend = 'modalidad_10' | 'modalidad_40' | 'modalidad_40_retroactiva'

export interface EstatusSeguimiento { id: number, nombre: string }
export interface CatalogoEstatus extends EstatusSeguimiento { categoria: string, terminal: boolean, alternativo: boolean }
export interface CatalogosModalidades { estatus: CatalogoEstatus[] }
export interface ClienteBackend { id: string, nombre: string, apellido_paterno: string, apellido_materno: string | null, fecha_ingreso: string | null, nss: string | null, semanas_imss_reconocidas: number | null, afore: { id: number, nombre: string } | null, regimen_principal: { id: number, nombre: string } | null }
export interface SeguimientoBackend { modalidad: ModalidadBackend, etapa_tramite_id: string | null, estatus: EstatusSeguimiento | null, avance_porcentaje: number | null, fecha_compromiso: string | null, fecha_completada: string | null, accion_a_realizar: string | null, fecha_cita_imss: string | null, ultimo_salario_diario_registrado: string | null, motivo_cierre: string | null, creado_el: string | null, actualizado_el: string | null, creado_por?: string | null, actualizado_por?: string | null, auditoria_historica_sin_autor?: boolean }
export interface AplicacionBackend { id: string, cliente_id: string, tipo_modalidad: string, estado_general: import('./modalidades').EstadoGeneral | null, modalidades: SeguimientoBackend[] }
export interface ClienteListadoBackend extends ClienteBackend { seguimiento: AplicacionBackend }
export interface RespuestaClientes { data: ClienteListadoBackend[], pagination: { page: number, limit: number, total: number, totalPages: number } }
export interface DocumentoBackend { id: string, cliente_id: string, tipo_documento_id: number, nombre_archivo_original: string | null, mime_type: string | null, estatus: string, numero_referencia: string | null, fecha_carga: string | null, observaciones: string | null, modalidad: ModalidadBackend | null, general: boolean, tipo_documento: { nombre: string } }
export interface AvisoBackend { id: string, tipo: string, fecha_alerta: string | null, atendido: boolean, vigente: boolean }
export interface AgendaBackend { eventos: unknown[], compromisos: unknown[], citas_imss: { cliente_id: string, modalidad: ModalidadBackend, fecha: string | null, clasificacion_fecha: string | null }[] }
export interface DetalleClienteBackend { cliente: ClienteBackend, seguimiento: AplicacionBackend | null, agenda: AgendaBackend, documentos: DocumentoBackend[] }
export interface CriterioBackend { criterio: string, cumple: boolean | null, cumplimiento: string | null, observaciones: string | null }
export interface DiagnosticoBackend {
  fecha_analisis?: string | null
  semanas_reconocidas_al_baja?: number | null
  trabaja_cuenta_propia?: string | null
  actividad_economica?: string | null
  ingreso_mensual_aproximado?: string | null
  fecha_ultima_baja?: string | null
  ultimo_salario_cotizado?: string | null
  dado_de_baja_regimen_obligatorio?: string | null
  salario_propuesto_m40?: string | null
  meses_propuestos_m40?: number | null
  modalidad10_criterios?: CriterioBackend[]
  modalidad40_criterios?: CriterioBackend[]
  diagnostico_objetivos_m10?: { objetivo_modalidad_10: { nombre: string } }[]
  diagnostico_objetivos_m40?: { objetivo_modalidad_40: { nombre: string } }[]
  analisis_modalidad40_retroactivo?: {
    fecha_propuesta_inicio_m40: string | null, fecha_solicitud: string | null, meses_retroactivos_estimados: number | null,
    salario_diario_propuesto: string | null, cuotas_estimadas: string | null, recargos_actualizaciones_estimadas: string | null,
    total_estimado_pagar: string | null, baja_por_mora_previa: boolean | null, dentro_de_plazo_reingreso: string | null,
    retroactivo_evaluacion_conveniencia: Record<string, unknown>[]
  } | null
}
export interface DetalleModalidadBackend { cliente: ClienteBackend, seguimiento: SeguimientoBackend, diagnostico_referencia: DiagnosticoBackend | null, etapa_referencia: { avance_porcentaje: number, accion_a_realizar: string | null, fecha_compromiso: string | null, fecha_completada: string | null } | null, limitaciones: { etapa_no_disponible: boolean, sincronizacion_etapa_modalidad: false, finales_alternativos_pendientes: false } }
export type ActualizarModalidad = Partial<{ estatus_id: number, avance_porcentaje: number, motivo_rechazo: string, fecha_cita_imss: string | null, ultimo_salario_diario_registrado: string | null }>
