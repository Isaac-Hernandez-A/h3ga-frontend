import { beforeEach, describe, expect, it, vi } from 'vitest'
import { reactive } from 'vue'
import { mockNuxtImport, mountSuspended } from '@nuxt/test-utils/runtime'
import Detalle from '~/pages/gestion-documental/[id].vue'
import { rutaGestionPermitida } from '~/utils/permisos-gestion'
import { ApiError } from '~/utils/api-error'

const id = '11111111-1111-4111-8111-111111111111'
const mocks = vi.hoisted(() => ({ get: vi.fn(), descargar: vi.fn(), obtenerArchivo: vi.fn(), sesion: {} as Record<string, unknown>, ruta: { params: { id: '11111111-1111-4111-8111-111111111111' } } }))
vi.mock('~/composables/useGestionApi', () => ({ useGestionApi: () => ({ get: mocks.get, descargar: mocks.descargar, obtenerArchivo: mocks.obtenerArchivo }) }))
vi.mock('~/stores/gestion-session', () => ({ useGestionSessionStore: () => mocks.sesion }))
mockNuxtImport('useRoute', () => () => mocks.ruta)
mockNuxtImport('useToast', () => () => ({ add: vi.fn() }))

const expediente = { id, nombre: 'Cliente', apellido_paterno: 'Ejemplo', apellido_materno: null, asesor_id: 'asesor' }
const documento = { id: 'doc-1', cliente_id: id, nombre_archivo_original: 'documento.pdf', mime_type: 'application/pdf', estatus: 'no', fecha_carga: '2026-11-26T12:00:00Z', observaciones: 'Falta firma', numero_referencia: 'ref-1', tipo_documento: { nombre: 'Identificación' }, etapa_tramite: null }
const envio = (envioId: string, nombre: string, estatus: string | null, extra: Record<string, unknown> = {}) => ({
  id: envioId, tarea_id: null, titulo: nombre, tipo_documento_id: 1, actualizado_en: '2026-11-26T12:00:00Z',
  tipo_documento: { id: 1, nombre: 'Identificación' },
  estatus_envio_documento: estatus ? { id: 1, nombre: estatus, orden: 1, es_final: false } : null,
  versiones_documento: [{ id: `version-${envioId}`, numero_version: 1, nombre_archivo_original: nombre, mime_type: 'application/pdf', fecha_carga: '2026-11-26T12:00:00Z', comentario: 'Falta firma' }],
  ...extra,
})
const estatusBase = [
  { id: 1, nombre: 'No aplica', categoria: 'no_aplica' },
  { id: 2, nombre: 'Por iniciar', categoria: 'pendiente' },
  { id: 4, nombre: 'En proceso cliente', categoria: 'en_proceso' },
  { id: 6, nombre: 'Finalizado', categoria: 'completado' },
  { id: 7, nombre: 'Bloqueado', categoria: 'excepcion' },
]
const etapa = (numeroPaso: number, nombre: string, estatusId: number) => ({
  id: `etapa-${numeroPaso}`, cliente_id: id, etapa_id: numeroPaso + 1, estatus_id: estatusId,
  avance_porcentaje: 10, accion_a_realizar: null, fecha_compromiso: null, fecha_completada: null,
  reactivado_en: null, creado_el: '2026-11-01T00:00:00Z', actualizado_el: '2026-11-01T00:00:00Z',
  motivo_rechazo: null, numero_paso: numeroPaso, nombre,
})
const etapasRespuesta = (etapas: ReturnType<typeof etapa>[], avance_global = 40) => ({ avance_global, etapas })
const institucionalBase = {
  cliente_id: id,
  regimen: null,
  primer_alta_imss: null,
  ultima_baja_laboral: { fecha: null, ultimo_patron: null },
  conservacion_derechos: { fecha_vencimiento: null, tiene_conservacion_derechos: null, dentro_de_conservacion: null },
  cita_imss: { subdelegacion: null, fecha: null },
  semanas: { a_recuperar: null, efectivas_pension: null, imss_reconocidas: null },
}

beforeEach(() => {
  sessionStorage.removeItem('h3ga.gestion.reintentar-despues')
  mocks.get.mockReset()
  mocks.descargar.mockReset()
  mocks.obtenerArchivo.mockReset()
  mocks.sesion = reactive({ token: 'token', rol: 'asesor', usuario: { id: 'asesor', nombre: 'Ana', apellido_paterno: 'Prueba', apellido_materno: null }, verificarVigencia: () => true })
  mocks.ruta.params.id = id
})

function configurar(opciones: {
  expediente?: unknown
  documentos?: unknown
  envios?: unknown
  detalle?: unknown
  etapas?: unknown
  estatus?: unknown
  afores?: unknown
  asignaciones?: unknown
  tareas?: unknown
  institucional?: unknown
  fallo?: unknown
} = {}) {
  mocks.get.mockImplementation((ruta: string) => {
    if (opciones.fallo) return Promise.reject(opciones.fallo)
    if (ruta.endsWith('/expediente')) return Promise.resolve(opciones.expediente ?? expediente)
    if (ruta.endsWith('/documentos')) return Promise.resolve(opciones.documentos ?? [])
    if (ruta.endsWith('/envios')) return Promise.resolve(opciones.envios ?? [])
    if (ruta.endsWith('/datos-institucionales')) return Promise.resolve(opciones.institucional ?? institucionalBase)
    if (ruta === `/ruta/clientes/${id}`) return Promise.resolve(opciones.detalle ?? { id })
    if (ruta === '/catalogos/afores') return Promise.resolve(opciones.afores ?? [])
    if (ruta === `/clientes/${id}/etapas`) return Promise.resolve(opciones.etapas ?? etapasRespuesta([]))
    if (ruta === '/catalogos/estatus') return Promise.resolve(opciones.estatus ?? estatusBase)
    if (ruta === '/gestion/auxiliares/asignaciones') return Promise.resolve(opciones.asignaciones ?? [])
    if (ruta === '/gestion/auxiliares/tareas') return Promise.resolve(opciones.tareas ?? [])
    return Promise.reject(new Error(`Ruta inesperada: ${ruta}`))
  })
}

const llamadas = (ruta: string) => mocks.get.mock.calls.filter(([r]) => r === ruta).length

describe('Detalle de Gestión Documental', () => {
  it('permite solo UUID y roles autorizados', () => {
    expect(rutaGestionPermitida('asesor', `/gestion-documental/${id}`)).toBe(false)
    expect(rutaGestionPermitida('auxiliar administrativo', `/gestion-documental/${id}`)).toBe(true)
    expect(rutaGestionPermitida('administrador', `/gestion-documental/${id}`)).toBe(false)
    expect(rutaGestionPermitida('asesor', '/gestion-documental/1')).toBe(false)
  })

  it('recupera expediente, documentos, F0, AFORE y etapas activas del asesor', async () => {
    const etapas = etapasRespuesta([
      etapa(0, 'Diagnóstico inicial', 2),
      etapa(5, 'Estrategia Modalidad 10', 4),
      etapa(8, 'IMSS-ISSSTE/doble pensión', 6),
      etapa(9, 'Unificación AFORE/cuentas', 7),
    ])
    configurar({
      documentos: [documento],
      envios: [envio('envio-1', 'documento.pdf', 'Cancelado')],
      detalle: { id, telefono: '555', correo_electronico: null, fecha_ingreso: '2026-11-26', afore_id: 1 },
      afores: [{ id: 1, nombre: 'AFORE Uno' }],
      etapas,
    })
    const w = await mountSuspended(Detalle)
    await vi.waitFor(() => expect(w.text()).toContain('documento.pdf'))
    expect(w.text()).toContain('Cliente Ejemplo')
    expect(w.text()).toContain('Identificación')
    expect(w.text()).not.toContain('Falta firma')
    expect(w.text()).toContain('Cancelado')
    expect(w.findAll('tbody tr')).toHaveLength(1)
    expect(w.get('[data-ver-archivos]').text()).toContain('Ver archivos')
    expect(w.get('[data-ver-archivos]').attributes('href')).toBe(`/clientes/${id}/archivos`)
    expect(w.get('[data-aclaracion-documentos]').text()).toContain('envíos de documentos por tarea del asesor')
    expect(w.get('[data-aclaracion-documentos]').text()).toContain('folio y estatus')
    await vi.waitFor(() => expect(w.text()).toContain('AFORE Uno'))
    expect(w.text()).toContain('Teléfono: 555')
    expect(w.text()).toContain('Asesor(a): Ana Prueba')
    await w.findAll('button').find(b => b.text().includes('Fechas institucionales'))!.trigger('click')
    expect(w.get('[data-institucional]').text()).toContain('Sin información institucional.')
    expect(llamadas(`/gestion/documental/clientes/${id}/expediente`)).toBe(1)
    expect(llamadas(`/gestion/documental/clientes/${id}/documentos`)).toBe(1)
    expect(llamadas(`/gestion/documental/clientes/${id}/envios`)).toBe(1)
    expect(llamadas(`/gestion/documental/clientes/${id}/datos-institucionales`)).toBe(1)
    expect(llamadas(`/ruta/clientes/${id}`)).toBe(1)
    expect(llamadas('/catalogos/afores')).toBe(1)
    expect(llamadas(`/clientes/${id}/etapas`)).toBe(1)
    expect(llamadas('/catalogos/estatus')).toBe(1)
    expect(mocks.get).toHaveBeenCalledWith('/gestion/auxiliares/tareas', { query: { cliente_id: id } })
    expect(w.text()).toContain('Documentos Pendientes por Recabar')
    expect(w.text()).toContain('No hay documentos pendientes por recabar')
    w.unmount()
  })

  it('lista documentos pendientes por recabar con su fase y excluye tareas concluidas', async () => {
    configurar({
      etapas: etapasRespuesta([etapa(5, 'Estrategia Modalidad 10', 4)]),
      tareas: [
        { id: 't1', cliente_id: id, auxiliar_id: 'asesor', etapa_tramite_id: 'etapa-5', titulo: 'Recabar constancia', instrucciones: 'Solicitar al cliente', estatus: 'en_proceso', creado_en: '2026-11-26T12:00:00Z' },
        { id: 't2', cliente_id: id, auxiliar_id: 'asesor', titulo: 'Tarea ya validada', instrucciones: '', estatus: 'validada', creado_en: '2026-11-26T12:00:00Z' },
      ],
    })
    const w = await mountSuspended(Detalle)
    await vi.waitFor(() => expect(w.text()).toContain('Recabar constancia'))
    expect(w.text()).toContain('Fase: Estrategia Modalidad 10')
    expect(w.text()).toContain('Solicitar al cliente')
    expect(w.text()).not.toContain('Tarea ya validada')
    w.unmount()
  })

  it('mantiene el perfil cuando las etapas del cliente no son visibles', async () => {
    configurar({
      etapas: etapasRespuesta([etapa(0, 'Diagnóstico inicial', 1), etapa(5, 'Estrategia Modalidad 10', 7)], 100),
    })
    const w = await mountSuspended(Detalle)
    await vi.waitFor(() => expect(w.text()).toContain('Cliente Ejemplo'))
    expect(llamadas(`/clientes/${id}/etapas`)).toBe(1)
    expect(w.text()).toContain('Documentos Pendientes por Recabar')
    w.unmount()
  })

  it('muestra y filtra los estados de los envíos sin observaciones en la tabla', async () => {
    const envios = [
      envio('a', 'aceptado.pdf', 'Validado'),
      envio('b', 'pendiente.pdf', 'Pendiente'),
      envio('c', 'rechazado.pdf', 'Cancelado'),
      envio('d', 'no-validado.pdf', 'No validado'),
      envio('e', 'sin-estado.pdf', null),
    ]
    configurar({ envios })
    const w = await mountSuspended(Detalle)
    await vi.waitFor(() => expect(w.text()).toContain('aceptado.pdf'))
    // Máximo 3 filas por página con la tabla de Nuxt UI.
    let filas = w.findAll('tbody tr')
    expect(filas).toHaveLength(3)
    expect(filas.map(fila => fila.findAll('td')[3]?.text())).toEqual(['Validado', 'Pendiente', 'Cancelado'])
    expect(filas[0]!.findAll('td')[3]!.html()).toContain('text-success')
    expect(filas[1]!.findAll('td')[3]!.html()).toContain('text-warning')
    expect(filas[2]!.findAll('td')[3]!.html()).toContain('text-error')
    expect(filas.every(fila => !fila.text().includes('Falta firma'))).toBe(true)
    expect(w.text()).toContain('Página 1 de 2')
    await w.findAll('button').find(b => b.text() === 'Siguiente')!.trigger('click')
    filas = w.findAll('tbody tr')
    expect(filas).toHaveLength(2)
    expect(filas[0]!.findAll('td')[3]?.text()).toBe('No validado')
    expect(filas[0]!.findAll('td')[3]!.html()).toContain('text-info')
    // Un envío sin estatus se trata como pendiente.
    expect(filas[1]!.findAll('td')[3]?.text()).toBe('Pendiente')
    const filtro = w.get('select')
    for (const [valor, nombres] of [['Validado', ['aceptado.pdf']], ['Pendiente', ['pendiente.pdf', 'sin-estado.pdf']], ['Cancelado', ['rechazado.pdf']], ['No validado', ['no-validado.pdf']]] as const) {
      await filtro.setValue(valor)
      expect(w.findAll('tbody tr')).toHaveLength(nombres.length)
      for (const nombre of nombres) expect(w.find('tbody').text()).toContain(nombre)
    }
    w.unmount()
  })

  it('muestra las fechas institucionales sin cambiar de día', async () => {
    configurar({
      institucional: { ...institucionalBase, primer_alta_imss: '2026-01-02T00:00:00.000Z' },
    })
    const w = await mountSuspended(Detalle)
    await vi.waitFor(() => expect(w.text()).toContain('Cliente Ejemplo'))
    await w.findAll('button').find(b => b.text().includes('Fechas institucionales'))!.trigger('click')
    await vi.waitFor(() => expect(w.get('[data-institucional-campo="primer-alta"]').text()).toContain('02/01/2026'))
    expect(w.get('[data-institucional-campo="primer-alta"]').text()).not.toContain('01/01/2026')
    w.unmount()
  })

  it('auxiliar recibe tareas propias, F0 autorizado y el asesor de la asignación', async () => {
    mocks.sesion.rol = 'auxiliar administrativo'
    mocks.sesion.usuario = { id: 'aux', nombre: 'Auxiliar' }
    configurar({
      detalle: { id, telefono: '555', nss: '12345678901', objetivo_cliente: 'mejorar_monto_pension', afore_id: 1 },
      afores: [{ id: 1, nombre: 'AFORE Uno' }],
      asignaciones: [{ clientes: { id, asesor_id: 'asesor', asesor: { id: 'asesor', nombre: 'Ana', apellido_paterno: 'López', apellido_materno: null } } }],
      tareas: [
        { id: 't1', cliente_id: id, auxiliar_id: 'aux', titulo: 'Revisar', instrucciones: 'Reunir documentos', estatus: 'pendiente', creado_en: '2026-11-26T12:00:00Z' },
        { id: 't2', cliente_id: id, auxiliar_id: 'otro', titulo: 'Tarea ajena' },
      ],
    })
    const w = await mountSuspended(Detalle)
    await vi.waitFor(() => expect(w.text()).toContain('Revisar'))
    expect(w.text()).not.toContain('Tarea ajena')
    expect(w.text()).toContain('No hay archivos enviados para revisión.')
    expect(mocks.get).toHaveBeenCalledWith('/gestion/auxiliares/tareas', { query: { cliente_id: id, auxiliar_id: 'aux' } })
    expect(mocks.get).toHaveBeenCalledWith(`/ruta/clientes/${id}`)
    expect(w.text()).toContain('12345678901')
    expect(w.text()).toContain('Mejorar el monto de pensión')
    await vi.waitFor(() => expect(w.text()).toContain('Asesor(a): Ana López'))
    await vi.waitFor(() => expect(w.text()).toContain('AFORE Uno'))
    await w.findAll('button').find(b => b.text().includes('Fechas institucionales'))!.trigger('click')
    expect(w.get('[data-institucional]').text()).toContain('Sin información institucional.')
    w.unmount()
  })

  it('mantiene el perfil cuando falla la consulta secundaria y distingue el expediente inexistente', async () => {
    configurar({ fallo: new ApiError(403, 'Denegado') })
    mocks.get.mockImplementation((ruta: string) => ruta.endsWith('/expediente') ? Promise.resolve(expediente) : Promise.reject(new ApiError(403, 'Denegado')))
    const w = await mountSuspended(Detalle)
    await vi.waitFor(() => expect(w.text()).toContain('No tienes permiso para consultar los documentos'))
    expect(w.text()).toContain('Cliente Ejemplo')
    // El perfil ya no muestra las etapas; el fallo de esa consulta no debe afectar al resto de la página.
    expect(mocks.get).toHaveBeenCalledWith(`/clientes/${id}/etapas`)
    expect(w.text()).toContain('No tienes permiso para consultar los envíos')
    expect(w.text()).toContain('Algunos datos del cliente no están disponibles.')
    w.unmount()
    mocks.get.mockRejectedValue(new ApiError(404, 'No encontrado'))
    const w2 = await mountSuspended(Detalle)
    await vi.waitFor(() => expect(w2.text()).toContain('Cliente no encontrado'))
    w2.unmount()
  })
})
