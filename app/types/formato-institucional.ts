export type TipoFormato = 'pdf' | 'word' | 'enlace'
export type EstadoCatalogo = 'ready' | 'loading' | 'error'
export type OrdenFormato = 'recientes' | 'antiguos'

export interface DependenciaFormato {
  id: number
  nombre: string
}

// Contrato de GET /gestion/formatos y /gestion/formatos/biblioteca.
export interface FormatoApi {
  id: number
  nombre: string
  descripcion: string | null
  tipo_formato: TipoFormato
  enlace_url: string | null
  archivo_path: string | null
  creado_en: string
  dependencias_formato: DependenciaFormato
  es_nuevo?: boolean
}

export interface RespuestaFormatosApi {
  datos: FormatoApi[]
  paginacion: { total: number, pagina: number, limite: number, totalPaginas: number }
}

export type ConsultaFormatos = {
  buscar?: string
  tipo?: TipoFormato
  dependencia_id?: number
  desde?: string
  hasta?: string
  orden?: OrdenFormato
  nuevos?: boolean
  pagina?: number
  limite?: number
}

export interface FormatoInstitucional {
  id: number
  nombre: string
  descripcion: string
  dependencia: string
  dependenciaId: number
  tipo: TipoFormato
  creado: string
  nuevo: boolean
  archivoNombre?: string
  url?: string
}

export interface DatosFormato {
  nombre: string
  descripcion?: string
  dependencia_id: number
  tipo_formato: TipoFormato
  enlace_url?: string
  archivo?: File
}
