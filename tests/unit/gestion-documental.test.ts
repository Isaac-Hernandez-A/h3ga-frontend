import { beforeEach, describe, expect, it, vi } from 'vitest'
import { mountSuspended } from '@nuxt/test-utils/runtime'
import { reactive } from 'vue'
import { ApiError } from '~/utils/api-error'
import Pagina from '~/pages/gestion-documental/index.vue'
import Tarjeta from '~/components/gestion-documental/GestionDocumentalClienteCard.vue'
import type { ClienteDocumental } from '~/types/gestion-documental'

const mocks = vi.hoisted(() => ({ get: vi.fn(), catalogo: vi.fn(), sesion: {} as Record<string, unknown>, backend: {} as Record<string, unknown> }))
vi.mock('~/composables/useGestionApi', () => ({ useGestionApi: () => ({ get: (ruta: string, opciones?: unknown) => ruta === '/catalogos/afores' ? mocks.catalogo(ruta, opciones) : opciones === undefined ? mocks.get(ruta) : mocks.get(ruta, opciones) }) }))
vi.mock('~/stores/gestion-session', () => ({ useGestionSessionStore: () => mocks.sesion }))
vi.mock('~/stores/backend-activo', () => ({ useBackendActivoStore: () => mocks.backend }))

const completo: ClienteDocumental = {
  id: 'uno', nombre: 'Cliente Uno', asesor: 'Asesor A', fechaIngreso: '01/10/2026',
  etapasActivas: ['Diagnóstico', 'Correcciones', 'Modalidad 10', 'Pensión final'],
  contacto: { telefono: '555 000 0101', correo: 'uno@example.com', whatsapp: '555 000 0102' }, documentosPendientes: 2,
}
const parcial: ClienteDocumental = {
  id: 'dos', nombre: null, asesor: null, fechaIngreso: null, etapasActivas: [],
  contacto: { telefono: null, correo: null, whatsapp: null }, documentosPendientes: 0,
}

const f0 = (extra: Record<string, unknown> = {}) => ({
  id: 'c1', pausado: false, nombre: 'José', apellido_paterno: 'Pérez', apellido_materno: null,
  telefono: '555 000', correo_electronico: 'jose@example.test', asesor_id: 'asesor-1',
  fecha_ingreso: '2026-01-02', afore_id: 1, ...extra,
})
const nombresEtapas = [
  'Diagnóstico inicial', 'Diagnóstico especializado', 'Corrección de datos personales', 'Unificación de NSS',
  'Aclaración/recuperación de semanas', 'Estrategia Modalidad 10', 'Estrategia Modalidad 40', 'Modalidad 40 retroactiva',
  'IMSS-ISSSTE/doble pensión', 'Unificación AFORE/cuentas', 'SAR 92', 'Solicitud de pensión',
  'Negativa de pensión/recuperación de recursos', 'Juicio/Jurisdicción', 'Cobranza Final', 'Finalización',
]
const catalogoEtapas = nombresEtapas.map((nombre, numero_paso) => ({ numero_paso, nombre, clientes: 0 }))
const estatusBase = [
  { id: 1, nombre: 'No aplica', categoria: 'no_aplica' },
  { id: 2, nombre: 'Por iniciar', categoria: 'pendiente' },
  { id: 4, nombre: 'En proceso cliente', categoria: 'en_proceso' },
  { id: 6, nombre: 'Finalizado', categoria: 'completado' },
  { id: 7, nombre: 'Bloqueado', categoria: 'excepcion' },
]
const avance = (id: string, etapas: { numero_paso: number, estatus_id: number | null }[]) => ({
  cliente_id: id, cliente_nombre: 'Cliente', etapas: etapas.map(e => ({ ...e, avance_porcentaje: 10 })),
})
const dashboard = (avancePorCliente: ReturnType<typeof avance>[]) => ({ clientes_por_etapa: catalogoEtapas, avance_por_cliente: avancePorCliente })

const llamadas = (ruta: string) => mocks.get.mock.calls.filter(([r]) => r === ruta).length

beforeEach(() => {
  sessionStorage.removeItem('h3ga.gestion.reintentar-despues')
  mocks.get.mockReset()
  mocks.catalogo.mockReset().mockResolvedValue([{ id: 1, nombre: 'AFORE Ejemplo' }, { id: 2, nombre: 'AFORE Dos' }])
  mocks.sesion = reactive({ token: 'token', rol: 'asesor', usuario: { id: 'asesor-1', nombre: 'Ana', apellido_paterno: 'López', apellido_materno: null }, verificarVigencia: () => true })
  mocks.backend = reactive({ activo: 'gestion' })
})

function responder(opciones: {
  clientes?: unknown
  asignaciones?: unknown
  avance?: ReturnType<typeof avance>[]
  estatus?: unknown
  tareas?: unknown
  falloDashboard?: unknown
} = {}) {
  mocks.get.mockImplementation((ruta: string) => {
    if (ruta === '/ruta/clientes') return Promise.resolve(opciones.clientes ?? [])
    if (ruta === '/gestion/dashboard') return opciones.falloDashboard ? Promise.reject(opciones.falloDashboard) : Promise.resolve(dashboard(opciones.avance ?? []))
    if (ruta === '/catalogos/estatus') return Promise.resolve(opciones.estatus ?? estatusBase)
    if (ruta === '/gestion/auxiliares/asignaciones') return Promise.resolve(opciones.asignaciones ?? [])
    if (ruta === '/gestion/auxiliares/tareas') return Promise.resolve(opciones.tareas ?? [])
    return Promise.reject(new Error(`Ruta inesperada: ${ruta}`))
  })
}

const tarea = (id: string, clienteId: string, estatus = 'pendiente') => ({
  id, cliente_id: clienteId, auxiliar_id: 'aux-1', titulo: `Tarea ${id}`, instrucciones: 'Instrucciones',
  estatus, creado_en: '2026-01-02T00:00:00Z',
})

describe('Gestión documental: tarjeta', () => {
  it('muestra datos, etapas adicionales accesibles y pendientes positivos', async () => {
    const w = await mountSuspended(Tarjeta, { props: { cliente: completo } })
    expect(w.text()).toContain('Asesor A')
    expect(w.text()).toContain('01/10/2026')
    expect(w.text()).toContain('Diagnóstico')
    const mas = w.get('button[aria-controls^="etapas-"]')
    expect(mas.text()).toBe('+2')
    expect(mas.attributes('aria-expanded')).toBe('false')
    await mas.trigger('click')
    expect(mas.attributes('aria-expanded')).toBe('true')
    expect(w.get('#etapas-uno').isVisible()).toBe(true)
    expect(w.get('#etapas-uno').text()).toContain('Modalidad 10')
    expect(w.get('[data-pendientes]').text()).toBe('2 Pendientes')
    expect(w.get('[data-pendientes]').classes()).toContain('text-profundo-500')
    expect(w.get('a').attributes('href')).toBe('/gestion-documental/uno')
  })

  it('abre y cierra contactos sin crear enlaces activos', async () => {
    const w = await mountSuspended(Tarjeta, { props: { cliente: completo } })
    const boton = w.get('[data-contacto-toggle]')
    expect(boton.attributes('aria-expanded')).toBe('false')
    expect(w.get('#contacto-uno').isVisible()).toBe(false)
    await boton.trigger('click')
    expect(boton.attributes('aria-expanded')).toBe('true')
    expect(w.get('#contacto-uno').isVisible()).toBe(true)
    expect(w.get('#contacto-uno').text()).toContain('555 000 0101')
    expect(w.get('#contacto-uno').text()).toContain('uno@example.com')
    expect(w.get('#contacto-uno').text()).toContain('WhatsApp: 555 000 0102')
    expect(w.find('#contacto-uno a').exists()).toBe(false)
    await boton.trigger('click')
    expect(boton.attributes('aria-expanded')).toBe('false')
  })

  it('distingue datos ausentes, listas vacías y cero de valores desconocidos', async () => {
    const w = await mountSuspended(Tarjeta, { props: { cliente: parcial } })
    expect(w.text()).toContain('Nombre no disponible')
    expect(w.text().match(/No disponible/g)).toHaveLength(5)
    expect(w.text()).toContain('Sin etapas activas')
    expect(w.get('[data-pendientes]').text()).toBe('0 Pendientes')
    expect(w.get('[data-pendientes]').classes()).toContain('text-green-600')
    await w.get('[data-contacto-toggle]').trigger('click')
    expect(w.get('#contacto-dos').text().match(/No disponible/g)).toHaveLength(3)
    await w.setProps({ cliente: { ...parcial, etapasActivas: null, documentosPendientes: null } })
    expect(w.text()).toContain('Información no disponible')
    expect(w.get('[data-pendientes]').text()).toBe('Pendientes no disponibles')
  })
})

describe('Gestión documental: listado del asesor', () => {
  it('lee el arreglo plano del asesor, mapea contacto y deriva etapas activas reales', async () => {
    responder({
      clientes: [f0()],
      avance: [avance('c1', [
        { numero_paso: 0, estatus_id: 2 },
        { numero_paso: 5, estatus_id: 4 },
        { numero_paso: 8, estatus_id: 7 },
        { numero_paso: 10, estatus_id: 6 },
        { numero_paso: 11, estatus_id: null },
      ])],
      tareas: [
        tarea('t1', 'c1', 'pendiente'),
        tarea('t2', 'c1', 'en_revision'),
        tarea('t3', 'c1', 'validada'),
        tarea('t4', 'c1', 'cancelada'),
      ],
    })
    const w = await mountSuspended(Pagina)
    await vi.waitFor(() => expect(w.text()).toContain('José Pérez'))
    expect(llamadas('/ruta/clientes')).toBe(1)
    expect(llamadas('/gestion/dashboard')).toBe(1)
    expect(llamadas('/catalogos/estatus')).toBe(1)
    expect(llamadas('/gestion/auxiliares/tareas')).toBe(1)
    expect(w.text()).toContain('Ana López')
    expect(w.text()).toContain('02/01/2026')
    expect(w.text()).toContain('Diagnóstico inicial')
    expect(w.text()).toContain('Estrategia Modalidad 10')
    expect(w.text()).not.toContain('Bloqueado')
    expect(w.text()).not.toContain('SAR 92')
    expect(w.text()).toContain('2 Pendientes')
    await w.get('[data-contacto-toggle]').trigger('click')
    expect(w.text()).toContain('555 000')
    expect(w.text()).toContain('jose@example.test')
    expect(w.text()).toContain('WhatsApp: No disponible')
    w.unmount()
  })

  it('distingue clientes sin etapas vigentes de clientes sin información de etapas', async () => {
    responder({
      clientes: [f0(), f0({ id: 'c2', nombre: 'Lucía', afore_id: 2, fecha_ingreso: '2026-05-10' }), f0({ id: 'c3', nombre: 'Mario', afore_id: null })],
      avance: [
        avance('c1', [{ numero_paso: 0, estatus_id: 6 }, { numero_paso: 5, estatus_id: 7 }, { numero_paso: 9, estatus_id: 1 }]),
        // c2 no aparece: el dashboard solo incluye clientes activos (máximo 200).
        avance('c3', []),
      ],
    })
    const w = await mountSuspended(Pagina)
    await vi.waitFor(() => expect(w.findAll('[data-cliente]')).toHaveLength(3))
    const [uno, dos, tres] = w.findAll('[data-cliente]')
    expect(uno!.text()).toContain('Sin etapas activas')
    expect(dos!.text()).toContain('Información no disponible')
    expect(tres!.text()).toContain('Sin etapas activas')
    w.unmount()
  })

  it('si falla el dashboard oculta el filtro de etapa y conserva los clientes', async () => {
    responder({ clientes: [f0()], falloDashboard: new ApiError(403, 'Denegado') })
    const w = await mountSuspended(Pagina)
    await vi.waitFor(() => expect(w.text()).toContain('José Pérez'))
    await vi.waitFor(() => expect(w.text()).toContain('No se pudieron consultar las etapas'))
    expect(w.find('[aria-label="Etapas"]').exists()).toBe(false)
    expect(w.text()).toContain('Información no disponible')
    w.unmount()
  })

  it('busca localmente sin acentos y no vuelve a consultar el listado', async () => {
    responder({ clientes: [f0()] })
    const w = await mountSuspended(Pagina)
    await vi.waitFor(() => expect(w.text()).toContain('José Pérez'))
    await w.get('input[name="buscar"]').setValue('jose')
    expect(w.findAll('[data-cliente]')).toHaveLength(1)
    await w.get('input[name="buscar"]').setValue('otra')
    expect(w.text()).toContain('No se encontraron resultados')
    expect(llamadas('/ruta/clientes')).toBe(1)
    w.unmount()
  })

  it('filtra por AFORE y por fecha de ingreso en el cliente', async () => {
    responder({ clientes: [f0(), f0({ id: 'c2', nombre: 'Lucía', afore_id: 2, fecha_ingreso: '2026-05-10' })] })
    const w = await mountSuspended(Pagina)
    await vi.waitFor(() => expect(w.find('option[value="2"]').exists()).toBe(true))
    await w.get('select[name="afore"]').setValue('1')
    expect(w.findAll('[data-cliente]')).toHaveLength(1)
    expect(w.text()).toContain('José Pérez')
    await w.get('select[name="afore"]').setValue('')
    await w.get('input[name="fecha-desde"]').setValue('2026-05-01')
    await w.get('input[name="fecha-hasta"]').setValue('2026-05-31')
    expect(w.findAll('[data-cliente]')).toHaveLength(1)
    expect(w.text()).toContain('Lucía Pérez')
    expect(llamadas('/ruta/clientes')).toBe(1)
    w.unmount()
  })

  it('avisa de un rango invertido y lo recupera sin volver a consultar', async () => {
    responder({ clientes: [f0()] })
    const w = await mountSuspended(Pagina)
    await vi.waitFor(() => expect(w.text()).toContain('José Pérez'))
    await w.get('input[name="fecha-desde"]').setValue('2026-12-01')
    await w.get('input[name="fecha-hasta"]').setValue('2026-01-31')
    expect(w.text()).toContain('fecha inicial no sea posterior')
    expect(w.findAll('[data-cliente]')).toHaveLength(0)
    await w.get('input[name="fecha-desde"]').setValue('2026-01-01')
    expect(w.findAll('[data-cliente]')).toHaveLength(1)
    expect(llamadas('/ruta/clientes')).toBe(1)
    w.unmount()
  })

  it('filtra por las etapas reales con trabajo activo en los clientes', async () => {
    responder({
      clientes: [f0(), f0({ id: 'c2', nombre: 'Lucía' })],
      avance: [
        avance('c1', [{ numero_paso: 0, estatus_id: 2 }]),
        avance('c2', [{ numero_paso: 5, estatus_id: 4 }]),
      ],
    })
    const w = await mountSuspended(Pagina)
    await vi.waitFor(() => expect(w.findAll('[data-cliente]')).toHaveLength(2))
    const botones = w.findAll('button')
    expect(botones.some(b => b.text() === 'Diagnóstico y correcciones')).toBe(false)
    const diagnostico = botones.find(b => b.text() === 'Diagnóstico inicial')!
    expect(diagnostico).toBeTruthy()
    await diagnostico.trigger('click')
    expect(w.findAll('[data-cliente]')).toHaveLength(1)
    expect(w.text()).toContain('José Pérez')
    expect(w.text()).not.toContain('Lucía Pérez')
    const modalidad = w.findAll('button').find(b => b.text() === 'Estrategia Modalidad 10')!
    await modalidad.trigger('click')
    expect(w.findAll('[data-cliente]')).toHaveLength(1)
    expect(w.text()).toContain('Lucía Pérez')
    await w.findAll('button').find(b => b.text() === 'Todas')!.trigger('click')
    expect(w.findAll('[data-cliente]')).toHaveLength(2)
    w.unmount()
  })

  it('pagina la lista completa del asesor sin nuevas consultas', async () => {
    responder({ clientes: Array.from({ length: 21 }, (_, i) => f0({ id: `c${i}`, nombre: `Cliente ${i}`, afore_id: null })) })
    const w = await mountSuspended(Pagina)
    await vi.waitFor(() => expect(w.findAll('[data-cliente]')).toHaveLength(20))
    expect(w.text()).toContain('Página 1 de 2 · 21 clientes')
    await w.findAll('button').find(b => b.text() === 'Siguiente')!.trigger('click')
    expect(w.findAll('[data-cliente]')).toHaveLength(1)
    expect(llamadas('/ruta/clientes')).toBe(1)
    w.unmount()
  })

  it('informa el fallo del listado y permite reintentar', async () => {
    let falla = true
    mocks.get.mockImplementation((ruta: string) => {
      if (ruta === '/ruta/clientes') return falla ? Promise.reject(new ApiError(403, 'Denegado')) : Promise.resolve([])
      if (ruta === '/gestion/dashboard') return Promise.resolve(dashboard([]))
      if (ruta === '/catalogos/estatus') return Promise.resolve(estatusBase)
      return Promise.reject(new Error(`Ruta inesperada: ${ruta}`))
    })
    const w = await mountSuspended(Pagina)
    await vi.waitFor(() => expect(w.find('[role="alert"]').exists()).toBe(true))
    expect(w.get('[role="alert"]').text()).toContain('No tienes permiso')
    falla = false
    await w.findAll('button').find(b => b.text() === 'Reintentar')!.trigger('click')
    await vi.waitFor(() => expect(w.text()).toContain('No hay clientes registrados'))
    w.unmount()
  })

  it('respeta el 429, bloquea reintentos y no cierra la sesión', async () => {
    mocks.get.mockImplementation((ruta: string) => {
      if (ruta === '/ruta/clientes') return Promise.reject(new ApiError(429, 'límite'))
      if (ruta === '/gestion/dashboard') return Promise.resolve(dashboard([]))
      if (ruta === '/catalogos/estatus') return Promise.resolve(estatusBase)
      return Promise.reject(new Error(`Ruta inesperada: ${ruta}`))
    })
    const w = await mountSuspended(Pagina)
    await vi.waitFor(() => expect(w.find('[role="alert"]').exists()).toBe(true))
    expect(w.get('[role="alert"]').text()).toContain('límite de solicitudes')
    expect(w.findAll('button').find(b => b.text() === 'Reintentar')!.attributes('disabled')).toBeDefined()
    expect(mocks.sesion.token).toBe('token')
    expect(w.text()).toContain('Puedes reintentar en')
    w.unmount()
  })

  it('informa el fallo del catálogo sin ocultar los clientes', async () => {
    mocks.catalogo.mockRejectedValue(new ApiError(403, 'Denegado'))
    responder({ clientes: [f0()] })
    const w = await mountSuspended(Pagina)
    await vi.waitFor(() => expect(w.text()).toContain('No se pudo cargar el catálogo'))
    await vi.waitFor(() => expect(w.text()).toContain('José Pérez'))
    expect(w.get('select[name="afore"]').attributes('disabled')).toBeDefined()
    w.unmount()
  })

  it('limpia los clientes al cambiar de sesión', async () => {
    responder({ clientes: [f0()] })
    const w = await mountSuspended(Pagina)
    await vi.waitFor(() => expect(w.text()).toContain('José Pérez'))
    mocks.sesion.token = null
    await vi.waitFor(() => expect(w.text()).toContain('sesión de Gestión'))
    expect(w.findAll('[data-cliente]')).toHaveLength(0)
    w.unmount()
  })
})

describe('Gestión documental: listado del auxiliar', () => {
  it('usa el F0 autorizado, enriquece con la asignación y busca localmente sin consultar etapas', async () => {
    mocks.sesion.rol = 'auxiliar administrativo'
    const jose = f0({ telefono: '555 111', correo_electronico: 'jose@example.test' })
    const lucia = f0({ id: 'c2', nombre: 'Lucía', telefono: '555 222', correo_electronico: 'lucia@example.test', afore_id: 2 })
    responder({
      clientes: [jose, lucia],
      asignaciones: [
        { clientes: { id: 'c1', asesor_id: 'a1' } },
        { clientes: { id: 'c1', asesor_id: 'a1' } },
        { clientes: { id: 'c2', asesor_id: 'a1' } },
      ],
      tareas: [tarea('t1', 'c1'), tarea('t2', 'c2'), tarea('t3', 'c2', 'validada')],
    })
    const w = await mountSuspended(Pagina)
    await vi.waitFor(() => expect(w.findAll('[data-cliente]')).toHaveLength(2))
    expect(llamadas('/ruta/clientes')).toBe(1)
    expect(llamadas('/gestion/auxiliares/asignaciones')).toBe(1)
    expect(llamadas('/gestion/auxiliares/tareas')).toBe(1)
    expect(llamadas('/gestion/dashboard')).toBe(0)
    expect(llamadas('/catalogos/estatus')).toBe(0)
    expect(w.find('[aria-label="Etapas"]').exists()).toBe(false)
    const [joseCard, luciaCard] = w.findAll('[data-cliente]')
    expect(joseCard!.get('[data-pendientes]').text()).toBe('1 Pendientes')
    expect(luciaCard!.get('[data-pendientes]').text()).toBe('1 Pendientes')
    expect(w.text()).toContain('El filtro por etapa no está disponible para el rol auxiliar')
    await w.get('[data-contacto-toggle]').trigger('click')
    expect(w.text()).toContain('555 111')
    expect(w.text()).toContain('jose@example.test')
    await w.get('input[name="buscar"]').setValue('lucia')
    expect(w.findAll('[data-cliente]')).toHaveLength(1)
    expect(llamadas('/ruta/clientes')).toBe(1)
    w.unmount()
  })

  it('muestra el asesor actual de la asignación y filtra por su AFORE', async () => {
    mocks.sesion.rol = 'auxiliar administrativo'
    responder({
      clientes: [f0()],
      asignaciones: [{
        autorizado_por: 'otro',
        clientes: {
          id: 'c1', nombre: 'José', apellido_paterno: 'Pérez', asesor_id: 'a1',
          asesor: { id: 'a1', nombre: 'Ana', apellido_paterno: 'López', apellido_materno: null },
          fecha_ingreso: '2026-01-02', afore_id: 1, afore: { id: 1, nombre: 'AFORE Ejemplo' },
        },
      }],
    })
    const w = await mountSuspended(Pagina)
    await vi.waitFor(() => expect(w.text()).toContain('Ana López'))
    expect(w.text()).toContain('02/01/2026')
    expect(w.find('option[value="1"]').exists()).toBe(true)
    await w.get('select[name="afore"]').setValue('1')
    expect(w.findAll('[data-cliente]')).toHaveLength(1)
    w.unmount()
  })

  it('tolera asignación y datos opcionales nulos', async () => {
    mocks.sesion.rol = 'auxiliar administrativo'
    responder({
      clientes: [f0({ asesor_id: null, telefono: null, correo_electronico: null, fecha_ingreso: null, afore_id: null })],
      asignaciones: [],
    })
    const w = await mountSuspended(Pagina)
    await vi.waitFor(() => expect(w.text()).toContain('José Pérez'))
    expect(w.text()).toContain('No disponible')
    w.unmount()
  })

  it('conserva los clientes si falla la consulta de asignaciones', async () => {
    mocks.sesion.rol = 'auxiliar administrativo'
    mocks.get.mockImplementation((ruta: string) => {
      if (ruta === '/ruta/clientes') return Promise.resolve([f0()])
      if (ruta === '/gestion/auxiliares/asignaciones') return Promise.reject(new ApiError(403, 'Denegado'))
      return Promise.resolve([])
    })
    const w = await mountSuspended(Pagina)
    await vi.waitFor(() => expect(w.text()).toContain('José Pérez'))
    expect(w.text()).toContain('Asesor')
    w.unmount()
  })
})
