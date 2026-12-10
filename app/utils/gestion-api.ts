import { ApiError } from '~/utils/api-error'
import type { GestionErrorRespuesta } from '~/types/gestion-sesion'

type Consulta = Record<string, string | number | boolean | undefined>
type Metodo = 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE'
interface ErrorFetch { response?: { status?: number, _data?: unknown, headers?: Headers }, data?: unknown, statusCode?: number }

export const ESPERA_GESTION_PREDETERMINADA = 60_000
// Se preserva la compatibilidad con los consumidores existentes de ApiError.
export class GestionRateLimitError extends ApiError {
  constructor(mensaje: string, readonly reintentarEn: number) { super(429, mensaje) }
}

export function fechaReintento(cabecera: string | null, ahora = Date.now()): number {
  if (cabecera !== null && /^\s*\d+\s*$/.test(cabecera)) {
    const segundos = Number(cabecera.trim())
    if (Number.isSafeInteger(segundos) && Number.isSafeInteger(ahora + segundos * 1000)) return ahora + segundos * 1000
  }
  if (cabecera && /^(?:mon|tue|wed|thu|fri|sat|sun)[a-z]*[\s,]/i.test(cabecera.trim())) {
    const fecha = Date.parse(cabecera)
    if (Number.isFinite(fecha)) return Math.max(ahora, fecha)
  }
  return ahora + ESPERA_GESTION_PREDETERMINADA
}

// Ofetch conserva un reintento para GET de otros errores transitorios, pero no para 429.
const ESTADOS_REINTENTABLES = [408, 409, 425, 500, 502, 503, 504]

function nombreArchivo(cabecera: string | null): string | null {
  if (!cabecera) return null
  const codificado = /filename\*=UTF-8''([^;]+)/i.exec(cabecera)?.[1]
  if (codificado) {
    try { return decodeURIComponent(codificado) }
    catch { return codificado }
  }
  return /filename="?([^";]+)"?/i.exec(cabecera)?.[1] ?? null
}

async function convertirError(error: unknown): Promise<ApiError> {
  const e = (error ?? {}) as ErrorFetch
  const status = e.response?.status ?? e.statusCode ?? 0
  let datos = e.data ?? e.response?._data
  if (datos instanceof Blob) {
    try { datos = JSON.parse(await datos.text()) as unknown }
    catch { datos = undefined }
  }
  const cuerpo = datos && typeof datos === 'object' ? datos as GestionErrorRespuesta : undefined
  const mensaje = Array.isArray(cuerpo?.message) ? cuerpo.message.join('; ') : cuerpo?.message
  const descripcion = mensaje ?? (status ? `Error ${status}` : 'No se pudo conectar con el servidor de Gestión.')
  if (status === 429) return new GestionRateLimitError(descripcion, fechaReintento(e.response?.headers?.get('retry-after') ?? null))
  return new ApiError(status, descripcion)
}

// Transporte independiente de Pinia: permite autenticar sin inicialización circular.
export function crearGestionApi(base: string, obtenerToken: () => string | null) {
  const pendientes = new Map<string, Promise<unknown>>()
  let tokenPendiente: string | null = null
  function opciones(ruta: string) {
    if (!base.trim()) throw new ApiError(0, 'La dirección del backend de Gestión no está configurada.')
    // No enviar credenciales a URLs arbitrarias ni permitir escapar de la base configurada.
    if (!/^\/(?!\/)/.test(ruta) || ruta.includes('\\') || ruta.split(/[?#]/, 1)[0]!.split('/').some(s => s === '..' || /%2e|%2f|%5c/i.test(s))) throw new ApiError(0, 'Ruta de Gestión no válida.')
    const token = obtenerToken()
    const headers: Record<string, string> = token ? { Authorization: `Bearer ${token}` } : {}
    return { baseURL: base, headers }
  }

  async function pedir<T>(method: Metodo, ruta: string, extra: { body?: unknown, query?: Consulta } = {}): Promise<T> {
    const config = opciones(ruta)
    const token = config.headers.Authorization ?? null
    if (tokenPendiente !== token) { pendientes.clear(); tokenPendiente = token }
    const clave = method === 'GET' ? JSON.stringify([ruta, Object.entries(extra.query ?? {}).filter(([, v]) => v !== undefined).sort(([a], [b]) => a.localeCompare(b))]) : null
    if (clave && pendientes.has(clave)) return pendientes.get(clave) as Promise<T>
    const solicitud = ejecutar<T>()
    if (clave) pendientes.set(clave, solicitud)
    try {
      return await solicitud
    }
    finally { if (clave && pendientes.get(clave) === solicitud) pendientes.delete(clave) }
    async function ejecutar<R>(): Promise<R> {
      try {
        return await $fetch<R>(ruta, { ...config, method, ...extra, retry: method === 'GET' ? 1 : 0, retryStatusCodes: ESTADOS_REINTENTABLES } as Parameters<typeof $fetch>[1]) as R
      }
      catch (error) { throw await convertirError(error) }
    }
  }

  async function obtenerArchivo(ruta: string, nombreSugerido = 'descarga'): Promise<{ blob: Blob, nombre: string }> {
    const config = opciones(ruta)
    try {
      const respuesta = await $fetch.raw<Blob>(ruta, { ...config, responseType: 'blob', retry: 1, retryStatusCodes: ESTADOS_REINTENTABLES })
      if (!(respuesta._data instanceof Blob)) throw new Error('La respuesta no contiene un archivo.')
      return { blob: respuesta._data, nombre: nombreArchivo(respuesta.headers.get('content-disposition')) ?? nombreSugerido }
    }
    catch (error) { throw await convertirError(error) }
  }

  async function descargar(ruta: string, nombreSugerido = 'descarga') {
    const { blob, nombre } = await obtenerArchivo(ruta, nombreSugerido)
    const url = URL.createObjectURL(blob)
    const enlace = document.createElement('a')
    enlace.href = url
    enlace.download = nombre
    document.body.appendChild(enlace)
    enlace.click()
    enlace.remove()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
    return nombre
  }

  return {
    get: <T>(ruta: string, opciones: { query?: Consulta } = {}) => pedir<T>('GET', ruta, opciones),
    post: <T>(ruta: string, body?: unknown) => pedir<T>('POST', ruta, { body }),
    put: <T>(ruta: string, body?: unknown) => pedir<T>('PUT', ruta, { body }),
    patch: <T>(ruta: string, body?: unknown) => pedir<T>('PATCH', ruta, { body }),
    delete: <T = void>(ruta: string) => pedir<T>('DELETE', ruta),
    obtenerArchivo,
    descargar,
  }
}
