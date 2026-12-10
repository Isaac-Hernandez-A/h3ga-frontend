// Respuestas verificadas en el backend de Gestión, separadas del modelo visual.
// Lista y detalle F0: GET /ruta/clientes (arreglo plano, sin paginación ni búsqueda de servidor).
export interface ClienteGestionF0 {
  id: string
  pausado: boolean
  nombre: string
  apellido_paterno: string
  apellido_materno: string | null
  telefono: string | null
  correo_electronico: string | null
  asesor_id: string | null
  fecha_ingreso: string | null
  afore_id: number | null
}

// GET /clientes/:clienteId/etapas
export interface EtapaGestion {
  id: string
  cliente_id: string
  etapa_id: number
  estatus_id: number
  avance_porcentaje: number
  accion_a_realizar: string | null
  fecha_compromiso: string | null
  fecha_completada: string | null
  reactivado_en: string | null
  creado_el: string
  actualizado_el: string
  motivo_rechazo: string | null
  numero_paso: number
  nombre: string
}

export interface EtapasClienteGestion {
  avance_global: number
  etapas: EtapaGestion[]
}

// GET /catalogos/estatus
export type CategoriaEstatusGestion = 'no_aplica' | 'pendiente' | 'en_proceso' | 'completado' | 'excepcion'

export interface EstatusGestion {
  id: number
  nombre: string
  descripcion: string | null
  categoria: CategoriaEstatusGestion
  avance_porcentaje_fijo: number | null
  avance_editable: boolean
  avance_min: number | null
  avance_max: number | null
}

// GET /catalogos/afores
export interface AforeGestion { id: number, nombre: string }

// GET /gestion/dashboard: única lectura masiva de etapas por cliente para el asesor.
export interface EtapaAvanceGestion {
  numero_paso: number
  avance_porcentaje: number
  estatus_id: number | null
}

export interface AvanceClienteGestion {
  cliente_id: string
  cliente_nombre: string
  etapas: EtapaAvanceGestion[]
}

export interface EtapaCatalogoGestion {
  numero_paso: number
  nombre: string
  clientes: number
}

export interface DashboardGestion {
  clientes_por_etapa: EtapaCatalogoGestion[]
  avance_por_cliente: AvanceClienteGestion[] | null
}

// GET /gestion/auxiliares/asignaciones (arreglo plano)
export interface AsignacionGestion {
  clientes: {
    id: string
    nombre: string
    apellido_paterno: string
    apellido_materno: string | null
    asesor_id: string | null
    asesor: { id: string, nombre: string, apellido_paterno: string, apellido_materno: string | null } | null
    fecha_ingreso: string | null
    afore_id: number | null
    afore: AforeGestion | null
  }
}
