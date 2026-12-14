// Roles autorizados por los controladores de Gestión. El backend verifica además la asignación.
export function puedeVerGestionDocumental(rol: string | null | undefined): boolean {
  return rol === 'asesor' || rol === 'auxiliar administrativo'
}

export function puedeVerGestionAuxiliar(rol: string | null | undefined): boolean {
  return rol === 'asesor' || rol === 'auxiliar administrativo'
}

export function puedeAdministrarFormatos(rol: string | null | undefined): boolean {
  return rol === 'administrador'
}

export function puedeVerBiblioteca(rol: string | null | undefined): boolean {
  return rol === 'asesor' || rol === 'auxiliar administrativo'
}

export function puedeEntrarGestion(rol: string | null | undefined): boolean {
  return puedeAdministrarFormatos(rol) || puedeVerGestionDocumental(rol)
}

export function rutaInicioGestion(rol: string | null | undefined): string {
  return puedeAdministrarFormatos(rol) ? '/formatos-institucionales' : rol === 'asesor' ? '/modalidades' : '/gestion-documental'
}

export function rutaGestionPermitida(rol: string | null | undefined, ruta: string): boolean {
  const documental = ruta === '/gestion-documental' || /^\/gestion-documental\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(ruta)
  const auxiliar = ruta === '/gestion-auxiliar'
  const modalidades = ruta === '/modalidades' || ruta.startsWith('/modalidades/')
  return ((documental || auxiliar) && puedeVerGestionDocumental(rol)) || (modalidades && rol === 'asesor')
    || (ruta === '/formatos-institucionales' && puedeAdministrarFormatos(rol))
    || (ruta === '/biblioteca' && puedeVerBiblioteca(rol))
}
