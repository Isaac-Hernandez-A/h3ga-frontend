// Roles autorizados por el controlador documental de Gestión. El backend verifica además la asignación.
export function puedeVerGestionDocumental(rol: string | null | undefined): boolean {
  return rol === 'asesor' || rol === 'auxiliar administrativo'
}

export function rutaGestionPermitida(rol: string | null | undefined, ruta: string): boolean {
  return (ruta === '/gestion-documental' || /^\/gestion-documental\/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(ruta)) && puedeVerGestionDocumental(rol)
}
