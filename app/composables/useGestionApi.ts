import { crearGestionApi } from '~/utils/gestion-api'
import { ApiError } from '~/utils/api-error'
import { useGestionSessionStore } from '~/stores/gestion-session'

export function useGestionApi() {
  const config = useRuntimeConfig()
  const sesion = useGestionSessionStore()
  return crearGestionApi(config.public.gestionApiBase, () => {
    if (sesion.token && !sesion.verificarVigencia()) throw new ApiError(401, 'La sesión de Gestión venció.')
    return sesion.token
  })
}
