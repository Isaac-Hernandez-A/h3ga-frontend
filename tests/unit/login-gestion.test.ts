import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia, type Pinia } from 'pinia'
import { flushPromises } from '@vue/test-utils'
import { mockNuxtImport, mountSuspended } from '@nuxt/test-utils/runtime'
import Login from '~/pages/login.vue'
import Layout from '~/layouts/default.vue'
import auth from '~/middleware/auth.global'
import { useGestionSessionStore } from '~/stores/gestion-session'
import { errorHttp, SESION_API, stubFetch } from './ayudas'

const mocks = vi.hoisted(() => ({ navegar: vi.fn() }))
mockNuxtImport('navigateTo', () => mocks.navegar)
mockNuxtImport('$fetch', () => (...args: unknown[]) => (globalThis as unknown as { $fetch: (...a: unknown[]) => unknown }).$fetch(...args))
mockNuxtImport('useToast', () => () => ({ add: vi.fn() }))

const perfil = { id: SESION_API.usuario.id, nombre: 'Ana', apellido_paterno: 'Prueba', apellido_materno: null, correo_electronico: 'ana@example.test', rol_id: 3, activo: true, roles: { nombre: 'auxiliar administrativo' } }
const respuesta = (rol: 'asesor' | 'auxiliar' | 'supervisor' = 'auxiliar') => ({ ...SESION_API, usuario: { ...SESION_API.usuario, rol } })

async function montar() {
  setActivePinia(useNuxtApp().$pinia as Pinia)
  useSessionStore().cerrarSesion()
  mocks.navegar.mockClear()
  return mountSuspended(Login)
}

describe('Login con backend unificado', () => {
  beforeEach(() => {
    sessionStorage.clear()
    mocks.navegar.mockReset()
    useRuntimeConfig().public.apiBase = 'http://localhost:3000/api'
  })

  it('autentica en la API única, guarda la sesión principal y no muestra selector', async () => {
    const fetch = stubFetch(() => Promise.resolve(respuesta()))
    const w = await montar()
    expect(w.find('select[name="servidor"]').exists()).toBe(false)
    await w.get('input[type="email"]').setValue('ana@example.test')
    await w.get('input[name="contrasena"]').setValue('contrasena')
    await w.get('form').trigger('submit')
    await flushPromises()
    expect(fetch).toHaveBeenCalledTimes(1)
    expect(fetch.mock.calls[0]![0]).toBe('/ruta/auth/login')
    expect(fetch.mock.calls[0]![1]).toMatchObject({ baseURL: 'http://localhost:3000/api', body: { correo_electronico: 'ana@example.test', contrasena: 'contrasena' } })
    expect(useSessionStore().token).toBe(SESION_API.access_token)
    expect(sessionStorage.getItem('h3ga.sesion')).toContain(SESION_API.access_token)
    expect(mocks.navegar).toHaveBeenCalledWith('/')
    w.unmount()
  })

  it('muestra credenciales incorrectas sin crear una sesión', async () => {
    stubFetch(() => Promise.reject(errorHttp(401, { message: 'Credenciales inválidas' })))
    const w = await montar()
    await w.get('input[type="email"]').setValue('ana@example.test')
    await w.get('input[name="contrasena"]').setValue('invalida')
    await w.get('form').trigger('submit')
    await flushPromises()
    expect(w.text()).toContain('Correo o contraseña incorrectos')
    expect(useSessionStore().token).toBeNull()
    expect(sessionStorage.getItem('h3ga.sesion')).toBeNull()
    w.unmount()
  })

  it('el encabezado usa el perfil y al salir cierra la sesión principal', async () => {
    await montar()
    stubFetch(ruta => Promise.resolve(ruta === '/auth/me' ? perfil : respuesta()))
    await useSessionStore().iniciarSesion('ana@example.test', 'contrasena')
    await useGestionSessionStore().cargarPerfil()
    const w = await mountSuspended(Layout)
    expect(w.text()).toContain('Ana Prueba')
    await w.get('button[aria-label="Cerrar sesión"]').trigger('click')
    await vi.waitFor(() => expect(document.querySelector('[role="dialog"] [data-accion="confirmar-cerrar-sesion"]')).not.toBeNull())
    document.querySelector<HTMLElement>('[role="dialog"] [data-accion="confirmar-cerrar-sesion"]')!.click()
    await vi.waitFor(() => expect(useSessionStore().token).toBeNull())
    expect(useGestionSessionStore().token).toBeNull()
    expect(sessionStorage.getItem('h3ga.sesion')).toBeNull()
    expect(mocks.navegar).toHaveBeenCalledWith('/login')
    w.unmount()
  })
})

describe('Acceso de Gestión con sesión unificada', () => {
  beforeEach(() => {
    sessionStorage.clear()
    setActivePinia(createPinia())
    mocks.navegar.mockReset()
    mocks.navegar.mockImplementation((ruta: string) => ruta)
    useRuntimeConfig().public.apiBase = 'http://localhost:3000/api'
  })

  const destino = (ruta: string) => auth({ path: ruta, meta: { auth: false } } as never, {} as never)

  it('nunca deja pasar sin autenticación', async () => {
    expect(await destino('/gestion-documental')).toBe('/login')
  })

  it.each([
    ['asesor', 'asesor', '/gestion-auxiliar', '/gestion-documental'],
    ['auxiliar', 'auxiliar administrativo', '/gestion-documental', '/gestion-auxiliar'],
    ['supervisor', 'administrador', '/formatos-institucionales', '/gestion-documental'],
  ] as const)('respeta las rutas de %s con el perfil %s', async (rol, nombreRol, permitida, denegada) => {
    const p = { ...perfil, roles: { nombre: nombreRol } }
    stubFetch(ruta => Promise.resolve(ruta === '/auth/me' ? p : respuesta(rol)))
    await useSessionStore().iniciarSesion('ana@example.test', 'contrasena')
    expect(await destino(permitida)).toBeUndefined()
    expect(await destino(denegada)).toBe('/')
    expect(await destino('/login')).toBe('/')
    setActivePinia(createPinia())
    expect(useSessionStore().token).toBe(SESION_API.access_token)
    expect(await destino(permitida)).toBeUndefined()
    useSessionStore().cerrarSesion()
    expect(await destino(permitida)).toBe('/login')
  })

  it('mantiene las rutas generales permitidas por el rol principal', async () => {
    stubFetch(() => Promise.resolve(respuesta('asesor')))
    await useSessionStore().iniciarSesion('ana@example.test', 'contrasena')
    for (const ruta of ['/clientes', '/agenda', '/avisos', '/reportes', '/modalidades']) {
      expect(await destino(ruta)).toBeUndefined()
    }
  })

  it('rechaza un perfil no autorizado para Gestión', async () => {
    const p = { ...perfil, roles: { nombre: 'administrador financiero' } }
    stubFetch(ruta => Promise.resolve(ruta === '/auth/me' ? p : respuesta('auxiliar')))
    await useSessionStore().iniciarSesion('ana@example.test', 'contrasena')
    expect(await destino('/gestion-documental')).toBe('/')
  })
})
