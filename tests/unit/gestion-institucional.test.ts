import { beforeEach, describe, expect, it, vi } from 'vitest'
import { mockNuxtImport, mountSuspended } from '@nuxt/test-utils/runtime'
import Detalle from '~/pages/gestion-documental/[id].vue'
import { ApiError } from '~/utils/api-error'

const id = '11111111-1111-4111-8111-111111111111'
const otroId = '22222222-2222-4222-8222-222222222222'

const mocks = await vi.hoisted(async () => {
  const { reactive } = await import('vue')
  return {
    get: vi.fn(),
    descargar: vi.fn(),
    obtenerArchivo: vi.fn(),
    eliminar: vi.fn(),
    sesion: reactive({} as Record<string, unknown>),
    backend: reactive({} as Record<string, unknown>),
    ruta: reactive({ params: { id: '11111111-1111-4111-8111-111111111111' } }),
  }
})

vi.mock('~/composables/useGestionApi', () => ({ useGestionApi: () => ({ get: mocks.get, descargar: mocks.descargar, obtenerArchivo: mocks.obtenerArchivo, delete: mocks.eliminar }) }))
vi.mock('~/stores/gestion-session', () => ({ useGestionSessionStore: () => mocks.sesion }))
vi.mock('~/stores/backend-activo', () => ({ useBackendActivoStore: () => mocks.backend }))
mockNuxtImport('useRoute', () => () => mocks.ruta)
mockNuxtImport('useToast', () => () => ({ add: vi.fn() }))

const estatusBase = [
  { id: 1, nombre: 'No aplica', categoria: 'no_aplica' },
  { id: 2, nombre: 'Por iniciar', categoria: 'pendiente' },
]

function clienteDe(clienteId: string) {
  return { id: clienteId, nombre: 'Cliente', apellido_paterno: 'Ejemplo', apellido_materno: null, asesor_id: 'asesor' }
}

function institucionalDe(clienteId: string, datos: Partial<Record<string, unknown>> = {}) {
  return {
    cliente_id: clienteId,
    regimen: null,
    primer_alta_imss: null,
    ultima_baja_laboral: { fecha: null, ultimo_patron: null },
    conservacion_derechos: { fecha_vencimiento: null, tiene_conservacion_derechos: null, dentro_de_conservacion: null },
    cita_imss: { subdelegacion: null, fecha: null },
    semanas: { a_recuperar: null, efectivas_pension: null, imss_reconocidas: null },
    ...datos,
  }
}

function configurar(institucionales: Record<string, unknown> = {}) {
  mocks.get.mockImplementation((ruta: string) => {
    const clienteId = /clientes\/([0-9a-f-]+)/i.exec(ruta)?.[1] ?? id
    if (ruta.endsWith('/expediente')) return Promise.resolve(clienteDe(clienteId))
    if (ruta.endsWith('/datos-institucionales')) return Promise.resolve(institucionales[clienteId] ?? institucionalDe(clienteId))
    if (ruta.endsWith('/documentos')) return Promise.resolve([])
    if (ruta === `/ruta/clientes/${clienteId}`) return Promise.resolve({ id: clienteId, telefono: null, correo_electronico: null })
    if (ruta === '/catalogos/afores') return Promise.resolve([])
    if (ruta === `/clientes/${clienteId}/etapas`) return Promise.resolve({ avance_global: 0, etapas: [] })
    if (ruta === '/catalogos/estatus') return Promise.resolve(estatusBase)
    if (ruta === '/gestion/auxiliares/tareas') return Promise.resolve([])
    return Promise.reject(new Error(`Ruta inesperada: ${ruta}`))
  })
}

const llamadas = (ruta: string) => mocks.get.mock.calls.filter(([r]) => r === ruta).length

async function abrir() {
  const w = await mountSuspended(Detalle)
  await vi.waitFor(() => expect(w.text()).toContain('Cliente Ejemplo'))
  await w.findAll('button').find(b => b.text().includes('Fechas institucionales'))!.trigger('click')
  return w
}

beforeEach(() => {
  sessionStorage.removeItem('h3ga.gestion.reintentar-despues')
  mocks.get.mockReset()
  mocks.descargar.mockReset()
  mocks.obtenerArchivo.mockReset()
  mocks.eliminar.mockReset()
  mocks.sesion.token = 'token'
  mocks.sesion.rol = 'asesor'
  mocks.sesion.usuario = { id: 'asesor', nombre: 'Ana', apellido_paterno: 'Prueba', apellido_materno: null }
  mocks.sesion.verificarVigencia = () => true
  mocks.backend.activo = 'gestion'
  mocks.ruta.params.id = id
})

describe('Datos institucionales de Gestión Documental', () => {
  it('muestra el contrato completo con fechas legibles, ceros y estados de validación', async () => {
    configurar({
      [id]: institucionalDe(id, {
        regimen: { id: 73, nombre: 'Ley 73' },
        primer_alta_imss: '1988-03-15T00:00:00.000Z',
        ultima_baja_laboral: { fecha: '2024-03-15T00:00:00.000Z', ultimo_patron: 'Embotelladora del Sur' },
        conservacion_derechos: { fecha_vencimiento: '2026-10-15T00:00:00.000Z', tiene_conservacion_derechos: 'si', dentro_de_conservacion: 'requiere_validar' },
        cita_imss: { subdelegacion: 'Subdelegación Centro', fecha: '2026-12-01T00:00:00.000Z' },
        semanas: { a_recuperar: 0, efectivas_pension: 1400, imss_reconocidas: 1250 },
      }),
    })
    const w = await abrir()
    await vi.waitFor(() => expect(w.get('[data-institucional-campo="primer-alta"]').text()).toContain('15/03/1988'))

    expect(w.get('[data-institucional-campo="primer-alta"]').text()).toContain('Ley 73')
    expect(w.get('[data-institucional-campo="ultima-baja"]').text()).toContain('15/03/2024')
    expect(w.get('[data-institucional-campo="ultima-baja"]').text()).toContain('Embotelladora del Sur')
    expect(w.get('[data-institucional-campo="conservacion"]').text()).toContain('15/10/2026')
    expect(w.get('[data-institucional-campo="conservacion"]').text()).toContain('Tiene conservación: Sí')
    expect(w.get('[data-institucional-campo="conservacion"]').text()).toContain('Dentro de conservación: Requiere validar')
    expect(w.get('[data-institucional-campo="cita"]').text()).toContain('Subdelegación Centro')
    expect(w.get('[data-institucional-campo="cita"]').text()).toContain('01/12/2026')
    expect(w.get('[data-institucional-campo="cita"]').text()).not.toMatch(/realizada/i)
    expect(w.get('[data-institucional-campo="semanas-recuperar"]').text()).toContain('0 semanas')
    expect(w.get('[data-institucional-campo="semanas-efectivas"]').text()).toContain('1400 semanas')
    expect(w.get('[data-institucional-campo="semanas-reconocidas"]').text()).toContain('1250 semanas')
    expect(llamadas(`/gestion/documental/clientes/${id}/datos-institucionales`)).toBe(1)
    w.unmount()
  })

  it('convierte nulos y fechas inválidas en "Sin información" sin inventar valores', async () => {
    configurar({
      [id]: institucionalDe(id, {
        primer_alta_imss: '2026-13-40',
        cita_imss: { subdelegacion: '', fecha: 'no-es-fecha' },
      }),
    })
    const w = await abrir()
    await vi.waitFor(() => expect(w.get('[data-institucional-campo="primer-alta"]').text()).toContain('Sin información'))

    expect(w.get('[data-institucional-campo="primer-alta"]').text()).not.toContain('2026-13-40')
    expect(w.get('[data-institucional-campo="primer-alta"]').text()).toContain('Régimen: Sin información')
    expect(w.get('[data-institucional-campo="ultima-baja"]').text()).toContain('Último patrón: Sin información')
    expect(w.get('[data-institucional-campo="conservacion"]').text()).toContain('Tiene conservación: Sin información')
    expect(w.get('[data-institucional-campo="cita"]').text()).toContain('Subdelegación: Sin información')
    expect(w.get('[data-institucional-campo="semanas-recuperar"]').text()).toContain('Sin información')
    w.unmount()
  })

  it('avisa cuando el cliente no tiene información institucional', async () => {
    configurar()
    const w = await abrir()
    await vi.waitFor(() => expect(w.text()).toContain('Sin información institucional.'))

    expect(w.findAll('[data-institucional-campo]')).toHaveLength(7)
    expect(w.get('[data-institucional]').text()).not.toContain('No disponible')
    w.unmount()
  })

  it('muestra el error de consulta sin romper el perfil', async () => {
    configurar()
    mocks.get.mockImplementation((ruta: string) => ruta.endsWith('/datos-institucionales')
      ? Promise.reject(new ApiError(500, 'Error interno'))
      : Promise.resolve(ruta.endsWith('/expediente') ? clienteDe(id) : ruta === `/ruta/clientes/${id}` ? { id } : ruta === '/catalogos/afores' ? [] : ruta === `/clientes/${id}/etapas` ? { avance_global: 0, etapas: [] } : ruta === '/catalogos/estatus' ? estatusBase : []))
    const w = await abrir()
    await vi.waitFor(() => expect(w.text()).toContain('Algunos datos del cliente no están disponibles.'))

    expect(w.text()).toContain('Cliente Ejemplo')
    expect(w.text()).not.toContain('Sin información institucional.')
    w.unmount()
  })

  it('vuelve a consultar los datos institucionales al cambiar de cliente', async () => {
    configurar({
      [id]: institucionalDe(id, { primer_alta_imss: '1988-03-15T00:00:00.000Z' }),
      [otroId]: institucionalDe(otroId, { primer_alta_imss: '1990-07-20T00:00:00.000Z' }),
    })
    const w = await abrir()
    await vi.waitFor(() => expect(w.get('[data-institucional-campo="primer-alta"]').text()).toContain('15/03/1988'))

    mocks.ruta.params.id = otroId
    // Al recargar el perfil, la pestaña vuelve a "Datos"; se abre de nuevo para comprobar el nuevo cliente.
    await vi.waitFor(() => {
      const boton = w.findAll('button').find(b => b.text().includes('Fechas institucionales'))
      if (!boton) throw new Error('Aún no se muestra el perfil del nuevo cliente')
      if (!w.find('[data-institucional]').exists()) void boton.trigger('click')
      expect(w.get('[data-institucional-campo="primer-alta"]').text()).toContain('20/07/1990')
    })

    expect(llamadas(`/gestion/documental/clientes/${id}/datos-institucionales`)).toBe(1)
    expect(llamadas(`/gestion/documental/clientes/${otroId}/datos-institucionales`)).toBe(1)
    w.unmount()
  })
})
