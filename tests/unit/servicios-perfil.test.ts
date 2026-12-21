import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import { mockNuxtImport, mountSuspended } from '@nuxt/test-utils/runtime'
import ServiciosClientePerfil from '~/components/servicios-complementarios/ServiciosClientePerfil.vue'
import type { ClienteBackend } from '~/types/modalidades-api'
import type { Cliente } from '~/types/cliente'
import { errorHttp, errorRed, stubFetch } from './ayudas'

const mocks = vi.hoisted(() => ({ toast: vi.fn() }))
// $fetch es un auto-import de Nuxt: se redirige al stub global que instala stubFetch().
mockNuxtImport('$fetch', () => (...args: unknown[]) => (globalThis as unknown as { $fetch: (...a: unknown[]) => unknown }).$fetch(...args))
mockNuxtImport('useToast', () => () => ({ add: mocks.toast }))

const ID = '11111111-1111-4111-8111-111111111111'
const OTRO_ID = '22222222-2222-4222-8222-222222222222'
const cliente: ClienteBackend = {
  id: ID, nombre: 'Cliente', apellido_paterno: 'Demo', apellido_materno: null,
  fecha_ingreso: null, nss: null, semanas_imss_reconocidas: null, afore: null, regimen_principal: null,
}
const datos = (id = ID, extra: Partial<Cliente> = {}): Cliente => ({
  id, nombre: 'Cliente', apellido_paterno: 'Demo', apellido_materno: '', referido_por: 'Ninguno', telefono: '998 555 0101',
  asesor_id: '33333333-3333-4333-8333-333333333333', fecha_ingreso: '2026-01-10', correo_electronico: 'cliente@ejemplo.test',
  curp: 'AAAA800101HQRXXX01', rfc: 'AAAA800101AB1', fecha_nacimiento: '1964-11-05', estado_civil: 'casado',
  dependientes_economicos: 0, regimen_id: 1, nss: '00000000103', ley_probable_id: 2, semanas_imss_reconocidas: 520,
  semanas_a_recuperar: 25, tiene_issste: 'no', afore_id: 3, observaciones_generales: '', requiere_contadora: 'no',
  sexo: 'hombre', ocupacion: null, domicilio: 'Calle 13 #103', estado: 'Quintana Roo', subdelegacion_imss_probable: 'Subdelegación 1',
  cambio_afore: 'no', ine: 'INE0000000001', objetivo_cliente: 'pensionarse_asap', ...extra,
})

const montar = (props: { cliente?: ClienteBackend } = {}) =>
  mountSuspended(ServiciosClientePerfil, { props: { cliente: props.cliente ?? cliente, seguimiento: [], asesor: 'Asesor Demo' } })
const rutasPedidas = (m: ReturnType<typeof stubFetch>) => m.mock.calls.map(([ruta]) => ruta)

describe('perfil del cliente en Servicios complementarios', () => {
  const consola = { log: vi.spyOn(console, 'log'), warn: vi.spyOn(console, 'warn'), error: vi.spyOn(console, 'error'), info: vi.spyOn(console, 'info') }

  beforeEach(() => {
    mocks.toast.mockReset()
    for (const espia of Object.values(consola)) espia.mockClear()
  })
  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('pide exactamente una vez GET /ruta/clientes/:id y nada más', async () => {
    const m = stubFetch(() => Promise.resolve(datos()))
    await montar()
    await flushPromises()
    expect(m).toHaveBeenCalledTimes(1)
    expect(rutasPedidas(m)).toEqual([`/ruta/clientes/${ID}`])
    expect(m.mock.calls[0]![1]).toMatchObject({ retry: 0 })
    expect((m.mock.calls[0]![1] as { method?: string }).method ?? 'GET').toBe('GET')
  })

  it('muestra los datos reales del cliente y no deja "No disponible" donde hay dato', async () => {
    stubFetch(() => Promise.resolve(datos()))
    const wrapper = await montar()
    await flushPromises()
    const texto = wrapper.text()
    for (const esperado of [
      '998 555 0101', 'cliente@ejemplo.test', 'Calle 13 #103, Quintana Roo', '05/11/1964', 'WhatsApp: 9985550101',
      'Pensionarse lo antes posible', '00000000103', 'AAAA800101HQRXXX01', 'AAAA800101AB1', 'Subdelegación 1', 'INE0000000001',
    ]) expect(texto, esperado).toContain(esperado)
    expect(texto).toMatch(/\d+ años/)
    expect(texto).not.toContain('Teléfono: No disponible')
    expect(texto).not.toContain('Correo: No disponible')
    expect(texto).not.toContain('Fecha de nacimiento: No disponible')
    expect(wrapper.find('[data-perfil-error]').exists()).toBe(false)
  })

  it('no repite la petición cuando cambian las propiedades pero el cliente es el mismo', async () => {
    const m = stubFetch(() => Promise.resolve(datos()))
    const wrapper = await montar()
    await flushPromises()
    await wrapper.setProps({ cliente: { ...cliente, nombre: 'Otro nombre' }, asesor: 'Otra persona' })
    await flushPromises()
    expect(m).toHaveBeenCalledTimes(1)
  })

  it('al cambiar de cliente pide solo el nuevo e ignora la respuesta tardía del anterior', async () => {
    let soltarPrimero: (valor: Cliente) => void = () => {}
    const m = stubFetch((ruta) => ruta === `/ruta/clientes/${ID}`
      ? new Promise<Cliente>((resolver) => { soltarPrimero = resolver })
      : Promise.resolve(datos(OTRO_ID, { telefono: '998 555 0202' })))
    const wrapper = await montar()
    await wrapper.setProps({ cliente: { ...cliente, id: OTRO_ID } })
    await flushPromises()
    soltarPrimero(datos(ID, { telefono: '998 555 0101' }))
    await flushPromises()
    expect(rutasPedidas(m)).toEqual([`/ruta/clientes/${ID}`, `/ruta/clientes/${OTRO_ID}`])
    expect(wrapper.text()).toContain('998 555 0202')
    expect(wrapper.text()).not.toContain('998 555 0101')
  })

  it.each([
    { nombre: '404', error: () => errorHttp(404, { message: 'Cliente no encontrado' }) },
    { nombre: '403', error: () => errorHttp(403, { message: 'Forbidden' }) },
    { nombre: 'red', error: () => errorRed() },
  ])('si la petición falla ($nombre) deja "No disponible", avisa en línea y no usa toast ni role="alert"', async ({ error }) => {
    const m = stubFetch(() => Promise.reject(error()))
    const wrapper = await montar()
    await flushPromises()
    expect(m).toHaveBeenCalledTimes(1)
    const texto = wrapper.text()
    expect(texto).toContain('Teléfono: No disponible')
    expect(texto).toContain('Correo: No disponible')
    expect(texto).toContain('Cliente Demo')
    const aviso = wrapper.find('[data-perfil-error]')
    expect(aviso.exists()).toBe(true)
    expect(aviso.text()).toContain('No se pudieron cargar los datos del cliente')
    expect(aviso.find('button').text()).toContain('Reintentar')
    expect(wrapper.find('[role="alert"]').exists()).toBe(false)
    expect(mocks.toast).not.toHaveBeenCalled()
  })

  it('Reintentar vuelve a pedir una vez y, si responde, muestra los datos y quita el aviso', async () => {
    let intento = 0
    const m = stubFetch(() => ++intento === 1 ? Promise.reject(errorHttp(404)) : Promise.resolve(datos()))
    const wrapper = await montar()
    await flushPromises()
    await wrapper.find('[data-perfil-error] button').trigger('click')
    await flushPromises()
    expect(m).toHaveBeenCalledTimes(2)
    expect(wrapper.text()).toContain('998 555 0101')
    expect(wrapper.find('[data-perfil-error]').exists()).toBe(false)
  })

  it('no escribe nada en la consola con datos del cliente', async () => {
    stubFetch(() => Promise.resolve(datos()))
    await montar()
    await flushPromises()
    for (const [nombre, espia] of Object.entries(consola)) expect(espia, nombre).not.toHaveBeenCalled()
  })
})
