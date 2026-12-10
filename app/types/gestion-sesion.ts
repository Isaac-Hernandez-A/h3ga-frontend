// Contratos de autenticación del backend de Gestión, independientes de la sesión original.
export interface GestionLoginSolicitud {
  correo_electronico: string
  contrasena: string
}

export interface GestionUsuarioLogin {
  id: string
  nombre: string
  apellido_paterno: string
  apellido_materno: string | null
  correo_electronico: string
  rol_id: number
}

export interface GestionLoginRespuesta {
  access_token: string
  usuario: GestionUsuarioLogin
}

// El backend devuelve el nombre registrado en la base de datos, sin mapear IDs a roles locales.
export type GestionRol = string
export interface GestionPerfil extends GestionUsuarioLogin {
  activo: boolean
  roles: { nombre: GestionRol }
}

export interface GestionSesion {
  token: string
  usuario: GestionPerfil
  expiraEn: number
}

export interface GestionErrorRespuesta {
  message?: string | string[]
  statusCode?: number
  error?: string
}
