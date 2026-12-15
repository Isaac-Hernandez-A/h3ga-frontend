
import { rutaPermitida } from '~/utils/permisos'
import { rutaGestionPermitida } from '~/utils/permisos-gestion'
import { useGestionSessionStore } from '~/stores/gestion-session'

export default defineNuxtRouteMiddleware(async (to) => {
  const sesion = useSessionStore()
  const gestion = useGestionSessionStore()

  const hayRol = sesion.verificarVigencia()
    ? sesion.usuario?.rol
    : undefined

  // Sin sesión válida.
  if (!hayRol) {
    return to.path === '/login'
      ? undefined
      : navigateTo('/login')
  }

  // Evitar volver al login con una sesión activa.
  if (to.path === '/login') {
    return navigateTo('/')
  }

  // Validar los permisos generales.
  if (!rutaPermitida(hayRol, to.path)) {
    return navigateTo('/')
  }

  // Rutas que requieren permisos específicos de Gestión.
  const esRutaGestion = [
    '/gestion-documental',
    '/gestion-auxiliar',
    '/formatos-institucionales',
    '/biblioteca',
  ].some(ruta =>
    to.path === ruta || to.path.startsWith(`${ruta}/`),
  )

  if (esRutaGestion) {
    try {
      if (!gestion.usuario) {
        await gestion.cargarPerfil()
      }

      if (!sesion.verificarVigencia()) {
        return navigateTo('/login')
      }

      if (!rutaGestionPermitida(gestion.rol, to.path)) {
        return navigateTo('/')
      }
    }
    catch {
      return navigateTo(
        sesion.verificarVigencia() ? '/' : '/login',
      )
    }
  }
})
