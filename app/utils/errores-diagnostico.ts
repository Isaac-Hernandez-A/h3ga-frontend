import type { ApiError } from '~/utils/api-error'

export const MENSAJE_OBJETIVO_REQUERIDO = 'Selecciona el objetivo del cliente para continuar.'
export const MENSAJE_DIAGNOSTICO_GENERICO = 'No se pudo guardar el diagnóstico. Revisa los datos e inténtalo de nuevo.'

// Campo del backend -> mensaje para el asesor (paso «Objetivo y estrategias aplicables»).
const MENSAJES_POR_CAMPO: Record<string, string> = {
  objetivo_cliente: MENSAJE_OBJETIVO_REQUERIDO,
  objetivo_ids: 'Revisa los servicios / estrategias seleccionados.',
  modalidades: 'Revisa las modalidades seleccionadas.',
}

// Nunca devuelve el texto crudo del backend (en inglés, con nombres de campo): solo mensajes conocidos o el genérico.
export function mensajeValidacionDiagnostico(error: ApiError): string {
  const conocidos = Object.keys(error.campos ?? {})
    .map(campo => MENSAJES_POR_CAMPO[campo])
    .filter((mensaje): mensaje is string => Boolean(mensaje))
  return conocidos.length > 0 ? [...new Set(conocidos)].join(' ') : MENSAJE_DIAGNOSTICO_GENERICO
}
