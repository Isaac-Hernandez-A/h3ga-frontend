import { beforeEach, describe, expect, it, vi } from 'vitest'
import { setActivePinia, type Pinia } from 'pinia'
import { flushPromises } from '@vue/test-utils'
import { mockNuxtImport, mountSuspended } from '@nuxt/test-utils/runtime'
import ArchivosPage from '~/pages/clientes/[id]/archivos.vue'
import { formatearFechaCorta } from '~/utils/fechas'
import type { Rol } from '~/types/sesion'
import { SESION_API, errorHttp, stubFetch } from './ayudas'
import { AFORES, LEYES, REGIMENES, USUARIOS_SUPERVISOR } from './clientes-datos'
import { CLIENTE, DOCUMENTOS, ESTATUS, RESPUESTA_ETAPAS, TIPOS_DOCUMENTO } from './expediente-datos'

const { navigateToMock, rutaMock } = await vi.hoisted(async () => {
  const { reactive } = await import('vue')
  return { navigateToMock: vi.fn(), rutaMock: reactive({ params: { id: '' }, path: '', query: {}, meta: {} as Record<string, unknown> }) }
})
mockNuxtImport('navigateTo', () => navigateToMock)
mockNuxtImport('useRoute', () => () => rutaMock)
// $fetch es un auto-import de Nuxt: se redirige al stub global que instala stubFetch() (también su variante .raw).
mockNuxtImport('$fetch', () => {
  const g = globalThis as unknown as { $fetch: ((...a: unknown[]) => unknown) & { raw: (...a: unknown[]) => unknown } }
  return Object.assign((...args: unknown[]) => g.$fetch(...args), { raw: (...args: unknown[]) => g.$fetch.raw(...args) })
})
mockNuxtImport('useToast', () => () => ({ add: vi.fn() }))

type Llamada = [string, { method: string, body?: unknown, headers?: Record<string, string>, responseType?: string }]

function api(rol: Rol = 'asesor', documentos: unknown[] = DOCUMENTOS, recibido?: (documentoId: string) => unknown) {
  const lista = documentos.map(d => ({ ...(d as object) }))
  const mock = stubFetch((ruta, opciones) => {
    const r = ruta as string
    const { method } = opciones as Llamada[1]
    if (r === '/ruta/auth/login') return Promise.resolve({ ...SESION_API, usuario: { ...SESION_API.usuario, rol } })
    if (r === `/ruta/clientes/${CLIENTE.id}`) return Promise.resolve(CLIENTE)
    if (r === `/clientes/${CLIENTE.id}/etapas`) return Promise.resolve(RESPUESTA_ETAPAS)
    // Cada respuesta es una copia, como la de una API real.
    if (r === `/clientes/${CLIENTE.id}/documentos` && method === 'GET') return Promise.resolve(lista.map(d => ({ ...d })))
    if (r === `/clientes/${CLIENTE.id}/documentos` && method === 'POST') {
      const nuevo = { ...DOCUMENTOS[0]!, id: 'd9999999-0000-4000-8000-000000000009', nombre_archivo_original: 'Nuevo archivo.pdf', fecha_carga: '2026-11-11T12:00:00.000Z' }
      lista.push(nuevo)
      return Promise.resolve(nuevo)
    }
    const revision = r.match(new RegExp(`^/clientes/${CLIENTE.id}/documentos/([^/]+)$`))
    if (revision && method === 'PATCH') return Promise.resolve(Object.assign(lista.find(d => (d as { id: string }).id === revision[1])!, (opciones as Llamada[1]).body))
    const marca = r.match(new RegExp(`^/clientes/${CLIENTE.id}/documentos/([^/]+)/recibido$`))
    if (marca && method === 'PATCH') {
      if (recibido) return recibido(marca[1]!)
      return Promise.resolve(Object.assign(lista.find(d => (d as { id: string }).id === marca[1])!, { estatus: 'si' }))
    }
    if (r === '/catalogos/tipos-documento') return Promise.resolve(TIPOS_DOCUMENTO)
    if (r === '/catalogos/estatus') return Promise.resolve(ESTATUS)
    if (r === '/catalogos/regimenes') return Promise.resolve(REGIMENES)
    if (r === '/catalogos/leyes-probables') return Promise.resolve(LEYES)
    if (r === '/catalogos/afores') return Promise.resolve(AFORES)
    if (r === '/ruta/usuarios') return Promise.resolve(USUARIOS_SUPERVISOR)
    if (r === '/agenda' || r === '/avisos') return Promise.resolve([])
    return Promise.reject(errorHttp(404, { message: `sin simular: ${method} ${r}` }))
  })
  // $fetch.raw: la descarga de archivos.
  ;(mock as unknown as { raw: unknown }).raw = vi.fn(() =>
    Promise.resolve({ headers: new Headers({ 'content-disposition': "attachment; filename*=UTF-8''Constancia%20de%20semanas.pdf" }), _data: new Blob(['%PDF-1.4']) }),
  )
  return mock as typeof mock & { raw: ReturnType<typeof vi.fn> }
}

async function abrir(rol: Rol = 'asesor', documentos: unknown[] = DOCUMENTOS, recibido?: (documentoId: string) => unknown) {
  setActivePinia(useNuxtApp().$pinia as Pinia)
  rutaMock.params.id = CLIENTE.id
  const fetchMock = api(rol, documentos, recibido)
  await useSessionStore().iniciarSesion('ana@ejemplo.com', 'secreta123')
  const wrapper = await mountSuspended(ArchivosPage)
  await vi.waitFor(() => expect(wrapper.text()).not.toMatch(/cargando/i))
  return { wrapper, fetchMock }
}
const filas = (w: Awaited<ReturnType<typeof abrir>>['wrapper']) => w.findAll('tbody tr')
const subidas = (m: ReturnType<typeof api>) => (m.mock.calls as Llamada[]).filter(([ruta, o]) => o.method === 'POST' && ruta === `/clientes/${CLIENTE.id}/documentos`)
const enDocumento = (selector: string) => document.body.querySelector<HTMLElement>(selector)

describe('Archivos del cliente (ver archivos)', () => {
  beforeEach(() => {
    sessionStorage.clear()
    navigateToMock.mockReset()
    document.body.innerHTML = ''
  })

  it('muestra el perfil del cliente y la tabla de documentos con nombre, fecha, tipo y estatus', async () => {
    const { wrapper } = await abrir()

    expect(wrapper.find('[data-perfil-nombre]').text()).toBe('María Elena Rodríguez Salas')
    expect(filas(wrapper)).toHaveLength(3)
    const primera = filas(wrapper).find(f => f.text().includes('Constancia de semanas cotizadas.pdf'))!
    expect(primera.text()).toContain('Acta de Nacimiento')
    expect(primera.text()).toContain(formatearFechaCorta('2026-10-01'))
    expect(primera.text()).toContain('Por confirmar')
    expect(filas(wrapper).find(f => f.text().includes('Baja del régimen'))!.text()).toContain('Aprobado')
    expect(filas(wrapper).find(f => f.text().includes('Identificación'))!.text()).toContain('Con observaciones')
  })

  it('muestra el folio en la lista de documentos y "—" cuando el documento aún no lo tiene', async () => {
    const conFolio = DOCUMENTOS.map((d, i) => (i === 0 ? { ...d, numero_referencia: '26-10-001' } : d))
    const { wrapper } = await abrir('asesor', conFolio)

    expect(wrapper.find('thead').text()).toContain('Folio')
    expect(filas(wrapper).find(f => f.text().includes('Constancia'))!.find('[data-dato="folio"]').text()).toBe('26-10-001')
    expect(filas(wrapper).find(f => f.text().includes('Baja del régimen'))!.find('[data-dato="folio"]').text()).toBe('—')
  })

  it('al revisar un documento con folio lo muestra como texto y no lo envía al guardar', async () => {
    const conFolio = DOCUMENTOS.map((d, i) => (i === 0 ? { ...d, numero_referencia: '26-10-001' } : d))
    const { wrapper, fetchMock } = await abrir('auxiliar', conFolio)
    await filas(wrapper).find(f => f.text().includes('Constancia'))!.find('button[data-accion="revisar"]').trigger('click')
    await vi.waitFor(() => expect(enDocumento('[data-dato="numero-referencia"]')).not.toBeNull())

    expect(enDocumento('[data-dato="numero-referencia"]')!.textContent).toBe('26-10-001')
    expect(enDocumento('input[name="numero_referencia"]')).toBeNull()
    const area = enDocumento('textarea[name="observaciones"]') as HTMLTextAreaElement
    area.value = 'Revisado'
    area.dispatchEvent(new Event('input', { bubbles: true }))
    await flushPromises()
    enDocumento('button[data-accion="guardar-revision"]')!.click()
    await flushPromises()
    const patch = (fetchMock.mock.calls as Llamada[]).find(([, o]) => o.method === 'PATCH')!
    expect(patch[1].body).toEqual({ observaciones: 'Revisado' })
  })

  it('busca por nombre de archivo, filtra por tipo y por rango de fechas, y limpia los filtros', async () => {
    const { wrapper } = await abrir()

    await wrapper.find('input[type="search"]').setValue('IDENTIFICACION')
    expect(filas(wrapper)).toHaveLength(1)
    await wrapper.find('input[type="search"]').setValue('')

    await wrapper.find('select[name="filtro-tipo"]').setValue('2')
    expect(filas(wrapper)).toHaveLength(1)
    expect(wrapper.text()).toContain('Baja del régimen')
    await wrapper.find('select[name="filtro-tipo"]').setValue('')

    await wrapper.find('input[name="desde"]').setValue('2026-10-04')
    await wrapper.find('input[name="hasta"]').setValue('2026-10-10')
    expect(filas(wrapper)).toHaveLength(1)
    expect(wrapper.text()).toContain('Baja del régimen')

    await wrapper.find('button[data-accion="limpiar-filtros"]').trigger('click')
    expect(filas(wrapper)).toHaveLength(3)
  })

  it('sin documentos lo dice, y con filtros sin resultados también', async () => {
    const vacio = await abrir('asesor', [])
    expect(vacio.wrapper.text()).toMatch(/aún no hay documentos/i)
    vacio.wrapper.unmount()

    const { wrapper } = await abrir()
    await wrapper.find('input[type="search"]').setValue('zzz')
    expect(wrapper.text()).toMatch(/no hay documentos que coincidan/i)
  })

  it('descargar pide el archivo con el token y lo guarda con el nombre de Content-Disposition (CF-13)', async () => {
    const { wrapper, fetchMock } = await abrir()
    const guardados: string[] = []
    URL.createObjectURL = vi.fn(() => 'blob:prueba')
    URL.revokeObjectURL = vi.fn()
    const clic = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) { guardados.push(this.download) })

    await filas(wrapper).find(f => f.text().includes('Constancia de semanas cotizadas.pdf'))!.find('button[data-accion="descargar"]').trigger('click')
    await flushPromises()

    const [ruta, opciones] = fetchMock.raw.mock.calls[0] as Llamada
    expect(ruta).toBe(`/clientes/${CLIENTE.id}/documentos/${DOCUMENTOS[0]!.id}/descargar`)
    expect(opciones.headers!.Authorization).toBe(`Bearer ${useSessionStore().token}`)
    expect(opciones.responseType).toBe('blob')
    expect(guardados).toEqual(['Constancia de semanas.pdf'])
    clic.mockRestore()
  })

  it('"Añadir documento" lo ven el Asesor y el Auxiliar, pero no el Supervisor', async () => {
    for (const [rol, esperado] of [['asesor', true], ['auxiliar', true], ['supervisor', false]] as const) {
      const { wrapper } = await abrir(rol)
      expect(wrapper.find('button[data-accion="anadir"]').exists(), rol).toBe(esperado)
      wrapper.unmount()
    }
  })

  describe('subir un documento', () => {
    async function abrirModal() {
      const base = await abrir()
      await base.wrapper.find('button[data-accion="anadir"]').trigger('click')
      await vi.waitFor(() => expect(enDocumento('select[name="tipo_documento_id"]')).not.toBeNull())
      const poner = async (selector: string, valor: string) => {
        const el = enDocumento(selector) as HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement
        el.value = valor
        el.dispatchEvent(new Event(el instanceof HTMLSelectElement ? 'change' : 'input', { bubbles: true }))
        await flushPromises()
      }
      const elegirArchivo = async (archivo: File) => {
        const input = enDocumento('input[name="archivo"]') as HTMLInputElement
        Object.defineProperty(input, 'files', { value: [archivo], configurable: true })
        input.dispatchEvent(new Event('change', { bubbles: true }))
        await flushPromises()
      }
      const confirmar = async () => {
        enDocumento('button[data-accion="confirmar-subir"]')!.click()
        await flushPromises()
      }
      return { ...base, poner, elegirArchivo, confirmar }
    }

    it('valida tipo de documento y archivo antes de enviar', async () => {
      const { fetchMock, confirmar } = await abrirModal()

      await confirmar()

      expect(document.body.textContent).toMatch(/elige el tipo de documento/i)
      expect(document.body.textContent).toMatch(/elige un archivo/i)
      expect(subidas(fetchMock)).toHaveLength(0)
    })

    it('rechaza en el navegador un tipo distinto de PDF, JPG o PNG y un archivo de más de 10 MB', async () => {
      const { fetchMock, poner, elegirArchivo, confirmar } = await abrirModal()
      await poner('select[name="tipo_documento_id"]', '1')

      await elegirArchivo(new File(['x'], 'hoja.docx', { type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' }))
      await confirmar()
      expect(document.body.textContent).toMatch(/solo se aceptan pdf, jpg o png/i)

      await elegirArchivo(new File([new Uint8Array(10 * 1024 * 1024 + 1)], 'grande.pdf', { type: 'application/pdf' }))
      await confirmar()
      expect(document.body.textContent).toMatch(/no debe pesar más de 10 mb/i)
      expect(subidas(fetchMock)).toHaveLength(0)
    })

    it('no ofrece el campo de número de referencia: el folio lo genera el backend', async () => {
      await abrirModal()
      expect(enDocumento('input[name="numero_referencia"]')).toBeNull()
      expect(document.body.textContent).not.toMatch(/número de referencia/i)
    })

    it('envía multipart a POST /clientes/{id}/documentos con tipo, archivo y observaciones, sin numero_referencia, y agrega el documento a la tabla', async () => {
      const { wrapper, fetchMock, poner, elegirArchivo, confirmar } = await abrirModal()
      await poner('select[name="tipo_documento_id"]', '3')
      await poner('textarea[name="observaciones"]', 'Frente y vuelta')
      await elegirArchivo(new File(['%PDF-1.4'], 'Nuevo archivo.pdf', { type: 'application/pdf' }))

      await confirmar()

      const [ruta, opciones] = subidas(fetchMock)[0]!
      expect(ruta).toBe(`/clientes/${CLIENTE.id}/documentos`)
      expect(opciones.body).toBeInstanceOf(FormData)
      const datos = opciones.body as FormData
      expect(datos.get('tipo_documento_id')).toBe('3')
      expect(datos.has('numero_referencia')).toBe(false)
      expect(datos.get('observaciones')).toBe('Frente y vuelta')
      expect((datos.get('archivo') as File).name).toBe('Nuevo archivo.pdf')
      expect(opciones.headers!['Content-Type']).toBeUndefined()
      await vi.waitFor(() => expect(filas(wrapper)).toHaveLength(4))
      expect(wrapper.text()).toContain('Nuevo archivo.pdf')
    })

    it('un error del servidor al subir se muestra en el formulario y no cierra el modal', async () => {
      const { fetchMock, poner, elegirArchivo, confirmar } = await abrirModal()
      const original = fetchMock.getMockImplementation()!
      fetchMock.mockImplementation((ruta, opciones) =>
        (opciones as Llamada[1]).method === 'POST' ? Promise.reject(errorHttp(400, { message: 'Solo se aceptan archivos PDF, JPG o PNG.' })) : original(ruta, opciones))
      await poner('select[name="tipo_documento_id"]', '1')
      await elegirArchivo(new File(['x'], 'a.pdf', { type: 'application/pdf' }))

      await confirmar()

      expect(document.body.querySelector('[role="alert"]')?.textContent).toContain('Solo se aceptan archivos PDF, JPG o PNG.')
      expect(enDocumento('select[name="tipo_documento_id"]')).not.toBeNull()
    })
  })

  describe('vista previa del archivo', () => {
    const clicIcono = async (wrapper: Awaited<ReturnType<typeof abrir>>['wrapper'], nombre: string) => {
      const fila = filas(wrapper).find(f => f.text().includes(nombre))!
      await fila.find('[data-accion="vista-previa"]').trigger('click')
      await flushPromises()
    }
    beforeEach(() => {
      URL.createObjectURL = vi.fn(() => 'blob:vista-previa')
      URL.revokeObjectURL = vi.fn()
    })

    it('al picar el documento se abre una ventana con el PDF, pedido con el token', async () => {
      const { wrapper, fetchMock } = await abrir()
      await clicIcono(wrapper, 'Constancia de semanas cotizadas.pdf')

      await vi.waitFor(() => expect(enDocumento('iframe[data-vista-pdf]')).not.toBeNull())
      expect(enDocumento('iframe[data-vista-pdf]')!.getAttribute('src')).toBe('blob:vista-previa')
      const [ruta, opciones] = fetchMock.raw.mock.calls[0] as Llamada
      expect(ruta).toBe(`/clientes/${CLIENTE.id}/documentos/${DOCUMENTOS[0]!.id}/descargar`)
      expect(opciones.headers!.Authorization).toBe(`Bearer ${useSessionStore().token}`)
      expect(document.body.textContent).toContain('Constancia de semanas cotizadas.pdf')
    })

    it('una imagen se muestra como imagen', async () => {
      const { wrapper } = await abrir()
      await clicIcono(wrapper, 'Identificación oficial.png')
      await vi.waitFor(() => expect(enDocumento('img[data-vista-imagen]')).not.toBeNull())
      expect(enDocumento('iframe[data-vista-pdf]')).toBeNull()
    })

    it('al cerrar la ventana se libera el archivo', async () => {
      const { wrapper } = await abrir()
      await clicIcono(wrapper, 'Constancia de semanas cotizadas.pdf')
      await vi.waitFor(() => expect(enDocumento('iframe[data-vista-pdf]')).not.toBeNull())
      enDocumento('button[data-accion="cerrar-vista"]')!.click()
      await flushPromises()
      expect(enDocumento('iframe[data-vista-pdf]')).toBeNull()
      expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:vista-previa')
    })

    it('si no se puede abrir el archivo lo dice en la ventana', async () => {
      const { wrapper, fetchMock } = await abrir()
      fetchMock.raw.mockImplementation(() => Promise.reject(errorHttp(404, { message: 'Archivo no encontrado' })))
      await clicIcono(wrapper, 'Constancia de semanas cotizadas.pdf')
      await vi.waitFor(() => expect(document.body.textContent).toMatch(/no se pudo abrir el archivo/i))
    })
  })

  describe('revisar un documento', () => {
    const PRIMERO = DOCUMENTOS[0]!.id

    it('"Revisar" lo ven el Asesor y el Auxiliar, pero no el Supervisor', async () => {
      for (const [rol, esperado] of [['asesor', true], ['auxiliar', true], ['supervisor', false]] as const) {
        const { wrapper } = await abrir(rol)
        expect(wrapper.find('button[data-accion="revisar"]').exists(), rol).toBe(esperado)
        wrapper.unmount()
      }
    })

    async function abrirRevision(rol: Rol = 'auxiliar') {
      const base = await abrir(rol)
      const fila = filas(base.wrapper).find(f => f.text().includes('Constancia de semanas cotizadas.pdf'))!
      await fila.find('button[data-accion="revisar"]').trigger('click')
      await vi.waitFor(() => expect(enDocumento('textarea[name="observaciones"]')).not.toBeNull())
      const elegir = async (estatus: string) => { enDocumento(`input[type="radio"][name="estatus"][value="${estatus}"]`)!.click(); await flushPromises() }
      const poner = async (selector: string, valor: string) => {
        const el = enDocumento(selector) as HTMLInputElement | HTMLTextAreaElement
        el.value = valor
        el.dispatchEvent(new Event('input', { bubbles: true }))
        await flushPromises()
      }
      const guardar = async () => { enDocumento('button[data-accion="guardar-revision"]')!.click(); await flushPromises() }
      const revisiones = () => (base.fetchMock.mock.calls as Llamada[]).filter(([r, o]) => o.method === 'PATCH' && r === `/clientes/${CLIENTE.id}/documentos/${PRIMERO}`)
      return { ...base, elegir, poner, guardar, revisiones }
    }

    it('abre una ventana con el archivo, su tipo y el estatus actual, y no deja guardar mientras no haya cambios', async () => {
      await abrirRevision()
      expect(document.body.textContent).toContain('Constancia de semanas cotizadas.pdf')
      expect(document.body.textContent).toContain('Acta de Nacimiento')
      expect((enDocumento('input[type="radio"][name="estatus"][value="por_confirmar"]') as HTMLInputElement).checked).toBe(true)
      expect(enDocumento('button[data-accion="guardar-revision"]')!.hasAttribute('disabled')).toBe(true)
    })

    it('ofrece los tres estatus del contrato: Aprobado, Por confirmar y Con observaciones', async () => {
      await abrirRevision()
      const valores = [...document.body.querySelectorAll('input[type="radio"][name="estatus"]')].map(i => (i as HTMLInputElement).value)
      expect(valores).toEqual(['si', 'por_confirmar', 'no'])
    })

    it('aprobar envía PATCH solo con el estatus nuevo, actualiza la fila y cierra la ventana', async () => {
      const { wrapper, elegir, guardar, revisiones } = await abrirRevision()
      await elegir('si')
      await guardar()

      expect(revisiones()).toHaveLength(1)
      expect(revisiones()[0]![1].body).toEqual({ estatus: 'si' })
      await vi.waitFor(() => expect(enDocumento('textarea[name="observaciones"]')).toBeNull())
      expect(filas(wrapper).find(f => f.text().includes('Constancia'))!.text()).toContain('Aprobado')
    })

    it('"Con observaciones" exige explicar qué observación tiene y la muestra en la tabla', async () => {
      const { wrapper, elegir, poner, guardar, revisiones } = await abrirRevision()
      await elegir('no')
      await guardar()
      expect(document.body.textContent).toMatch(/indica qué observación tiene el documento/i)
      expect(revisiones()).toHaveLength(0)

      await poner('textarea[name="observaciones"]', 'Falta la hoja 2')
      await guardar()
      expect(revisiones()[0]![1].body).toEqual({ estatus: 'no', observaciones: 'Falta la hoja 2' })
      await vi.waitFor(() => expect(filas(wrapper).find(f => f.text().includes('Constancia'))!.text()).toContain('Falta la hoja 2'))
    })

    it('puede capturar las observaciones sin cambiar el estatus y no envía numero_referencia', async () => {
      const { poner, guardar, revisiones } = await abrirRevision()
      await poner('textarea[name="observaciones"]', 'Folio confirmado')
      await guardar()
      expect(revisiones()[0]![1].body).toEqual({ observaciones: 'Folio confirmado' })
    })

    it('muestra el número de referencia como dato de solo lectura, sin input editable', async () => {
      await abrirRevision()
      expect(enDocumento('input[name="numero_referencia"]')).toBeNull()
      expect(enDocumento('[data-dato="numero-referencia"]')!.textContent).toBe('Sin folio')
    })

    it('un error del servidor se muestra en la ventana y no la cierra', async () => {
      const { fetchMock, elegir, guardar } = await abrirRevision('asesor')
      const original = fetchMock.getMockImplementation()!
      fetchMock.mockImplementation((ruta, opciones) =>
        (opciones as Llamada[1]).method === 'PATCH' ? Promise.reject(errorHttp(400, { message: 'El estatus no es válido.' })) : original(ruta, opciones))
      await elegir('si')
      await guardar()
      expect(document.body.querySelector('[role="alert"]')?.textContent).toContain('El estatus no es válido.')
      expect(enDocumento('textarea[name="observaciones"]')).not.toBeNull()
    })
  })

  it('si falla la carga de los documentos muestra un error con reintentar', async () => {
    setActivePinia(useNuxtApp().$pinia as Pinia)
    rutaMock.params.id = CLIENTE.id
    const base = api()
    stubFetch((ruta, opciones) => {
      if (ruta === `/clientes/${CLIENTE.id}/documentos`) return Promise.reject(errorHttp(500, { message: 'Error interno del servidor' }))
      return (base as unknown as (...a: unknown[]) => unknown)(ruta, opciones)
    })
    await useSessionStore().iniciarSesion('ana@ejemplo.com', 'secreta123')

    const wrapper = await mountSuspended(ArchivosPage)
    await vi.waitFor(() => expect(wrapper.text()).toMatch(/no se pudieron cargar los documentos/i))

    expect(wrapper.find('button[data-accion="reintentar"]').exists()).toBe(true)
  })

  it('el botón "Regresar" vuelve al expediente', async () => {
    const { wrapper } = await abrir()

    expect(wrapper.find('a[data-accion="regresar"]').attributes('href')).toBe(`/clientes/${CLIENTE.id}`)
  })
})

describe('Archivos del cliente: marcar un documento como recibido', () => {
  const PRIMERO = DOCUMENTOS[0]!.id // por_confirmar
  const OBSERVADO = DOCUMENTOS[2]!.id // no
  const fila = (w: Awaited<ReturnType<typeof abrir>>['wrapper'], nombre: string) => filas(w).find(f => f.text().includes(nombre))!
  const marcas = (m: ReturnType<typeof api>) => (m.mock.calls as Llamada[]).filter(([r, o]) => o.method === 'PATCH' && r.endsWith('/recibido'))

  beforeEach(() => {
    sessionStorage.clear()
    navigateToMock.mockReset()
    document.body.innerHTML = ''
  })

  it('"Marcar recibido" lo ven el Asesor y el Auxiliar, no el Supervisor', async () => {
    for (const [rol, esperado] of [['asesor', true], ['auxiliar', true], ['supervisor', false]] as const) {
      const { wrapper } = await abrir(rol)
      expect(wrapper.find('button[data-accion="marcar-recibido"]').exists(), rol).toBe(esperado)
      wrapper.unmount()
    }
  })

  it('solo aparece en los documentos que aún no están recibidos', async () => {
    const { wrapper } = await abrir('asesor')
    expect(fila(wrapper, 'Constancia de semanas cotizadas.pdf').find('button[data-accion="marcar-recibido"]').exists()).toBe(true)
    expect(fila(wrapper, 'Identificación oficial.png').find('button[data-accion="marcar-recibido"]').exists()).toBe(true)
    expect(fila(wrapper, 'Baja del régimen obligatorio.pdf').find('button[data-accion="marcar-recibido"]').exists()).toBe(false)
  })

  it('envía PATCH sin cuerpo a /recibido y deja la fila como "Aprobado"', async () => {
    const { wrapper, fetchMock } = await abrir('asesor')
    await fila(wrapper, 'Constancia de semanas cotizadas.pdf').find('button[data-accion="marcar-recibido"]').trigger('click')
    await vi.waitFor(() => expect(marcas(fetchMock)).toHaveLength(1))
    const [ruta, opciones] = marcas(fetchMock)[0]!
    expect(ruta).toBe(`/clientes/${CLIENTE.id}/documentos/${PRIMERO}/recibido`)
    expect(opciones.body).toBeUndefined()
    await vi.waitFor(() => expect(fila(wrapper, 'Constancia de semanas cotizadas.pdf').text()).toContain('Aprobado'))
    expect(fila(wrapper, 'Constancia de semanas cotizadas.pdf').find('button[data-accion="marcar-recibido"]').exists()).toBe(false)
  })

  it('un documento observado también se puede marcar como recibido', async () => {
    const { wrapper, fetchMock } = await abrir('auxiliar')
    await fila(wrapper, 'Identificación oficial.png').find('button[data-accion="marcar-recibido"]').trigger('click')
    await vi.waitFor(() => expect(marcas(fetchMock)[0]![0]).toContain(OBSERVADO))
  })

  it('un 403 explica quién puede marcar documentos y no cambia la fila', async () => {
    const { wrapper } = await abrir('asesor', DOCUMENTOS, () => Promise.reject(errorHttp(403, { message: 'Prohibido' })))
    await fila(wrapper, 'Constancia de semanas cotizadas.pdf').find('button[data-accion="marcar-recibido"]').trigger('click')
    await vi.waitFor(() => expect(wrapper.find('[role="alert"][data-error-recibido]').exists()).toBe(true))
    expect(wrapper.find('[data-error-recibido]').text()).toMatch(/asesor dueño del cliente|auxiliar/i)
    expect(fila(wrapper, 'Constancia de semanas cotizadas.pdf').text()).toContain('Por confirmar')
  })

  it('un 409 avisa que el cliente está pausado', async () => {
    const { wrapper } = await abrir('asesor', DOCUMENTOS, () => Promise.reject(errorHttp(409, { message: 'Cliente pausado' })))
    await fila(wrapper, 'Constancia de semanas cotizadas.pdf').find('button[data-accion="marcar-recibido"]').trigger('click')
    await vi.waitFor(() => expect(wrapper.find('[data-error-recibido]').exists()).toBe(true))
    expect(wrapper.find('[data-error-recibido]').text()).toMatch(/pausado/i)
  })

  it('un 404 pide actualizar la lista y otro error lo dice sin culpar al usuario', async () => {
    const { wrapper } = await abrir('asesor', DOCUMENTOS, () => Promise.reject(errorHttp(404, { message: 'No existe' })))
    await fila(wrapper, 'Constancia de semanas cotizadas.pdf').find('button[data-accion="marcar-recibido"]').trigger('click')
    await vi.waitFor(() => expect(wrapper.find('[data-error-recibido]').text()).toMatch(/ya no existe|actualiza/i))
  })

  it('el aviso de error se cierra al volver a intentar con éxito', async () => {
    let intento = 0
    const { wrapper } = await abrir('asesor', DOCUMENTOS, (id) => {
      intento++
      return intento === 1 ? Promise.reject(errorHttp(409, { message: 'x' })) : Promise.resolve({ ...DOCUMENTOS.find(d => d.id === id)!, estatus: 'si' })
    })
    const boton = () => fila(wrapper, 'Constancia de semanas cotizadas.pdf').find('button[data-accion="marcar-recibido"]')
    await boton().trigger('click')
    await vi.waitFor(() => expect(wrapper.find('[data-error-recibido]').exists()).toBe(true))
    await boton().trigger('click')
    await vi.waitFor(() => expect(wrapper.find('[data-error-recibido]').exists()).toBe(false))
  })

  describe('un documento ya recibido no se reemplaza', () => {
    async function abrirSubir(rol: Rol = 'asesor') {
      const base = await abrir(rol)
      await base.wrapper.find('button[data-accion="anadir"]').trigger('click')
      await vi.waitFor(() => expect(enDocumento('select[name="tipo_documento_id"]')).not.toBeNull())
      return base
    }
    const opcion = (tipoId: number) => document.body.querySelector<HTMLOptionElement>(`select[name="tipo_documento_id"] option[value="${tipoId}"]`)!

    it('en el formulario de subida el tipo ya recibido sale deshabilitado y con "(ya recibido)"', async () => {
      await abrirSubir()
      expect(opcion(2).disabled).toBe(true)
      expect(opcion(2).textContent).toMatch(/ya recibido/i)
      expect(opcion(1).disabled).toBe(false)
      expect(opcion(1).textContent).not.toMatch(/ya recibido/i)
    })
  })
})
