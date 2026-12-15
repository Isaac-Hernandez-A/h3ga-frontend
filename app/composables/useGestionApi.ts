
import { crearGestionApi } from '~/utils/gestion-api'
import { ApiError } from '~/utils/api-error'
import { useSessionStore } from '~/stores/session'

export function useGestionApi() {
  const config = useRuntimeConfig()
  const sesion = useSessionStore()

  return crearGestionApi(config.public.apiBase, () => {
    if (sesion.token && !sesion.verificarVigencia()) {
      throw new ApiError(401, 'La sesión venció.')
    }

    return sesion.token
  })
}