import { beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import { mockNuxtImport, mountSuspended } from '@nuxt/test-utils/runtime'
import Detalle from '~/pages/modalidades/[id].vue'
import { useModalidadesApi } from '~/composables/useModalidadesApi'
import { ApiError } from '~/utils/api-error'
import type { ActualizarModalidad, AplicacionBackend, CatalogoEstatus, DetalleClienteBackend, DetalleModalidadBackend, SeguimientoBackend } from '~/types/modalidades-api'

const id = '11111111-1111-4111-8111-111111111111'
const rutaCliente = `/gestion/modalidades/clientes/${id}`
const rutaModalidad = `${rutaCliente}/modalidades/modalidad_10`
const mocks = vi.hoisted(() => ({
  get: vi.fn(), patch: vi.fn(), toast: vi.fn(), cerrarSesion: vi.fn(),
  avisos: { lista: [], cargar: vi.fn(async () => {}) },
  ruta: { params: { id: '11111111-1111-4111-8111-111111111111' }, query: {} },
}))
vi.mock('~/composables/useGestionApi', () => ({ useGestionApi: () => ({ get: mocks.get, patch: mocks.patch }) }))
vi.mock('~/stores/gestion-session', () => ({ useGestionSessionStore: () => ({ usuario: { nombre: 'Asesor' }, cerrarSesion: mocks.cerrarSesion }) }))
mockNuxtImport('useRoute', () => () => mocks.ruta)
mockNuxtImport('useToast', () => () => ({ add: mocks.toast }))
mockNuxtImport('useAvisosStore', () => () => mocks.avisos)
mockNuxtImport('useApi', () => () => ({ get: vi.fn(async () => []) }))

const catalogo: CatalogoEstatus[] = [
  { id: 1, nombre: 'No aplica', categoria: 'no_aplica', terminal: true, alternativo: true },
  { id: 2, nombre: 'Por iniciar', categoria: 'pendiente', terminal: false, alternativo: false },
  { id: 3, nombre: 'En proceso cliente', categoria: 'en_proceso', terminal: false, alternativo: false },
  { id: 4, nombre: 'En proceso asesor', categoria: 'en_proceso', terminal: false, alternativo: false },
  { id: 5, nombre: 'En proceso Instituto', categoria: 'en_proceso', terminal: false, alternativo: false },
  { id: 6, nombre: 'Finalizado', categoria: 'completado', terminal: true, alternativo: false },
  { id: 7, nombre: 'Bloqueado', categoria: 'excepcion', terminal: false, alternativo: true },
  { id: 8, nombre: 'Cancelado', categoria: 'excepcion', terminal: true, alternativo: true },
  { id: 9, nombre: 'Detenido', categoria: 'excepcion', terminal: false, alternativo: true },
]

function estatus(id: number) {
  const item = catalogo.find(item => item.id === id)!
  return { id: item.id, nombre: item.nombre }
}

const cliente = {
  id, nombre: 'Cliente', apellido_paterno: 'Prueba', apellido_materno: null,
  fecha_ingreso: null, nss: null, semanas_imss_reconocidas: null, afore: null, regimen_principal: null,
}
function seguimiento(estatusId = 2): SeguimientoBackend {
  return {
    modalidad: 'modalidad_10', etapa_tramite_id: 'etapa-1', estatus: estatus(estatusId),
    avance_porcentaje: estatusId === 2 ? 10 : null, fecha_compromiso: null, fecha_completada: null, accion_a_realizar: null,
    fecha_cita_imss: null, ultimo_salario_diario_registrado: null, motivo_cierre: null,
    creado_el: null, actualizado_el: null,
  }
}

let actual: SeguimientoBackend
let estadoGeneral: AplicacionBackend['estado_general']
let fallaCliente: boolean
let fallaDetalle: boolean

beforeEach(() => {
  vi.resetAllMocks()
  mocks.avisos.cargar.mockResolvedValue(undefined)
  actual = seguimiento()
  estadoGeneral = 'PENDIENTE'
  fallaCliente = false
  fallaDetalle = false
  mocks.get.mockImplementation(async (ruta: string) => {
    if (ruta.endsWith('/catalogos')) return { estatus: catalogo }
    if (ruta === rutaCliente) {
      if (fallaCliente) throw new ApiError(500, 'Consulta no disponible')
      return {
        cliente, seguimiento: { id: 'aplicacion', cliente_id: id, tipo_modalidad: 'modalidad_10', estado_general: estadoGeneral, modalidades: [structuredClone(actual)] },
        agenda: { eventos: [], compromisos: [], citas_imss: [] }, documentos: [],
      } satisfies DetalleClienteBackend
    }
    if (ruta === rutaModalidad) {
      if (fallaDetalle) throw new ApiError(500, 'Detalle no disponible')
      return {
        cliente, seguimiento: structuredClone(actual), diagnostico_referencia: null, etapa_referencia: null,
        limitaciones: { etapa_no_disponible: false, sincronizacion_etapa_modalidad: false, finales_alternativos_pendientes: false },
      } satisfies DetalleModalidadBackend
    }
    throw new Error(`Ruta sin simular: ${ruta}`)
  })
  mocks.patch.mockImplementation(async (_ruta: string, cambios: ActualizarModalidad) => {
    actual = {
      ...actual,
      estatus: cambios.estatus_id === undefined ? actual.estatus : estatus(cambios.estatus_id),
      avance_porcentaje: cambios.estatus_id === 2 ? 10 : cambios.estatus_id === 6 ? 100 : cambios.avance_porcentaje ?? actual.avance_porcentaje,
      motivo_cierre: cambios.motivo_rechazo ?? actual.motivo_cierre,
      fecha_cita_imss: cambios.fecha_cita_imss === undefined ? actual.fecha_cita_imss : cambios.fecha_cita_imss,
    }
    // El valor general lo proporciona el servidor, aunque difiera del cálculo local.
    estadoGeneral = 'EN PROCESO'
    return structuredClone(actual)
  })
})

async function abrir() {
  const wrapper = await mountSuspended(Detalle, { global: { stubs: { ModalidadesPerfil: true, SubirDocumento: true } } })
  await vi.waitFor(() => expect(wrapper.text()).toContain('Resumen de las modalidades'))
  return wrapper
}
type Pagina = Awaited<ReturnType<typeof abrir>>
const boton = (wrapper: Pagina, texto: string) => wrapper.findAll('button').find(b => b.text() === texto)!
const selector = (wrapper: Pagina) => wrapper.find('select')
const avanceInput = (wrapper: Pagina) => wrapper.find('input[type="number"][step="1"]')
const valorAvance = (wrapper: Pagina) => (avanceInput(wrapper).element as HTMLInputElement).value
const botonesGuardar = (wrapper: Pagina) => wrapper.findAll('button').filter(b => b.text() === 'Guardar cambios')
const pasos = (wrapper: Pagina) => wrapper.findAll('[data-slot="item"][data-state]')
async function abrirModalidad(wrapper: Pagina) {
  await boton(wrapper, 'Modalidad 10').trigger('click')
  await flushPromises()
}

describe('Solicitud PATCH de Modalidades', () => {
  it('envía exclusivamente las claves del DTO y conserva el cero y los nulos', async () => {
    await useModalidadesApi().actualizar(id, 'm10', {
      estatus_id: 7, avance_porcentaje: 0, motivo_rechazo: 'Motivo', fecha_cita_imss: null,
      ultimo_salario_diario_registrado: null,
      fase_id: 2, fecha_compromiso: '2026-12-20', fecha_completada: null, accion_a_realizar: 'Acción',
    } as ActualizarModalidad)
    expect(mocks.patch).toHaveBeenCalledExactlyOnceWith(rutaModalidad, {
      estatus_id: 7, avance_porcentaje: 0, motivo_rechazo: 'Motivo', fecha_cita_imss: null, ultimo_salario_diario_registrado: null,
    })
  })
  it.each([-1, 101, 2.5, NaN])('rechaza un avance inválido (%s) antes de enviar la petición', async (avance) => {
    await expect(useModalidadesApi().actualizar(id, 'm10', { avance_porcentaje: avance })).rejects.toMatchObject({ status: 400 })
    expect(mocks.patch).not.toHaveBeenCalled()
  })
  it('admite el límite superior de avance y omite campos no enviados', async () => {
    await useModalidadesApi().actualizar(id, 'm10', { avance_porcentaje: 100 })
    expect(mocks.patch).toHaveBeenCalledExactlyOnceWith(rutaModalidad, { avance_porcentaje: 100 })
  })
})

describe('Estatus y recuperación de Modalidades', () => {
  it('guarda únicamente el porcentaje y actualiza el encabezado al confirmar el backend', async () => {
    actual = { ...seguimiento(3), avance_porcentaje: 40 }
    const wrapper = await abrir()
    await abrirModalidad(wrapper)
    expect(botonesGuardar(wrapper)).toHaveLength(2)
    expect(botonesGuardar(wrapper).every(b => b.attributes('disabled') !== undefined)).toBe(true)
    await avanceInput(wrapper).setValue('60')
    expect(botonesGuardar(wrapper).every(b => b.attributes('disabled') === undefined)).toBe(true)
    let confirmar!: (value: SeguimientoBackend) => void
    mocks.patch.mockImplementationOnce(() => new Promise<SeguimientoBackend>(resolve => { confirmar = resolve }))
    await botonesGuardar(wrapper)[1]!.trigger('click')
    expect(mocks.patch).toHaveBeenCalledExactlyOnceWith(rutaModalidad, { avance_porcentaje: 60 })
    expect(mocks.toast).not.toHaveBeenCalledWith(expect.objectContaining({ title: 'Cambios guardados' }))
    expect(wrapper.text()).toContain('Avance de la modalidad: 40%')
    expect(botonesGuardar(wrapper).every(b => b.attributes('disabled') !== undefined)).toBe(true)
    actual = { ...actual, avance_porcentaje: 60 }
    confirmar(structuredClone(actual))
    await flushPromises()
    expect(wrapper.text()).toContain('Avance de la modalidad: 60%')
    expect(mocks.toast).toHaveBeenCalledWith(expect.objectContaining({ title: 'Cambios guardados' }))
    expect(botonesGuardar(wrapper).every(b => b.attributes('disabled') !== undefined)).toBe(true)
  })

  it('conserva el porcentaje editado al cambiar entre estatus En proceso y guarda ambos datos', async () => {
    actual = { ...seguimiento(3), avance_porcentaje: 40 }
    const wrapper = await abrir()
    await abrirModalidad(wrapper)
    await avanceInput(wrapper).setValue('70')
    await selector(wrapper).setValue('4')
    expect(valorAvance(wrapper)).toBe('70')
    await botonesGuardar(wrapper)[0]!.trigger('click')
    await flushPromises()
    expect(mocks.patch).toHaveBeenCalledExactlyOnceWith(rutaModalidad, { estatus_id: 4, avance_porcentaje: 70 })
    expect(wrapper.text()).toContain('Avance de la modalidad: 70%')
  })

  it.each([3, 4, 5])('acepta los límites enteros de avance y rechaza valores inválidos para el estatus %i', async (estatusId) => {
    actual = { ...seguimiento(estatusId), avance_porcentaje: 40 }
    const wrapper = await abrir()
    await abrirModalidad(wrapper)
    for (const valor of ['', '19', '91', '20.5']) {
      await avanceInput(wrapper).setValue(valor)
      expect(botonesGuardar(wrapper).every(b => b.attributes('disabled') !== undefined)).toBe(true)
      await botonesGuardar(wrapper)[0]!.trigger('click')
      expect(mocks.patch).not.toHaveBeenCalled()
    }
    for (const valor of ['20', '90']) {
      await avanceInput(wrapper).setValue(valor)
      expect(botonesGuardar(wrapper).every(b => b.attributes('disabled') === undefined)).toBe(true)
      await botonesGuardar(wrapper)[0]!.trigger('click')
      await flushPromises()
    }
    expect(mocks.patch.mock.calls).toEqual([[rutaModalidad, { avance_porcentaje: 20 }], [rutaModalidad, { avance_porcentaje: 90 }]])
  })

  it.each([[2, 10], [6, 100]])('guarda solo el estatus %i y muestra el avance fijo %i confirmado', async (estatusId, porcentaje) => {
    actual = { ...seguimiento(4), avance_porcentaje: 40 }
    const wrapper = await abrir()
    await abrirModalidad(wrapper)
    await selector(wrapper).setValue(String(estatusId))
    expect(valorAvance(wrapper)).toBe(String(porcentaje))
    expect(avanceInput(wrapper).attributes('disabled')).toBeDefined()
    expect(botonesGuardar(wrapper).every(b => b.attributes('disabled') === undefined)).toBe(true)
    await botonesGuardar(wrapper)[0]!.trigger('click')
    await flushPromises()
    expect(mocks.patch).toHaveBeenCalledExactlyOnceWith(rutaModalidad, { estatus_id: estatusId })
    expect(wrapper.text()).toContain(`Avance de la modalidad: ${porcentaje}%`)
  })

  it.each([7, 8, 9])('conserva el avance persistido al seleccionar el estatus alternativo %i', async (estatusId) => {
    actual = { ...seguimiento(4), avance_porcentaje: 40 }
    const wrapper = await abrir()
    await abrirModalidad(wrapper)
    await avanceInput(wrapper).setValue('70')
    await boton(wrapper, estatus(estatusId).nombre).trigger('click')
    expect(valorAvance(wrapper)).toBe('40')
    expect(avanceInput(wrapper).attributes('disabled')).toBeDefined()
    if (estatusId === 7) await wrapper.find('textarea').setValue('Motivo de bloqueo')
    await botonesGuardar(wrapper)[1]!.trigger('click')
    await flushPromises()
    expect(mocks.patch).toHaveBeenCalledExactlyOnceWith(rutaModalidad, estatusId === 7 ? { estatus_id: 7, motivo_rechazo: 'Motivo de bloqueo' } : { estatus_id: estatusId })
    expect(valorAvance(wrapper)).toBe('40')
    expect(wrapper.text()).toContain('Avance de la modalidad: 40%')
  })

  it('cancela los cambios de porcentaje y de estatus y restaura los valores persistidos', async () => {
    actual = { ...seguimiento(4), avance_porcentaje: 40, fecha_cita_imss: '2027-01-10' }
    const wrapper = await abrir()
    await abrirModalidad(wrapper)
    await selector(wrapper).setValue('5')
    await avanceInput(wrapper).setValue('80')
    await wrapper.find('input[type="date"]').setValue('2027-01-15')
    await boton(wrapper, 'Cancelar').trigger('click')
    expect(valorAvance(wrapper)).toBe('40')
    expect((selector(wrapper).element as HTMLSelectElement).value).toBe('4')
    expect((wrapper.find('input[type="date"]').element as HTMLInputElement).value).toBe('2027-01-10')
    expect(botonesGuardar(wrapper).every(b => b.attributes('disabled') !== undefined)).toBe(true)
    expect(mocks.patch).not.toHaveBeenCalled()
  })

  it('restaura un avance persistido ausente al cancelar un cambio de estatus', async () => {
    actual = { ...seguimiento(6), avance_porcentaje: null }
    const wrapper = await abrir()
    await abrirModalidad(wrapper)
    await selector(wrapper).setValue('4')
    await avanceInput(wrapper).setValue('50')
    await boton(wrapper, 'Cancelar').trigger('click')
    expect(valorAvance(wrapper)).toBe('')
    expect((selector(wrapper).element as HTMLSelectElement).value).toBe('6')
    expect(botonesGuardar(wrapper).every(b => b.attributes('disabled') !== undefined)).toBe(true)
  })

  it('conserva un borrador nuevo durante un reintento de sincronización que devuelve los mismos valores persistidos', async () => {
    actual = { ...seguimiento(3), avance_porcentaje: 40 }
    const wrapper = await abrir()
    await abrirModalidad(wrapper)
    fallaCliente = true
    await avanceInput(wrapper).setValue('50')
    await botonesGuardar(wrapper)[0]!.trigger('click')
    await flushPromises()
    await selector(wrapper).setValue('4')
    await avanceInput(wrapper).setValue('70')
    fallaCliente = false
    await boton(wrapper, 'Reintentar sincronización').trigger('click')
    await flushPromises()
    expect(valorAvance(wrapper)).toBe('70')
    expect((selector(wrapper).element as HTMLSelectElement).value).toBe('4')
    expect(botonesGuardar(wrapper).every(b => b.attributes('disabled') === undefined)).toBe(true)
    expect(mocks.patch).toHaveBeenCalledTimes(1)
  })

  it.each([null, 0, 40])('usa el avance real cuando está disponible (%s)', async (avance) => {
    actual = { ...seguimiento(), avance_porcentaje: avance }
    const wrapper = await abrir()
    await abrirModalidad(wrapper)
    expect(wrapper.text()).toContain(avance === null ? 'Avance independiente de la modalidad' : `Avance de la modalidad: ${avance}%`)
    if (avance === null) expect(wrapper.text()).not.toContain('Avance de la modalidad: 0%')
  })

  it.each([1, 7, 8, 9])('representa un estatus fuera del stepper (%i) sin activar Por iniciar y conserva la navegación', async (estatusId) => {
    actual = seguimiento(estatusId)
    const wrapper = await abrir()
    await abrirModalidad(wrapper)

    expect(wrapper.text()).toContain(estatus(estatusId).nombre)
    expect(selector(wrapper).findAll('option').map(option => option.text())).not.toContain('No aplica')
    expect(pasos(wrapper)).toHaveLength(5)
    expect(pasos(wrapper).every(paso => paso.attributes('data-state') === 'inactive')).toBe(true)
    if (estatusId === 1) expect((selector(wrapper).element as HTMLSelectElement).value).toBe('')
    else expect((selector(wrapper).element as HTMLSelectElement).value).toBe(String(estatusId))

    await pasos(wrapper)[1]!.find('button').trigger('mousedown', { ctrlKey: false })
    expect(pasos(wrapper)[1]!.attributes('data-state')).toBe('active')
    expect((selector(wrapper).element as HTMLSelectElement).value).toBe('3')
    expect(mocks.patch).not.toHaveBeenCalled()
  })

  it('exige un motivo no vacío para guardar Bloqueado', async () => {
    actual = { ...seguimiento(8), avance_porcentaje: 40, motivo_cierre: 'Motivo anterior de cancelación' }
    const wrapper = await abrir()
    await abrirModalidad(wrapper)
    await selector(wrapper).setValue('7')
    const guardar = boton(wrapper, 'Guardar cambios')
    expect(guardar.attributes('disabled')).toBeDefined()
    expect(wrapper.text()).toContain('El motivo de bloqueo es obligatorio')
    await wrapper.find('textarea').setValue('   ')
    await guardar.trigger('click')
    expect(mocks.patch).not.toHaveBeenCalled()
    await wrapper.find('textarea').setValue(' Falta documento ')
    await guardar.trigger('click')
    await flushPromises()
    expect(mocks.patch).toHaveBeenCalledExactlyOnceWith(rutaModalidad, { estatus_id: 7, motivo_rechazo: 'Falta documento' })
  })

  it('conserva la respuesta del PATCH si la consulta del cliente falla y recupera el estado general solo con GET', async () => {
    const wrapper = await abrir()
    await abrirModalidad(wrapper)
    fallaCliente = true
    await selector(wrapper).setValue('6')
    await wrapper.find('input[type="date"]').setValue('2027-01-10')
    await boton(wrapper, 'Guardar cambios').trigger('click')
    await flushPromises()

    expect(mocks.patch).toHaveBeenCalledExactlyOnceWith(rutaModalidad, { estatus_id: 6, fecha_cita_imss: '2027-01-10' })
    expect(mocks.toast).toHaveBeenCalledWith(expect.objectContaining({ title: 'Cambios guardados' }))
    expect(mocks.toast).not.toHaveBeenCalledWith(expect.objectContaining({ title: 'No se guardaron los cambios' }))
    expect(wrapper.text()).toContain('Los cambios se guardaron correctamente. Falta actualizar el estado general.')
    await boton(wrapper, 'Resumen').trigger('click')
    expect(wrapper.text()).toContain('PENDIENTE')
    expect(wrapper.text()).toContain('último valor confirmado')
    expect(wrapper.text()).toContain('Finalizado')
    await abrirModalidad(wrapper)
    expect((selector(wrapper).element as HTMLSelectElement).value).toBe('6')
    expect((wrapper.find('input[type="date"]').element as HTMLInputElement).value).toBe('2027-01-10')

    fallaCliente = false
    await boton(wrapper, 'Reintentar sincronización').trigger('click')
    await flushPromises()
    await boton(wrapper, 'Resumen').trigger('click')
    expect(wrapper.text()).toContain('EN PROCESO')
    expect(wrapper.text()).not.toContain('Sincronización pendiente')
    expect(mocks.patch).toHaveBeenCalledTimes(1)
  })

  it('conserva el estado general recibido cuando solo falla la consulta individual', async () => {
    const wrapper = await abrir()
    await abrirModalidad(wrapper)
    fallaDetalle = true
    await selector(wrapper).setValue('6')
    await boton(wrapper, 'Guardar cambios').trigger('click')
    await flushPromises()
    await boton(wrapper, 'Resumen').trigger('click')
    expect(wrapper.text()).toContain('EN PROCESO')
    expect(wrapper.text()).toContain('Los cambios se guardaron correctamente. Falta actualizar el detalle de la modalidad.')
    expect(wrapper.text()).not.toContain('último valor confirmado')
    fallaDetalle = false
    await boton(wrapper, 'Reintentar sincronización').trigger('click')
    await flushPromises()
    expect(wrapper.text()).not.toContain('Sincronización pendiente')
    expect(mocks.patch).toHaveBeenCalledTimes(1)
  })

  it.each([400, 409])('informa el fallo real del PATCH (%i) sin modificar el seguimiento confirmado ni recuperar con GET', async (status) => {
    const wrapper = await abrir()
    await abrirModalidad(wrapper)
    const lecturas = mocks.get.mock.calls.length
    mocks.patch.mockRejectedValueOnce(new ApiError(status, 'Error de seguimiento'))
    await selector(wrapper).setValue('6')
    await boton(wrapper, 'Guardar cambios').trigger('click')
    await flushPromises()
    expect(mocks.toast).toHaveBeenCalledWith(expect.objectContaining({ title: 'No se guardaron los cambios', color: 'error', description: 'Error de seguimiento' }))
    expect(mocks.toast).not.toHaveBeenCalledWith(expect.objectContaining({ title: 'Cambios guardados' }))
    expect(mocks.get).toHaveBeenCalledTimes(lecturas)
    await boton(wrapper, 'Cancelar').trigger('click')
    expect((selector(wrapper).element as HTMLSelectElement).value).toBe('2')
    expect(wrapper.text()).not.toContain('Sincronización pendiente')
  })
})

describe('Mensajes de conflicto (409) al guardar', () => {
  async function guardarConConflicto(mensaje: string) {
    mocks.patch.mockRejectedValueOnce(new ApiError(409, mensaje))
    const wrapper = await abrir()
    await abrirModalidad(wrapper)
    await selector(wrapper).setValue('6')
    await boton(wrapper, 'Guardar cambios').trigger('click')
    await flushPromises()
    return mocks.toast.mock.calls.map(([datos]) => datos).find(datos => datos.title === 'No se guardaron los cambios')
  }
  it.each([
    'El cliente está pausado',
    'Retirar o sustituir modalidades requiere una política aprobada',
  ])('muestra el mensaje del backend: %s', async (mensaje) => {
    expect((await guardarConConflicto(mensaje))?.description).toBe(mensaje)
  })
  it('usa el texto genérico solo si el backend no manda mensaje', async () => {
    expect((await guardarConConflicto('Error 409'))?.description).toBe('El seguimiento cambió o contiene datos inconsistentes.')
  })
})
