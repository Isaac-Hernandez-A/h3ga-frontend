// Contrato de GET /reportes (reporte operativo, etapas 0 a 4). El Swagger del backend no lo describe campo por campo,
// así que se copia de `reportes/reporte-operativo.ts` del backend.
export type PeriodoReporte = 'semanal' | 'mensual' | 'trimestral'

export interface FilaCartera {
  numero_paso: number
  nombre: string
  total: number
  // Una clave por cada estatus (en el orden de `cartera.estatus`), aunque valga 0.
  por_estatus: Record<string, number>
}
export interface EtapaFinalizada { cliente: string, numero_paso: number, etapa: string, fecha_completada: string }
export interface EtapaPorVencer { cliente: string, numero_paso: number, etapa: string, fecha_compromiso: string, situacion: 'vencido' | 'por_vencer' }
export interface CambioDeEstatus {
  cliente: string
  numero_paso: number
  etapa: string
  // null en el primer registro de la etapa.
  estatus_anterior: string | null
  estatus_nuevo: string
  fecha: string
  asesor: string
}
// asesor_id es null en la fila "Sin asesor" (clientes sin asesor asignado), que va al final.
export interface AvanceDeAsesor { asesor_id: string | null, asesor: string, clientes: number, avance_promedio: number }

// Bloque «Modalidades y finalización» (etapas 5 a 15). Reutiliza las formas de cartera, finalizados y vencimientos de arriba:
// la matriz trae una fila por paso 5 a 15 y una clave por estatus; los vencimientos no dependen del periodo.
export interface ClientesFinalizados {
  // Clientes distintos con la etapa 15 «Finalización» en Finalizado, sin importar el periodo.
  total: number
  // De ellos, los que la terminaron dentro del periodo.
  en_periodo: number
}
export interface ModalidadesFinalizacion {
  matriz: { estatus: string[], etapas: FilaCartera[] }
  finalizados: { total: number, lista: EtapaFinalizada[] }
  vencimientos: { vencidos: number, por_vencer: number, lista: EtapaPorVencer[] }
  clientes_finalizados: ClientesFinalizados
}

export interface ReporteOperativo {
  periodo: PeriodoReporte
  desde: string
  hasta: string
  hoy: string
  alcance: 'asesor' | 'supervisor'
  cartera: { estatus: string[], etapas: FilaCartera[] }
  finalizados: { total: number, lista: EtapaFinalizada[] }
  vencimientos: { vencidos: number, por_vencer: number, lista: EtapaPorVencer[] }
  // `tasa` es una fracción que puede pasar de 1 (p. ej. 1.3333): se muestra como porcentaje sin recortarla.
  rechazo: { tasa: number, bloqueos: number, etapas_con_cambios: number, motivos: { motivo: string, total: number }[] }
  clientes_nuevos: { total: number, por_regimen: { regimen: string, total: number }[] }
  // Cambios de estatus del periodo, los más recientes primero (máximo 20; `total` cuenta todos).
  trazabilidad: { total: number, lista: CambioDeEstatus[] }
  // Aditivo: un backend anterior no lo manda y la página simplemente no muestra la sección.
  modalidades_finalizacion?: ModalidadesFinalizacion
  // Solo para el Supervisor: no viene para el Asesor.
  por_asesor?: AvanceDeAsesor[]
}
