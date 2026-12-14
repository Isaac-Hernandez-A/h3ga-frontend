import { ApiError } from '~/utils/api-error'
import { GestionRateLimitError, ESPERA_GESTION_PREDETERMINADA } from '~/utils/gestion-api'

// Solo se conserva el instante de reintento en la pestaña, sin consultas ni identidades.
const CLAVE = 'h3ga.gestion.reintentar-despues'
function leerHasta(): number {
  try {
    const valor = Number(sessionStorage.getItem(CLAVE))
    return Number.isSafeInteger(valor) && valor > Date.now() ? valor : 0
  }
  catch { return 0 }
}

export function useEsperaGestion() {
  const hasta = ref(leerHasta())
  const segundos = ref(0)
  let timer: ReturnType<typeof setTimeout> | undefined
  function actualizar() {
    clearTimeout(timer)
    segundos.value = Math.max(0, Math.ceil((hasta.value - Date.now()) / 1000))
    if (segundos.value) timer = setTimeout(actualizar, Math.min(1000, hasta.value - Date.now()))
    else {
      try { if (Number(sessionStorage.getItem(CLAVE)) <= Date.now()) sessionStorage.removeItem(CLAVE) }
      catch { /* Sin almacenamiento, la espera vive en memoria. */ }
    }
  }
  function registrar(error: unknown): boolean {
    if (!(error instanceof ApiError) || error.status !== 429) return false
    const plazo = error instanceof GestionRateLimitError ? error.reintentarEn : Date.now() + ESPERA_GESTION_PREDETERMINADA
    hasta.value = Math.max(hasta.value, leerHasta(), plazo)
    try { sessionStorage.setItem(CLAVE, String(hasta.value)) }
    catch { /* Sin almacenamiento, la espera vive en memoria. */ }
    actualizar()
    return true
  }
  function bloqueado() {
    hasta.value = Math.max(hasta.value, leerHasta())
    actualizar()
    return segundos.value > 0
  }
  onBeforeUnmount(() => clearTimeout(timer))
  actualizar()
  return { segundos, registrar, bloqueado }
}
