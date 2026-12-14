import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { mockNuxtImport } from '@nuxt/test-utils/runtime'
import { mount } from '@vue/test-utils'
import { defineComponent } from 'vue'
import { createRequire } from 'node:module'
import { crearGestionApi, fechaReintento, GestionRateLimitError } from '~/utils/gestion-api'
import { useEsperaGestion } from '~/composables/useEsperaGestion'
import { useGestionSessionStore } from '~/stores/gestion-session'
import { useGestionApi } from '~/composables/useGestionApi'
import { SESION_API, errorHttp } from './ayudas'

const mocks = vi.hoisted(() => ({ fetch: vi.fn(), raw: vi.fn(), navegar: vi.fn() }))
mockNuxtImport('$fetch', () => Object.assign(mocks.fetch, { raw: mocks.raw }))
mockNuxtImport('navigateTo', () => mocks.navegar)
mockNuxtImport('useToast', () => () => ({ add: vi.fn() }))

const perfil = { id: 'u1', nombre: 'Ana', apellido_paterno: 'Prueba', apellido_materno: null, correo_electronico: 'ana@example.test', rol_id: 4, activo: true, roles: { nombre: 'auxiliar administrativo' } }
const jwt = (exp: unknown) => `e30.${btoa(JSON.stringify({ exp })).replace(/=/g, '')}.firma`
const valido = () => jwt(Math.floor(Date.now() / 1000) + 3600)

beforeEach(() => {
  sessionStorage.clear()
  setActivePinia(createPinia())
  mocks.fetch.mockReset()
  mocks.raw.mockReset()
  mocks.navegar.mockReset()
  useRuntimeConfig().public.gestionApiBase = 'http://localhost:3000/api'
})
afterEach(() => { vi.useRealTimers() })

describe('Sesión y API de Gestión', () => {
  it('inicia sesión, consulta el rol real, separa tokens y restaura el almacenamiento', async () => {
    const token = valido()
    mocks.fetch.mockResolvedValueOnce(SESION_API)
    const original = useSessionStore()
    await original.iniciarSesion('original@example.test', 'contrasena')
    mocks.fetch.mockResolvedValueOnce({ access_token: token, usuario: perfil }).mockResolvedValueOnce(perfil)
    const gestion = useGestionSessionStore()
    await gestion.iniciarSesion('ana@example.test', 'contrasena')
    expect(gestion.rol).toBe('auxiliar administrativo')
    expect(gestion.estaVigente).toBe(true)
    expect(mocks.fetch.mock.calls[1]![1]).toMatchObject({ baseURL: 'http://localhost:3000/api', headers: {}, body: { correo_electronico: 'ana@example.test' } })
    expect(mocks.fetch.mock.calls[2]![1].headers.Authorization).toBe(`Bearer ${token}`)
    expect(sessionStorage.getItem('h3ga.sesion')).toContain(SESION_API.access_token)
    expect(sessionStorage.getItem('h3ga.gestion.sesion')).toContain(token)
    setActivePinia(createPinia())
    const restaurada = useGestionSessionStore()
    expect(restaurada.token).toBe(token)
    mocks.fetch.mockResolvedValueOnce({ ok: true })
    await useGestionApi().get('/prueba', { query: { pagina: 2 } })
    expect(mocks.fetch.mock.lastCall![1]).toMatchObject({ baseURL: 'http://localhost:3000/api', headers: { Authorization: `Bearer ${token}` }, query: { pagina: 2 } })
    restaurada.cerrarSesion()
    expect(sessionStorage.getItem('h3ga.gestion.sesion')).toBeNull()
    expect(sessionStorage.getItem('h3ga.sesion')).toContain(SESION_API.access_token)
    expect(original.token).toBe(SESION_API.access_token)
  })

  it('rechaza credenciales inválidas y fallos de perfil sin guardar una sesión parcial', async () => {
    const sesion = useGestionSessionStore()
    mocks.fetch.mockRejectedValueOnce(errorHttp(401, { message: 'Credenciales inválidas' }))
    await expect(sesion.iniciarSesion('a@example.test', 'invalida')).rejects.toMatchObject({ status: 401 })
    mocks.fetch.mockResolvedValueOnce({ access_token: valido(), usuario: perfil }).mockRejectedValueOnce(errorHttp(403, { message: 'Prohibido' }))
    await expect(sesion.iniciarSesion('a@example.test', 'contrasena')).rejects.toMatchObject({ status: 403 })
    expect(sesion.token).toBeNull()
    expect(sessionStorage.getItem('h3ga.gestion.sesion')).toBeNull()
    expect(mocks.navegar).not.toHaveBeenCalled()
  })

  it('rechaza tokens sin exp válido o vencidos', async () => {
    const sesion = useGestionSessionStore()
    for (const token of [jwt(null), jwt(0), jwt(Math.floor(Date.now() / 1000) - 1), 'malformado']) {
      mocks.fetch.mockResolvedValueOnce({ access_token: token, usuario: perfil })
      await expect(sesion.iniciarSesion('a@example.test', 'contrasena')).rejects.toMatchObject({ status: 401 })
    }
    expect(mocks.fetch).toHaveBeenCalledTimes(4)
  })

  it('no envía solicitudes sin configuración ni acepta rutas externas', async () => {
    await expect(crearGestionApi('', () => 'secreto').get('/auth/me')).rejects.toThrow('no está configurada')
    await expect(crearGestionApi('http://localhost:3000/api', () => 'secreto').get('//otro.example')).rejects.toThrow('Ruta')
    expect(mocks.fetch).not.toHaveBeenCalled()
  })

  it('maneja 401 y 403 sin cerrar ni redirigir la sesión original', async () => {
    mocks.fetch.mockResolvedValueOnce(SESION_API)
    const original = useSessionStore()
    await original.iniciarSesion('a@example.test', 'contrasena')
    const api = crearGestionApi('http://localhost:3000/api', () => 'token-gestion')
    for (const status of [401, 403]) {
      mocks.fetch.mockRejectedValueOnce(errorHttp(status, { message: 'Acceso denegado' }))
      await expect(api.get('/recurso')).rejects.toMatchObject({ status, mensaje: 'Acceso denegado' })
    }
    expect(original.token).toBe(SESION_API.access_token)
    expect(mocks.navegar).not.toHaveBeenCalled()
  })

  it('envía FormData y lee blobs y Content-Disposition', async () => {
    const api = crearGestionApi('http://localhost:3000/api', () => 'token-gestion')
    const form = new FormData()
    form.append('archivo', new Blob(['ejemplo']), 'ejemplo.txt')
    mocks.fetch.mockResolvedValue({})
    for (const metodo of ['post', 'put', 'patch'] as const) await api[metodo]('/archivo', form)
    await api.delete('/archivo')
    expect(mocks.fetch.mock.calls.slice(0, 3).every(c => c[1].body === form && !('Content-Type' in c[1].headers))).toBe(true)
    const blob = new Blob(['contenido'])
    mocks.raw.mockResolvedValue({ _data: blob, headers: new Headers({ 'content-disposition': "attachment; filename*=UTF-8''archivo%20uno.pdf" }) })
    await expect(api.obtenerArchivo('/archivo')).resolves.toEqual({ blob, nombre: 'archivo uno.pdf' })
  })

  it('interpreta Retry-After en segundos, fecha HTTP y usa un minuto si falta', () => {
    const ahora = Date.parse('2026-11-26T12:00:00Z')
    expect(fechaReintento('10', ahora)).toBe(ahora + 10_000)
    expect(fechaReintento('Thu, 26 Nov 2026 12:00:20 GMT', ahora)).toBe(ahora + 20_000)
    expect(fechaReintento(null, ahora)).toBe(ahora + 60_000)
    expect(fechaReintento('-1', ahora)).toBe(ahora + 60_000)
  })

  it('suspende los reintentos durante el plazo y libera el temporizador al desmontar', async () => {
    vi.useFakeTimers()
    let espera!: ReturnType<typeof useEsperaGestion>
    const w = mount(defineComponent({ setup() { espera = useEsperaGestion(); return () => null } }))
    expect(espera.registrar(new GestionRateLimitError('límite', Date.now() + 2000))).toBe(true)
    expect(espera.bloqueado()).toBe(true)
    await vi.advanceTimersByTimeAsync(2000)
    expect(espera.bloqueado()).toBe(false)
    espera.registrar(new GestionRateLimitError('límite', Date.now() + 2000))
    w.unmount()
    expect(vi.getTimerCount()).toBe(0)
    let restaurada!: ReturnType<typeof useEsperaGestion>
    const otra = mount(defineComponent({ setup() { restaurada = useEsperaGestion(); return () => null } }))
    expect(restaurada.bloqueado()).toBe(true)
    await vi.advanceTimersByTimeAsync(2000)
    expect(restaurada.bloqueado()).toBe(false)
    otra.unmount()
  })

  it('agrupa GET idénticos en curso, sin compartir consultas distintas', async () => {
    let resolver!: (dato: unknown) => void
    mocks.fetch.mockReturnValueOnce(new Promise(resolve => { resolver = resolve })).mockResolvedValueOnce({ valor: 2 })
    const api = crearGestionApi('http://localhost:3000/api', () => 'token')
    const uno = api.get('/clientes', { query: { page: 1, q: 'ana' } })
    const dos = api.get('/clientes', { query: { q: 'ana', page: 1 } })
    const otro = api.get('/clientes', { query: { page: 2, q: 'ana' } })
    expect(mocks.fetch).toHaveBeenCalledTimes(2)
    resolver({ valor: 1 })
    await expect(Promise.all([uno, dos, otro])).resolves.toEqual([{ valor: 1 }, { valor: 1 }, { valor: 2 }])
  })

  it('ofetch hace una sola invocación real al transporte ante 429', async () => {
    const req = createRequire(import.meta.url)
    const ofetch = createRequire(req.resolve('nuxt/package.json'))('ofetch') as { createFetch: (options: { fetch: typeof fetch }) => typeof $fetch }
    const transporte = vi.fn(async () => new Response(JSON.stringify({ message: 'Límite' }), { status: 429, headers: { 'content-type': 'application/json', 'retry-after': '5' } }))
    const real = ofetch.createFetch({ fetch: transporte as typeof fetch })
    await real('/clientes', { baseURL: 'http://localhost:3000/api', method: 'GET' }).catch(() => undefined)
    expect(transporte).toHaveBeenCalledTimes(2)
    transporte.mockClear()
    mocks.fetch.mockImplementation((...args: Parameters<typeof $fetch>) => real(...args))
    const api = crearGestionApi('http://localhost:3000/api', () => null)
    const antes = Date.now()
    const fallo = await api.get('/clientes').catch((e: unknown) => e)
    expect(transporte).toHaveBeenCalledTimes(1)
    expect(fallo).toBeInstanceOf(GestionRateLimitError)
    expect(fallo.reintentarEn).toBeGreaterThanOrEqual(antes + 5000)
    expect(mocks.fetch.mock.calls[0]![1]).toMatchObject({ retry: 1, retryStatusCodes: [408, 409, 425, 500, 502, 503, 504] })
  })
})
