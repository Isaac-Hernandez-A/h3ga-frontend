import { rutaPermitida } from '~/utils/permisos'
import { rutaGestionPermitida, puedeEntrarGestion, rutaInicioGestion } from '~/utils/permisos-gestion'
import { useBackendActivoStore } from '~/stores/backend-activo'
import { useGestionSessionStore } from '~/stores/gestion-session'
import { esEntornoDesarrollo } from '~/utils/entorno-desarrollo'

// Sin sesión: todo va a /login. Con sesión: /login y las rutas que el rol no tiene van al inicio ('/'),
// que cualquier rol puede ver, así que nunca hay un bucle de redirecciones.
export default defineNuxtRouteMiddleware((to) => {
  const backend = useBackendActivoStore()
  if ((esEntornoDesarrollo() || !!useRuntimeConfig().public.gestionApiBase) && backend.activo === 'gestion') {
    const gestion = useGestionSessionStore()
    const autorizado = gestion.verificarVigencia() && puedeEntrarGestion(gestion.rol)
    if (!autorizado) return to.path === '/login' ? undefined : navigateTo('/login')
    if (to.path === '/login' || !rutaGestionPermitida(gestion.rol, to.path)) return navigateTo(rutaInicioGestion(gestion.rol))
    return
  }
  if ((esEntornoDesarrollo() || !!useRuntimeConfig().public.gestionApiBase) && backend.activo === 'ninguno') return to.path === '/login' ? undefined : navigateTo('/login')
  const sesion = useSessionStore()
  const hayRol = sesion.verificarVigencia() ? sesion.usuario?.rol : undefined

  if (!hayRol) {
    return to.path === '/login' ? undefined : navigateTo('/login')
  }
  if (to.path === '/login' || !rutaPermitida(hayRol, to.path)) {
    return navigateTo('/')
  }
})
