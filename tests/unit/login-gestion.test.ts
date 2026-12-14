import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia, type Pinia } from 'pinia'
import { flushPromises } from '@vue/test-utils'
import { mockNuxtImport, mountSuspended } from '@nuxt/test-utils/runtime'
import Login from '~/pages/login.vue'
import Layout from '~/layouts/default.vue'
import auth from '~/middleware/auth.global'
import { useBackendActivoStore } from '~/stores/backend-activo'
import { useGestionSessionStore } from '~/stores/gestion-session'
import { errorHttp, SESION_API, stubFetch } from './ayudas'

const mocks = vi.hoisted(() => ({ navegar: vi.fn() }))
vi.mock('~/utils/entorno-desarrollo', () => ({ esEntornoDesarrollo: () => true }))
mockNuxtImport('navigateTo', () => mocks.navegar)
mockNuxtImport('$fetch', () => (...args: unknown[]) => (globalThis as unknown as { $fetch: (...a: unknown[]) => unknown }).$fetch(...args))
mockNuxtImport('useToast', () => () => ({ add: vi.fn() }))

const token = () => `e30.${btoa(JSON.stringify({ exp: Math.floor(Date.now() / 1000) + 3600 })).replace(/=/g, '')}.firma`
const perfil = { id: 'u1', nombre: 'Ana', apellido_paterno: 'Prueba', apellido_materno: null, correo_electronico: 'ana@example.test', rol_id: 3, activo: true, roles: { nombre: 'auxiliar administrativo' } }

async function montar() {
  setActivePinia(useNuxtApp().$pinia as Pinia)
  useGestionSessionStore().cerrarSesion()
  useBackendActivoStore().seleccionar('original')
  useSessionStore().cerrarSesion()
  mocks.navegar.mockClear()
  return mountSuspended(Login)
}

describe('Login con selector de backend en desarrollo', () => {
  beforeEach(() => {
    sessionStorage.clear()
    mocks.navegar.mockReset()
    useRuntimeConfig().public.gestionApiBase = 'http://localhost:3000/api'
  })

  it('selecciona Gestión, limpia contraseña y autentica solo en ese backend', async () => {
    const t = token()
    const fetch = stubFetch((ruta) => Promise.resolve(ruta === '/auth/login' ? { access_token: t, usuario: perfil } : perfil))
    const w = await montar()
    expect(w.get('select[name="servidor"]').element.value).toBe('original')
    await w.get('input[name="contrasena"]').setValue('anterior')
    await w.get('select[name="servidor"]').setValue('gestion')
    expect(w.get('input[name="contrasena"]').element.value).toBe('')
    await w.get('input[type="email"]').setValue('ana@example.test')
    await w.get('input[name="contrasena"]').setValue('contrasena')
    await w.get('form').trigger('submit')
    await flushPromises()
    expect(fetch).toHaveBeenCalledTimes(2)
    for (const [, opciones] of fetch.mock.calls as [string, { baseURL: string }][]) expect(opciones.baseURL).toBe('http://localhost:3000/api')
    expect(useBackendActivoStore().activo).toBe('gestion')
    expect(useGestionSessionStore().token).toBe(t)
    expect(useSessionStore().token).toBeNull()
    expect(mocks.navegar).toHaveBeenCalledWith('/gestion-documental')
  })

  it('conserva el backend original por defecto y no usa Gestión', async () => {
    const fetch = stubFetch(() => Promise.resolve(SESION_API))
    const w = await montar()
    await w.get('input[type="email"]').setValue('ana@example.test')
    await w.get('input[name="contrasena"]').setValue('contrasena')
    await w.get('form').trigger('submit')
    await flushPromises()
    expect(fetch).toHaveBeenCalledTimes(1)
    expect(fetch.mock.calls[0]![1]).toMatchObject({ baseURL: useRuntimeConfig().public.apiBase })
    expect(useGestionSessionStore().token).toBeNull()
    expect(mocks.navegar).toHaveBeenCalledWith('/')
  })

  it('muestra credenciales incorrectas y limpia el error al cambiar de servidor', async () => {
    stubFetch(() => Promise.reject(errorHttp(401, { message: 'Credenciales inválidas' })))
    const w = await montar()
    await w.get('select[name="servidor"]').setValue('gestion')
    await w.get('input[type="email"]').setValue('ana@example.test')
    await w.get('input[name="contrasena"]').setValue('invalida')
    await w.get('form').trigger('submit')
    await flushPromises()
    expect(w.text()).toContain('Correo o contraseña incorrectos')
    await w.get('select[name="servidor"]').setValue('original')
    expect(w.text()).not.toContain('Correo o contraseña incorrectos')
    expect(w.get('input[name="contrasena"]').element.value).toBe('')
  })

  it('el encabezado identifica Gestión y cierra solo esa sesión', async () => {
    await montar()
    const t = token()
    stubFetch(ruta => Promise.resolve(ruta === '/auth/login' ? SESION_API : []))
    await useSessionStore().iniciarSesion('original@example.test', 'contrasena')
    stubFetch(ruta => Promise.resolve(ruta === '/auth/login' ? { access_token: t, usuario: perfil } : perfil))
    await useGestionSessionStore().iniciarSesion('ana@example.test', 'contrasena')
    useBackendActivoStore().seleccionar('gestion')
    const w = await mountSuspended(Layout)
    expect(w.text()).toContain('Backend de Gestión')
    expect(w.findAll('nav a').map(a => a.attributes('href'))).toEqual(['/gestion-documental'])
    await w.get('button[aria-label="Cerrar sesión"]').trigger('click')
    await vi.waitFor(() => expect(document.querySelector('[role="dialog"] [data-accion="confirmar-cerrar-sesion"]')).not.toBeNull())
    document.querySelector<HTMLElement>('[role="dialog"] [data-accion="confirmar-cerrar-sesion"]')!.click()
    await vi.waitFor(() => expect(useGestionSessionStore().token).toBeNull())
    expect(useSessionStore().token).toBe(SESION_API.access_token)
    expect(useBackendActivoStore().activo).toBe('ninguno')
    expect(mocks.navegar).toHaveBeenCalledWith('/login')
    w.unmount()
  })
})

describe('Acceso de Gestión', () => {
  beforeEach(() => {
    sessionStorage.clear()
    setActivePinia(createPinia())
    mocks.navegar.mockReset()
    mocks.navegar.mockImplementation((ruta: string) => ruta)
    useRuntimeConfig().public.gestionApiBase = 'http://localhost:3000/api'
  })

  const destino = (ruta: string) => auth({ path: ruta, meta: { auth: false } } as never, {} as never)

  it('nunca deja pasar el bypass sin autenticación', () => {
    expect(destino('/gestion-documental')).toBe('/login')
  })

  it.each(['asesor', 'auxiliar administrativo'])('restringe rutas y restaura selección para %s', async (rol) => {
    const usuario = { ...perfil, roles: { nombre: rol } }
    const t = token()
    stubFetch(ruta => Promise.resolve(ruta === '/auth/login' ? { access_token: t, usuario } : usuario))
    await useGestionSessionStore().iniciarSesion('ana@example.test', 'contrasena')
    useBackendActivoStore().seleccionar('gestion')
    expect(destino('/gestion-documental')).toBeUndefined()
    const inicio = rol === 'asesor' ? '/modalidades' : '/gestion-documental'
    expect(destino('/clientes')).toBe(inicio)
    expect(destino('/gestion-documental/1')).toBe(inicio)
    expect(destino('/login')).toBe(inicio)
    setActivePinia(createPinia())
    expect(useBackendActivoStore().activo).toBe('gestion')
    expect(useGestionSessionStore().token).toBe(t)
    expect(destino('/gestion-documental')).toBeUndefined()
    useGestionSessionStore().cerrarSesion()
    expect(destino('/gestion-documental')).toBe('/login')
  })

  it('rechaza roles no autorizados para la pantalla', async () => {
    const usuario = { ...perfil, roles: { nombre: 'administrador financiero' } }
    stubFetch(ruta => Promise.resolve(ruta === '/auth/login' ? { access_token: token(), usuario } : usuario))
    await useGestionSessionStore().iniciarSesion('ana@example.test', 'contrasena')
    useBackendActivoStore().seleccionar('gestion')
    expect(destino('/gestion-documental')).toBe('/login')
  })
})
