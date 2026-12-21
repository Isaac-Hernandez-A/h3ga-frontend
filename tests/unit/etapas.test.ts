import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { setActivePinia, type Pinia } from 'pinia'
import { flushPromises } from '@vue/test-utils'
import { mockNuxtImport, mountSuspended } from '@nuxt/test-utils/runtime'
import { createRequire } from 'node:module'
import CambioEstatusFormulario from '~/components/CambioEstatusFormulario.vue'
import HistorialEtapa from '~/components/HistorialEtapa.vue'
import SeguimientoTramite from '~/components/SeguimientoTramite.vue'
import F0Objetivos from '~/components/F0Objetivos.vue'
import ExpedientePage from '~/pages/clientes/[id]/index.vue'
import { useEtapas } from '~/composables/useEtapas'
import { useModalidadesApi } from '~/composables/useModalidadesApi'
import { formatearFechaHora } from '~/utils/fechas'
import type { Rol } from '~/types/sesion'
import type { AplicacionBackend, ModalidadBackend } from '~/types/modalidades-api'
import { SESION_API, errorHttp, stubFetch } from './ayudas'
import { AFORES, LEYES, REGIMENES, USUARIOS_SUPERVISOR } from './clientes-datos'
import { CLIENTE, DOCUMENTOS, ESTATUS, ETAPAS, RESPUESTA_ETAPAS } from './expediente-datos'

const { navigateToMock, rutaMock } = await vi.hoisted(async () => {
  const { reactive } = await import('vue')
  return { navigateToMock: vi.fn(), rutaMock: reactive({ params: { id: '' }, path: '', query: {}, meta: {} as Record<string, unknown> }) }
})
mockNuxtImport('navigateTo', () => navigateToMock)
mockNuxtImport('useRoute', () => () => rutaMock)
// $fetch es un auto-import de Nuxt: se redirige al stub global que instala stubFetch().
mockNuxtImport('$fetch', () => (...args: unknown[]) => (globalThis as unknown as { $fetch: (...a: unknown[]) => unknown }).$fetch(...args))
mockNuxtImport('useToast', () => () => ({ add: vi.fn() }))

type Llamada = [string, { method: string, body?: Record<string, unknown> }]

const etapa = (paso: number) => ETAPAS[paso]! // 1: En proceso asesor 60%, 5: En proceso Instituto 40%, 6: Bloqueado, 0: Finalizado, 2: Por iniciar
const rutaEtapa = (paso: number) => `/clientes/${CLIENTE.id}/etapas/${etapa(paso).id}`

async function iniciarSesion(rol: Rol = 'asesor') {
  setActivePinia(useNuxtApp().$pinia as Pinia)
  stubFetch(() => Promise.resolve({ ...SESION_API, usuario: { ...SESION_API.usuario, rol } }))
  await useSessionStore().iniciarSesion('ana@ejemplo.com', 'secreta123')
}

describe('useEtapas', () => {
  beforeEach(() => {
    sessionStorage.clear()
  })

  it('usa las rutas de etapas, cambio de estatus e historial del backend', async () => {
    await iniciarSesion()
    const fetchMock = stubFetch(() => Promise.resolve([]))
    const etapas = useEtapas(CLIENTE.id)

    await etapas.listar()
    await etapas.cambiarEstatus('e1', { estatus_id: 6 })
    await etapas.historial('e1')

    // Cambiar un trámite también vuelve a leer los avisos (campana): aquí solo importan las rutas de etapas.
    const registro = (fetchMock.mock.calls as Llamada[]).filter(([ruta]) => ruta !== '/avisos').map(([ruta, o]) => `${o.method} ${ruta} ${JSON.stringify(o.body ?? null)}`)
    expect(registro).toEqual([
      `GET /clientes/${CLIENTE.id}/etapas null`,
      `PATCH /clientes/${CLIENTE.id}/etapas/e1 {"estatus_id":6}`,
      `GET /clientes/${CLIENTE.id}/etapas/e1/historial null`,
    ])
  })
})

// Guardar un cambio de etapa también vuelve a leer los avisos; estas pruebas cuentan solo la petición de la etapa.
const sinAvisos = (m: { mock: { calls: unknown[][] } }) => m.mock.calls.filter(([ruta]) => ruta !== '/avisos')

describe('CambioEstatusFormulario', () => {
  beforeEach(async () => {
    sessionStorage.clear()
    await iniciarSesion()
  })

  async function abrir(paso = 1) {
    const wrapper = await mountSuspended(CambioEstatusFormulario, { props: { clienteId: CLIENTE.id, etapa: etapa(paso), estatus: ESTATUS } })
    const campo = (nombre: string) => wrapper.find(`[name="${nombre}"]`)
    return {
      wrapper,
      campo,
      enviar: async () => {
        await wrapper.find('form').trigger('submit')
        await flushPromises()
      },
    }
  }

  it('lista los estatus del catálogo con el actual preseleccionado y el avance actual', async () => {
    const { campo } = await abrir(1)

    expect(campo('estatus_id').text()).toContain('En proceso Instituto')
    expect(campo('estatus_id').text()).toContain('Bloqueado')
    expect((campo('estatus_id').element as HTMLSelectElement).value).toBe('4')
    expect((campo('avance_porcentaje').element as HTMLInputElement).value).toBe('60')
  })

  it('el campo de avance solo aparece en los estatus "En proceso" y el de motivo solo en Bloqueado', async () => {
    const { wrapper, campo } = await abrir(1)

    await campo('estatus_id').setValue('6')
    expect(wrapper.find('[name="avance_porcentaje"]').exists()).toBe(false)
    expect(wrapper.find('[name="motivo_rechazo"]').exists()).toBe(false)
    expect(wrapper.text()).toContain('100%')

    await campo('estatus_id').setValue('7')
    expect(wrapper.find('[name="avance_porcentaje"]').exists()).toBe(false)
    expect(wrapper.find('[name="motivo_rechazo"]').exists()).toBe(true)

    await campo('estatus_id').setValue('2')
    expect(wrapper.find('[name="avance_porcentaje"]').exists()).toBe(false)
    expect(wrapper.find('[name="motivo_rechazo"]').exists()).toBe(false)
    expect(wrapper.text()).toContain('10%')

    await campo('estatus_id').setValue('3')
    expect(wrapper.find('[name="avance_porcentaje"]').exists()).toBe(true)
  })

  it('CF-09 Bloqueado exige motivo', async () => {
    const fetchMock = stubFetch(() => Promise.resolve(etapa(6)))
    const { wrapper, campo, enviar } = await abrir(1)
    await campo('estatus_id').setValue('7')

    await enviar()
    expect(wrapper.text()).toMatch(/indica el motivo del bloqueo/i)
    expect(fetchMock).not.toHaveBeenCalled()

    await campo('motivo_rechazo').setValue('Falta la constancia')
    await enviar()
    expect(sinAvisos(fetchMock)).toHaveLength(1)
  })

  it('CF-09 En proceso acepta de 20 a 90 y rechaza fuera de rango, vacío o con decimales', async () => {
    const fetchMock = stubFetch(() => Promise.resolve(etapa(1)))
    const { wrapper, campo, enviar } = await abrir(1)

    for (const invalido of ['19', '91', '', 'abc', '45.5', '-30']) {
      await campo('avance_porcentaje').setValue(invalido)
      await enviar()
      expect(wrapper.text(), `"${invalido}"`).toMatch(/entre 20 y 90/i)
    }
    expect(fetchMock).not.toHaveBeenCalled()

    for (const valido of ['20', '90', '55']) {
      fetchMock.mockClear()
      await campo('avance_porcentaje').setValue(valido)
      await enviar()
      expect(sinAvisos(fetchMock), valido).toHaveLength(1)
    }
  })

  it('CF-09 Finalizado no pide avance: envía solo el estatus', async () => {
    const fetchMock = stubFetch(() => Promise.resolve(etapa(0)))
    const { campo, enviar, wrapper } = await abrir(1)
    await campo('estatus_id').setValue('6')

    await enviar()

    const [ruta, opciones] = fetchMock.mock.calls[0] as Llamada
    expect(ruta).toBe(rutaEtapa(1))
    expect(opciones.method).toBe('PATCH')
    expect(opciones.body).toEqual({ estatus_id: 6 })
    expect(wrapper.emitted('cambiado')).toHaveLength(1)
  })

  it('al pasar a En proceso desde una etapa sin avance válido propone el mínimo (20)', async () => {
    const { campo } = await abrir(2) // Por iniciar, avance 10

    await campo('estatus_id').setValue('3')

    expect((campo('avance_porcentaje').element as HTMLInputElement).value).toBe('20')
  })

  it('envía estatus, avance, acción y fecha compromiso cuando se llenan; sin motivo si no es Bloqueado', async () => {
    const fetchMock = stubFetch(() => Promise.resolve(etapa(1)))
    const { campo, enviar } = await abrir(1)
    await campo('estatus_id').setValue('5')
    await campo('avance_porcentaje').setValue('70')
    await campo('accion_a_realizar').setValue('Entregar constancia')
    await campo('fecha_compromiso').setValue('2026-12-01')

    await enviar()

    const [, opciones] = fetchMock.mock.calls[0] as Llamada
    expect(opciones.body).toEqual({ estatus_id: 5, avance_porcentaje: 70, accion_a_realizar: 'Entregar constancia', fecha_compromiso: '2026-12-01' })
  })

  it('Bloqueado envía el motivo y no el avance', async () => {
    const fetchMock = stubFetch(() => Promise.resolve(etapa(6)))
    const { campo, enviar } = await abrir(1)
    await campo('estatus_id').setValue('7')
    await campo('motivo_rechazo').setValue('Falta la constancia')

    await enviar()

    const [, opciones] = fetchMock.mock.calls[0] as Llamada
    expect(opciones.body).toEqual({ estatus_id: 7, motivo_rechazo: 'Falta la constancia' })
  })

  it('si el backend rechaza el cambio, muestra el error y avisa para recargar los datos en vez de dejarlos viejos', async () => {
    stubFetch(() => Promise.reject(errorHttp(400, { message: 'En "En proceso asesor" el avance debe ser un entero entre 20 y 90.' })))
    const { wrapper, campo, enviar } = await abrir(1)
    await campo('avance_porcentaje').setValue('50')

    await enviar()

    expect(wrapper.find('[role="alert"]').text()).toContain('entre 20 y 90')
    expect(wrapper.emitted('recargar')).toHaveLength(1)
    expect(wrapper.emitted('cambiado')).toBeUndefined()
  })

  it('un error inesperado también recarga y muestra un mensaje general', async () => {
    stubFetch(() => Promise.reject(errorHttp(500, { message: 'Error interno del servidor' })))
    const { wrapper, enviar } = await abrir(1)

    await enviar()

    expect(wrapper.find('[role="alert"]').text()).toMatch(/no se pudo guardar/i)
    expect(wrapper.emitted('recargar')).toHaveLength(1)
  })

  it('cancelar avisa sin llamar a la API', async () => {
    const fetchMock = stubFetch(() => Promise.resolve({}))
    const { wrapper } = await abrir(1)

    await wrapper.find('button[data-accion="cancelar"]').trigger('click')

    expect(wrapper.emitted('cancelar')).toHaveLength(1)
    expect(fetchMock).not.toHaveBeenCalled()
  })
})

describe('HistorialEtapa', () => {
  const CAMBIOS = [
    { id: 'h2', etapa_tramite_id: etapa(1).id, estatus_anterior_id: 2, estatus_nuevo_id: 4, motivo_rechazo: null, cambiado_por: SESION_API.usuario.id, fecha_cambio: '2026-10-21T21:45:00.000Z' },
    { id: 'h1', etapa_tramite_id: etapa(1).id, estatus_anterior_id: null, estatus_nuevo_id: 2, motivo_rechazo: null, cambiado_por: 'otro-usuario-sin-nombre', fecha_cambio: '2026-01-12T10:00:00.000Z' },
    { id: 'h3', etapa_tramite_id: etapa(1).id, estatus_anterior_id: 4, estatus_nuevo_id: 7, motivo_rechazo: 'Falta la constancia', cambiado_por: USUARIOS_SUPERVISOR[1]!.id, fecha_cambio: '2026-11-02T18:00:00.000Z' },
  ]

  beforeEach(async () => {
    sessionStorage.clear()
    await iniciarSesion()
  })

  async function abrir(usuarios = USUARIOS_SUPERVISOR) {
    const wrapper = await mountSuspended(HistorialEtapa, { props: { clienteId: CLIENTE.id, etapa: etapa(1), estatus: ESTATUS, usuarios } })
    await vi.waitFor(() => expect(wrapper.text()).not.toMatch(/cargando/i))
    return wrapper
  }

  it('lista los cambios con estatus anterior, nuevo, usuario y fecha, del más reciente al más antiguo', async () => {
    const fetchMock = stubFetch(() => Promise.resolve(CAMBIOS))
    const wrapper = await abrir()

    expect((fetchMock.mock.calls[0] as Llamada)[0]).toBe(`${rutaEtapa(1)}/historial`)
    const filas = wrapper.findAll('[data-cambio]')
    expect(filas).toHaveLength(3)
    expect(filas[0]!.text()).toContain('Falta la constancia')
    expect(filas[0]!.text()).toContain('En proceso asesor')
    expect(filas[0]!.text()).toContain('Bloqueado')
    expect(filas[0]!.text()).toContain('Carlos Montes')
    expect(filas[0]!.text()).toContain(formatearFechaHora('2026-11-02T18:00:00.000Z'))
    expect(filas[1]!.text()).toContain('Por iniciar')
    expect(filas[1]!.text()).toContain('En proceso asesor')
    expect(filas[1]!.text()).toContain('Ana Pérez')
    expect(filas[2]!.text()).toContain('Sin estatus previo')
    expect(filas[2]!.text()).toContain('Otro usuario')
  })

  it('sin cambios lo dice, y si la API falla muestra un error con reintentar', async () => {
    stubFetch(() => Promise.resolve([]))
    expect((await abrir()).text()).toMatch(/sin cambios registrados/i)

    stubFetch(() => Promise.reject(errorHttp(500, { message: 'Error interno del servidor' })))
    const wrapper = await abrir()
    expect(wrapper.text()).toMatch(/no se pudo cargar el historial/i)
    expect(wrapper.find('button[data-accion="reintentar"]').exists()).toBe(true)
  })
})

describe('Cambio de estatus en el expediente', () => {
  const montados: { exists: () => boolean, unmount: () => void }[] = []
  function registrar<T extends (typeof montados)[number]>(wrapper: T): T {
    montados.push(wrapper)
    return wrapper
  }

  beforeEach(() => {
    sessionStorage.clear()
    navigateToMock.mockReset()
    document.body.innerHTML = ''
  })
  afterEach(async () => {
    for (const wrapper of montados.splice(0).reverse()) {
      if (wrapper.exists()) wrapper.unmount()
    }
    await flushPromises()
  })

  const rutaAsignaciones = (id = CLIENTE.id) => `/gestion/modalidades/clientes/${id}/modalidades`

  function aplicacion(asignadas: ModalidadBackend[], id = CLIENTE.id): AplicacionBackend {
    return {
      id: 'aplicacion-prueba', cliente_id: id, tipo_modalidad: asignadas.length === 2 ? 'mixto' : asignadas[0] ?? '', estado_general: null,
      modalidades: asignadas.map(modalidad => ({
        modalidad, etapa_tramite_id: null, estatus: null, avance_porcentaje: null,
        fecha_compromiso: null, fecha_completada: null, accion_a_realizar: null,
        fecha_cita_imss: null, ultimo_salario_diario_registrado: null, motivo_cierre: null, creado_el: null, actualizado_el: null,
      })),
    }
  }

  interface OpcionesExpediente {
    rechazo?: boolean
    asignaciones?: ModalidadBackend[] | null
    consultaAsignaciones?: (id: string) => Promise<unknown>
    retroactivaActual?: boolean
  }

  function api(rol: Rol, opciones: OpcionesExpediente = {}) {
    let etapas = opciones.retroactivaActual
      ? { ...RESPUESTA_ETAPAS, etapas: ETAPAS.map(e => e.numero_paso === 7 ? { ...e, estatus_id: 4, avance_porcentaje: 45 } : e) }
      : RESPUESTA_ETAPAS
    return stubFetch((ruta, o) => {
      const r = ruta as string
      const { method, body } = o as Llamada[1]
      const asignaciones = r.match(/^\/gestion\/modalidades\/clientes\/([^/]+)\/modalidades$/)
      if (asignaciones && method === 'GET') {
        const id = decodeURIComponent(asignaciones[1]!)
        return opciones.consultaAsignaciones
          ? opciones.consultaAsignaciones(id)
          : Promise.resolve(opciones.asignaciones === null ? null : aplicacion(opciones.asignaciones ?? ['modalidad_10'], id))
      }
      if (r === '/ruta/auth/login') return Promise.resolve({ ...SESION_API, usuario: { ...SESION_API.usuario, rol } })
      if (r === `/ruta/clientes/${CLIENTE.id}`) return Promise.resolve(CLIENTE)
      if (r === `/clientes/${CLIENTE.id}/etapas`) return Promise.resolve(etapas)
      if (r === rutaEtapa(5) && method === 'PATCH') {
        if (opciones.rechazo) return Promise.reject(errorHttp(400, { message: 'Bloqueado requiere motivo_rechazo.' }))
        etapas = { avance_global: 40, etapas: etapas.etapas.map(e => (e.id === etapa(5).id ? { ...e, ...body, estatus_id: body!.estatus_id as number, avance_porcentaje: (body!.avance_porcentaje as number) ?? e.avance_porcentaje } : e)) }
        return Promise.resolve(etapas.etapas[5])
      }
      const pasoHistorial = [5, 6, 7].find(paso => r === `${rutaEtapa(paso)}/historial`)
      if (pasoHistorial !== undefined) return Promise.resolve([{ id: 'h9', etapa_tramite_id: etapa(pasoHistorial).id, estatus_anterior_id: 2, estatus_nuevo_id: etapa(pasoHistorial).estatus_id, motivo_rechazo: null, cambiado_por: SESION_API.usuario.id, fecha_cambio: '2026-11-03T12:00:00.000Z' }])
      if (r === `/clientes/${CLIENTE.id}/documentos`) return Promise.resolve(DOCUMENTOS)
      if (r === '/catalogos/estatus') return Promise.resolve(ESTATUS)
      if (r === '/catalogos/regimenes') return Promise.resolve(REGIMENES)
      if (r === '/catalogos/leyes-probables') return Promise.resolve(LEYES)
      if (r === '/catalogos/afores') return Promise.resolve(AFORES)
      if (r === '/ruta/usuarios') return Promise.resolve(USUARIOS_SUPERVISOR)
      if (r === '/agenda' || r === '/avisos') return Promise.resolve([])
      return Promise.reject(errorHttp(404, { message: `sin simular: ${method} ${r}` }))
    })
  }

  async function abrir(rol: Rol = 'asesor', opciones: OpcionesExpediente = {}) {
    setActivePinia(useNuxtApp().$pinia as Pinia)
    rutaMock.params.id = CLIENTE.id
    const fetchMock = api(rol, opciones)
    await useSessionStore().iniciarSesion('ana@ejemplo.com', 'secreta123')
    const wrapper = registrar(await mountSuspended(ExpedientePage))
    await vi.waitFor(() => expect(wrapper.findAll('[data-etapa-card]').length).toBeGreaterThan(0))
    await flushPromises()
    return { wrapper, fetchMock }
  }
  const tarjetaM10 = (w: Awaited<ReturnType<typeof abrir>>['wrapper']) => w.findAll('[data-etapa-card]').find(t => t.text().includes('Estrategia Modalidad 10'))!
  const enDocumento = (selector: string) => document.body.querySelector<HTMLElement>(selector)
  const cargasDeEtapas = (m: Awaited<ReturnType<typeof abrir>>['fetchMock']) => (m.mock.calls as Llamada[]).filter(([ruta, o]) => ruta === `/clientes/${CLIENTE.id}/etapas` && o.method === 'GET').length
  type Pagina = Awaited<ReturnType<typeof abrir>>['wrapper']
  const cambio = (wrapper: Pagina, paso: number, vista: 'card' | 'fila' = 'card') => wrapper.find(`[data-etapa-${vista}][data-numero-paso="${paso}"] button[data-accion="cambiar-estatus"]`)
  const todas = async (wrapper: Pagina) => {
    await wrapper.findAll('[data-seguimiento] button[role="tab"]').find(b => b.text().includes('Todas'))!.trigger('click')
  }
  const consultasAsignaciones = (m: Awaited<ReturnType<typeof abrir>>['fetchMock']) => (m.mock.calls as Llamada[]).filter(([ruta, o]) => ruta === rutaAsignaciones() && o.method === 'GET').length
  const escrituras = (m: Awaited<ReturnType<typeof abrir>>['fetchMock']) => (m.mock.calls as Llamada[]).filter(([, o]) => o.method === 'PATCH')
  async function cerrarDialogo(texto: string) {
    const boton = Array.from(document.body.querySelectorAll<HTMLButtonElement>('[role="dialog"] button')).find(b => b.textContent?.trim() === texto)
    expect(boton).toBeDefined()
    boton!.click()
    await vi.waitFor(() => expect(enDocumento('[role="dialog"]')).toBeNull())
  }

  it('el botón de cambio de estatus solo aparece para el Asesor; el historial lo ven todos', async () => {
    for (const [rol, puede] of [['asesor', true], ['auxiliar', false], ['supervisor', false]] as const) {
      const { wrapper, fetchMock } = await abrir(rol)
      expect(wrapper.findAll('[data-etapa-card] button[data-accion="cambiar-estatus"]'), rol).toHaveLength(puede ? 3 : 0)
      expect(wrapper.findAll('[data-etapa-card] button[data-accion="historial"]'), rol).toHaveLength(3)
      await wrapper.findAll('[data-seguimiento] button[role="tab"]').find(b => b.text().includes('Todas'))!.trigger('click')
      expect(wrapper.findAll('[data-etapa-fila] button[data-accion="cambiar-estatus"]'), rol).toHaveLength(puede ? 16 : 0)
      expect(consultasAsignaciones(fetchMock)).toBe(puede ? 1 : 0)
      wrapper.unmount()
    }
  })

  it('cambiar el estatus envía el PATCH, recarga las etapas y el avance global y cierra el modal', async () => {
    const { wrapper, fetchMock } = await abrir()
    const antes = cargasDeEtapas(fetchMock)

    await tarjetaM10(wrapper).find('button[data-accion="cambiar-estatus"]').trigger('click')
    await vi.waitFor(() => expect(enDocumento('[role="dialog"] select[name="estatus_id"]')).not.toBeNull())
    expect(document.body.textContent).toContain('Estrategia Modalidad 10')
    const poner = async (selector: string, valor: string) => {
      const el = enDocumento(selector) as HTMLInputElement | HTMLSelectElement
      el.value = valor
      el.dispatchEvent(new Event(el instanceof HTMLSelectElement ? 'change' : 'input', { bubbles: true }))
      await flushPromises()
    }
    await poner('[role="dialog"] input[name="avance_porcentaje"]', '75')
    enDocumento('[role="dialog"] button[type="submit"]')!.click()
    await flushPromises()

    const patch = (fetchMock.mock.calls as Llamada[]).find(([ruta, o]) => ruta === rutaEtapa(5) && o.method === 'PATCH')!
    expect(patch[1].body).toMatchObject({ estatus_id: 5, avance_porcentaje: 75 })
    await vi.waitFor(() => expect(cargasDeEtapas(fetchMock)).toBe(antes + 1))
    await vi.waitFor(() => expect(wrapper.find('[data-avance-global]').text()).toContain('40%'))
    expect(tarjetaM10(wrapper).text()).toContain('75%')
  })

  it('si el backend rechaza el cambio, muestra el error, recarga las etapas y deja el modal abierto', async () => {
    const { wrapper, fetchMock } = await abrir('asesor', { rechazo: true })
    const antes = cargasDeEtapas(fetchMock)

    await tarjetaM10(wrapper).find('button[data-accion="cambiar-estatus"]').trigger('click')
    await vi.waitFor(() => expect(enDocumento('[role="dialog"] form')).not.toBeNull())
    enDocumento('[role="dialog"] button[type="submit"]')!.click()
    await flushPromises()

    expect(document.body.querySelector('[role="dialog"] [role="alert"]')?.textContent).toContain('Bloqueado requiere motivo')
    await vi.waitFor(() => expect(cargasDeEtapas(fetchMock)).toBe(antes + 1))
    expect(enDocumento('[role="dialog"] form')).not.toBeNull()
  })

  it('el historial de una etapa se abre desde su tarjeta y muestra los cambios', async () => {
    const { wrapper, fetchMock } = await abrir('supervisor')

    await tarjetaM10(wrapper).find('button[data-accion="historial"]').trigger('click')
    await vi.waitFor(() => expect(document.body.querySelectorAll('[role="dialog"] [data-cambio]').length).toBe(1))

    expect((fetchMock.mock.calls as Llamada[]).some(([ruta]) => ruta === `${rutaEtapa(5)}/historial`)).toBe(true)
    expect(document.body.querySelector('[role="dialog"]')?.textContent).toContain('Estrategia Modalidad 10')
    expect(document.body.querySelector('[role="dialog"] [data-cambio]')?.textContent).toContain('Por iniciar')
  })

  it.each([
    { nombre: 'null', respuesta: null },
    { nombre: 'aplicación con lista vacía', respuesta: aplicacion([]) },
    { nombre: 'HTTP 200 con flujo vacío', respuesta: '' },
    { nombre: 'respuesta sin flujo de cuerpo', respuesta: undefined },
  ])('advierte desde ambas vistas ante ausencia de asignaciones ($nombre)', async ({ respuesta }) => {
    const { wrapper, fetchMock } = await abrir('asesor', { consultaAsignaciones: async () => respuesta, retroactivaActual: true })
    for (const vista of ['card', 'fila'] as const) {
      if (vista === 'fila') await todas(wrapper)
      for (const paso of [5, 6, 7]) {
        const boton = cambio(wrapper, paso, vista)
        expect(boton.attributes('disabled')).toBeUndefined()
        await boton.trigger('click')
        await vi.waitFor(() => expect(enDocumento('[role="dialog"]')?.textContent).toContain('Asignación de modalidad pendiente'))
        expect(enDocumento('[role="dialog"]')?.textContent).toContain('primero debes completar la selección de modalidades en los objetivos específicos del diagnóstico inicial (F0) y guardar los cambios.')
        expect(enDocumento('[role="dialog"] form')).toBeNull()
        expect(escrituras(fetchMock)).toHaveLength(0)
        await cerrarDialogo('Entendido')
      }
    }
    expect(consultasAsignaciones(fetchMock)).toBe(7)
    expect(wrapper.find('[data-numero-paso="5"]').text()).toContain('40%')
    expect(wrapper.find('[data-numero-paso="6"]').text()).toContain('Bloqueado')
    expect(wrapper.find('[data-numero-paso="7"]').text()).toContain('45%')
  })

  it.each([
    { nombre: 'HTTP 200 con flujo vacío', cuerpo: '', interpretado: '' },
    { nombre: 'HTTP 200 sin flujo de cuerpo', cuerpo: null, interpretado: undefined },
    { nombre: 'HTTP 200 con JSON null', cuerpo: 'null', interpretado: null },
  ])('normaliza la respuesta de ofetch ($nombre) en el método asignaciones', async ({ cuerpo, interpretado }) => {
    await iniciarSesion()
    const req = createRequire(import.meta.url)
    const ofetch = createRequire(req.resolve('nuxt/package.json'))('ofetch') as { createFetch: (options: { fetch: typeof fetch }) => typeof $fetch }
    const transporte = vi.fn(async () => new Response(cuerpo, {
      status: 200,
      headers: { 'Content-Length': String(cuerpo?.length ?? 0), 'Content-Type': 'application/json' },
    }))
    const real = ofetch.createFetch({ fetch: transporte as typeof fetch })
    expect(await real('http://127.0.0.1:1/api/prueba')).toBe(interpretado)
    const fetchMock = stubFetch((...args) => real(...args as Parameters<typeof $fetch>))
    expect(await useModalidadesApi().asignaciones(CLIENTE.id)).toBeNull()
    expect(consultasAsignaciones(fetchMock)).toBe(1)
    expect(transporte).toHaveBeenCalledTimes(2)
  })

  it.each([
    { asignadas: [] },
    { asignadas: ['modalidad_10'] },
    { asignadas: ['modalidad_40'] },
    { asignadas: ['modalidad_40_retroactiva'] },
    { asignadas: ['modalidad_10', 'modalidad_40_retroactiva'] },
    { asignadas: ['modalidad_40', 'modalidad_40_retroactiva'] },
  ] satisfies { asignadas: ModalidadBackend[] }[])('conserva la aplicación válida sin modificarla (%j)', async ({ asignadas }) => {
    await iniciarSesion()
    const respuesta = aplicacion(asignadas)
    const fetchMock = stubFetch(() => Promise.resolve(respuesta))
    expect(await useModalidadesApi().asignaciones(CLIENTE.id)).toBe(respuesta)
    expect(consultasAsignaciones(fetchMock)).toBe(1)
  })

  it.each([
    { asignaciones: ['modalidad_10'], pasos: [5] },
    { asignaciones: ['modalidad_40'], pasos: [6] },
    { asignaciones: ['modalidad_40_retroactiva'], pasos: [7] },
    { asignaciones: ['modalidad_10', 'modalidad_40_retroactiva'], pasos: [5, 7] },
    { asignaciones: ['modalidad_40', 'modalidad_40_retroactiva'], pasos: [6, 7] },
  ] satisfies { asignaciones: ModalidadBackend[], pasos: number[] }[])('habilita solamente las etapas asignadas (%j)', async ({ asignaciones, pasos }) => {
    const { wrapper, fetchMock } = await abrir('asesor', { asignaciones, retroactivaActual: true })
    for (const vista of ['card', 'fila'] as const) {
      if (vista === 'fila') await todas(wrapper)
      for (const paso of [5, 6, 7]) {
        const boton = cambio(wrapper, paso, vista)
        expect(boton.attributes('disabled') === undefined).toBe(pasos.includes(paso))
        if (!pasos.includes(paso)) {
          expect(boton.attributes('aria-description')).toContain('no está asignada')
          await boton.trigger('click')
          expect(enDocumento('[role="dialog"]')).toBeNull()
        }
      }
      const paso = pasos[0]!
      await cambio(wrapper, paso, vista).trigger('click')
      await vi.waitFor(() => expect(enDocumento('[role="dialog"] form')).not.toBeNull())
      expect(enDocumento('[role="dialog"]')?.textContent).toContain(etapa(paso).nombre)
      await cerrarDialogo('Cancelar')
    }
    expect(consultasAsignaciones(fetchMock)).toBe(3)
    expect(escrituras(fetchMock)).toHaveLength(0)
  })

  it.each([
    { asignaciones: ['modalidad_10', 'modalidad_40_retroactiva'], pasos: [5, 7] },
    { asignaciones: ['modalidad_40'], pasos: [6] },
  ] satisfies { asignaciones: ModalidadBackend[], pasos: number[] }[])('no ofrece "No aplica" en las etapas 5 a 7 y sí en las demás (%j)', async ({ asignaciones, pasos }) => {
    const { wrapper } = await abrir('asesor', { asignaciones, retroactivaActual: true })
    await todas(wrapper)
    const opciones = () => Array.from(document.body.querySelectorAll<HTMLOptionElement>('[role="dialog"] select[name="estatus_id"] option')).map(o => o.textContent?.trim())
    for (const [paso, ofrece] of [...pasos.map(paso => [paso, false] as const), [8, true] as const]) {
      await vi.waitFor(() => expect(cambio(wrapper, paso, 'fila').attributes('disabled')).toBeUndefined())
      await cambio(wrapper, paso, 'fila').trigger('click')
      await vi.waitFor(() => expect(enDocumento('[role="dialog"] select[name="estatus_id"]'), `paso ${paso}`).not.toBeNull())
      expect(opciones().includes('No aplica'), `paso ${paso}`).toBe(ofrece)
      expect(opciones()).toContain('Bloqueado')
      await cerrarDialogo('Cancelar')
    }
  })

  it('revalida antes de abrir, bloquea temporalmente los tres botones y evita consultas duplicadas', async () => {
    let responder!: (respuesta: unknown) => void
    const { wrapper, fetchMock } = await abrir('asesor', {
      retroactivaActual: true,
      consultaAsignaciones: () => new Promise(resolve => { responder = resolve }),
    })
    for (const paso of [5, 6, 7]) {
      expect(cambio(wrapper, paso).attributes('disabled')).toBeDefined()
      expect(cambio(wrapper, paso).attributes('aria-description')).toContain('Verificando')
      await cambio(wrapper, paso).trigger('click')
    }
    expect(consultasAsignaciones(fetchMock)).toBe(1)
    expect(enDocumento('[role="dialog"]')).toBeNull()
    responder(aplicacion(['modalidad_10']))
    await flushPromises()

    await cambio(wrapper, 5).trigger('click')
    expect(cambio(wrapper, 5).attributes('disabled')).toBeDefined()
    cambio(wrapper, 5).element.dispatchEvent(new MouseEvent('click', { bubbles: true }))
    expect(consultasAsignaciones(fetchMock)).toBe(2)
    expect(enDocumento('[role="dialog"]')).toBeNull()
    responder(aplicacion(['modalidad_10', 'modalidad_40_retroactiva']))
    await vi.waitFor(() => expect(enDocumento('[role="dialog"] form')).not.toBeNull())
    expect(cambio(wrapper, 7).attributes('disabled')).toBeUndefined()
    expect(cambio(wrapper, 6).attributes('disabled')).toBeDefined()
    expect(escrituras(fetchMock)).toHaveLength(0)
  })

  it('ignora una revalidación pendiente del cliente anterior al cambiar de cliente', async () => {
    const otroId = '22222222-2222-4222-8222-222222222222'
    let llamadas = 0
    let resolverAnterior!: (respuesta: unknown) => void
    await iniciarSesion()
    const fetchMock = api('asesor', {
      consultaAsignaciones: async (id) => {
        if (id === otroId) return aplicacion(['modalidad_40'], id)
        if (++llamadas === 1) return aplicacion(['modalidad_10'])
        return new Promise(resolve => { resolverAnterior = resolve })
      },
    })
    const wrapper = registrar(await mountSuspended(SeguimientoTramite, {
      props: { clienteId: CLIENTE.id, etapas: RESPUESTA_ETAPAS, estatus: ESTATUS, eventos: [], avisos: [], documentos: [], usuarios: [] },
    }))
    const boton = (paso: number) => wrapper.find(`[data-etapa-card][data-numero-paso="${paso}"] button[data-accion="cambiar-estatus"]`)
    await vi.waitFor(() => expect(boton(5).attributes('disabled')).toBeUndefined())
    await boton(5).trigger('click')
    await wrapper.setProps({ clienteId: otroId, etapas: { ...RESPUESTA_ETAPAS, etapas: ETAPAS.map(e => ({ ...e, id: `otro-${e.id}`, cliente_id: otroId })) } })
    await vi.waitFor(() => expect(boton(6).attributes('disabled')).toBeUndefined())
    resolverAnterior(aplicacion(['modalidad_10']))
    await flushPromises()
    expect(boton(5).attributes('disabled')).toBeDefined()
    expect(boton(6).attributes('disabled')).toBeUndefined()
    expect(enDocumento('[role="dialog"]')).toBeNull()
    expect((fetchMock.mock.calls as Llamada[]).filter(([ruta]) => ruta === rutaAsignaciones(otroId))).toHaveLength(1)
    expect(escrituras(fetchMock)).toHaveLength(0)
  })

  it('impide abrir el formulario si falla la revalidación de una modalidad previamente asignada', async () => {
    let falla = false
    const { wrapper, fetchMock } = await abrir('asesor', {
      consultaAsignaciones: async () => {
        if (falla) throw errorHttp(500, { message: 'No disponible' })
        return aplicacion(['modalidad_10'])
      },
    })
    falla = true
    await cambio(wrapper, 5).trigger('click')
    await vi.waitFor(() => expect(wrapper.text()).toContain('No se pudieron verificar las modalidades asignadas. Inténtalo nuevamente.'))
    expect(cambio(wrapper, 5).attributes('disabled')).toBeDefined()
    expect(cambio(wrapper, 1).attributes('disabled')).toBeUndefined()
    expect(enDocumento('[role="dialog"]')).toBeNull()
    expect(consultasAsignaciones(fetchMock)).toBe(2)
    expect(escrituras(fetchMock)).toHaveLength(0)
  })

  it('consulta las nuevas asignaciones persistidas al regresar al expediente después de guardar F0', async () => {
    let persistida: AplicacionBackend | null = null
    let marcados: number[] = []
    const { wrapper, fetchMock } = await abrir('asesor', { consultaAsignaciones: async () => persistida, retroactivaActual: true })
    expect(cambio(wrapper, 5).attributes('disabled')).toBeUndefined()
    expect(cambio(wrapper, 6).attributes('disabled')).toBeUndefined()
    wrapper.unmount()

    const original = fetchMock.getMockImplementation()!
    fetchMock.mockImplementation((ruta, o) => {
      const { method, body } = o as Llamada[1]
      if (ruta === `/ruta/clientes/${CLIENTE.id}` && method === 'PATCH') return Promise.resolve({ ...CLIENTE, ...body })
      if (ruta === `/clientes/${CLIENTE.id}/objetivos-especificos`) {
        if (method === 'PUT') marcados = body!.objetivo_ids as number[]
        return Promise.resolve(marcados.map(objetivo_id => ({ cliente_id: CLIENTE.id, objetivo_id })))
      }
      if (ruta === `/clientes/${CLIENTE.id}/diagnostico`) return Promise.resolve(method === 'GET' ? undefined : { id: 'diagnostico' })
      if (ruta === rutaAsignaciones() && method === 'PUT') {
        persistida = aplicacion(body!.modalidades as ModalidadBackend[])
        return Promise.resolve(persistida)
      }
      return original(ruta, o)
    })
    const f0 = registrar(await mountSuspended(F0Objetivos, {
      props: { cliente: CLIENTE, catalogo: [{ id: 4, nombre: 'Modalidad 10' }, { id: 5, nombre: 'Modalidad 40' }, { id: 6, nombre: 'Modalidad 40 retroactiva' }], marcados: [] },
    }))
    const m40 = f0.find('[name="objetivo-5"]')
    await vi.waitFor(() => expect(m40.attributes('disabled')).toBeUndefined())
    await m40.setValue(true)
    await f0.find('[name="objetivo-6"]').setValue(true)
    expect(await f0.vm.enviar()).toBe(true)
    expect((fetchMock.mock.calls as Llamada[]).find(([ruta, o]) => ruta === rutaAsignaciones() && o.method === 'PUT')?.[1].body).toEqual({ modalidades: ['modalidad_40', 'modalidad_40_retroactiva'] })
    f0.unmount()

    const regreso = registrar(await mountSuspended(ExpedientePage))
    await vi.waitFor(() => expect(cambio(regreso, 5).attributes('disabled')).toBeDefined())
    expect(cambio(regreso, 6).attributes('disabled')).toBeUndefined()
    expect(cambio(regreso, 7).attributes('disabled')).toBeUndefined()
    expect(regreso.find('[data-etapa-card][data-numero-paso="5"]').text()).toContain('40%')
    expect(regreso.find('[data-etapa-card][data-numero-paso="6"]').text()).toContain('30%')
  })

  it('consulta el historial de una modalidad no asignada sin alterar su avance ni estatus', async () => {
    const { wrapper, fetchMock } = await abrir('asesor', { asignaciones: ['modalidad_10'] })
    const tarjeta = wrapper.find('[data-etapa-card][data-numero-paso="6"]')
    expect(cambio(wrapper, 6).attributes('disabled')).toBeDefined()
    await tarjeta.find('[data-accion="historial"]').trigger('click')
    await vi.waitFor(() => expect(enDocumento('[role="dialog"] [data-cambio]')).not.toBeNull())
    expect((fetchMock.mock.calls as Llamada[]).some(([ruta]) => ruta === `${rutaEtapa(6)}/historial`)).toBe(true)
    expect(tarjeta.text()).toContain('30%')
    expect(tarjeta.text()).toContain('Bloqueado')
    expect(escrituras(fetchMock)).toHaveLength(0)
  })

  it.each([
    { nombre: 'error HTTP', respuesta: errorHttp(500, { message: 'Error de consulta' }) },
    { nombre: 'HTTP 404', respuesta: errorHttp(404, { message: 'No encontrado' }) },
    { nombre: 'error de conexión', respuesta: new TypeError('Failed to fetch') },
    { nombre: 'respuesta sin aplicación válida', respuesta: ' ' },
    { nombre: 'respuesta falsa', respuesta: false },
    { nombre: 'respuesta numérica', respuesta: 0 },
    { nombre: 'JSON malformado', respuesta: '{' },
    { nombre: 'objeto vacío', respuesta: {} },
    { nombre: 'lista como respuesta completa', respuesta: [] },
    { nombre: 'lista no válida', respuesta: { cliente_id: CLIENTE.id, modalidades: null } },
    { nombre: 'modalidad desconocida', respuesta: { cliente_id: CLIENTE.id, modalidades: [{ modalidad: 'otra_modalidad' }] } },
    { nombre: 'otro cliente', respuesta: aplicacion(['modalidad_10'], 'otro-cliente') },
    { nombre: 'modalidad duplicada', respuesta: aplicacion(['modalidad_10', 'modalidad_10']) },
    { nombre: 'combinación incompatible', respuesta: aplicacion(['modalidad_10', 'modalidad_40']) },
  ])('distingue $nombre de la ausencia de modalidades y permite reintentar', async ({ respuesta }) => {
    let lectura: unknown = respuesta
    const { wrapper, fetchMock } = await abrir('asesor', {
      consultaAsignaciones: async () => {
        if (lectura instanceof Error) throw lectura
        return lectura
      },
    })
    expect(wrapper.text()).toContain('No se pudieron verificar las modalidades asignadas. Inténtalo nuevamente.')
    await todas(wrapper)
    for (const paso of [5, 6, 7]) expect(cambio(wrapper, paso, 'fila').attributes('disabled')).toBeDefined()
    await cambio(wrapper, 5, 'fila').trigger('click')
    expect(enDocumento('[role="dialog"]')).toBeNull()
    expect(cambio(wrapper, 1, 'fila').attributes('disabled')).toBeUndefined()
    await cambio(wrapper, 1, 'fila').trigger('click')
    await vi.waitFor(() => expect(enDocumento('[role="dialog"] form')).not.toBeNull())
    await cerrarDialogo('Cancelar')
    lectura = aplicacion(['modalidad_40'])
    await wrapper.findAll('button').find(b => b.text() === 'Reintentar')!.trigger('click')
    await flushPromises()
    expect(cambio(wrapper, 6, 'fila').attributes('disabled')).toBeUndefined()
    expect(cambio(wrapper, 5, 'fila').attributes('disabled')).toBeDefined()
    expect(wrapper.text()).not.toContain('No se pudieron verificar las modalidades asignadas.')
    expect(escrituras(fetchMock)).toHaveLength(0)
  })
})
