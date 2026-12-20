import { beforeEach, describe, expect, it, vi } from 'vitest'
import { setActivePinia, type Pinia } from 'pinia'
import { flushPromises } from '@vue/test-utils'
import { mockNuxtImport, mountSuspended } from '@nuxt/test-utils/runtime'
import ReportesPage from '~/pages/reportes/index.vue'
import { hoyISO } from '~/utils/fechas'
import type { Rol } from '~/types/sesion'
import { SESION_API, errorHttp, stubFetch } from './ayudas'

// $fetch es un auto-import de Nuxt: se redirige al stub global que instala stubFetch() (también su variante .raw).
mockNuxtImport('$fetch', () => {
  const g = globalThis as unknown as { $fetch: ((...a: unknown[]) => unknown) & { raw: (...a: unknown[]) => unknown } }
  return Object.assign((...args: unknown[]) => g.$fetch(...args), { raw: (...args: unknown[]) => g.$fetch.raw(...args) })
})
mockNuxtImport('useToast', () => () => ({ add: vi.fn() }))

type Llamada = [string, { method: string, query?: Record<string, unknown>, headers?: Record<string, string> }]

const ESTATUS = ['No aplica', 'Por iniciar', 'En proceso cliente', 'En proceso asesor', 'En proceso Instituto', 'Finalizado', 'Bloqueado', 'Cancelado', 'Detenido']
const NOMBRES = ['Diagnóstico inicial', 'Diagnóstico especializado', 'Corrección de datos personales', 'Unificación de NSS', 'Aclaración/recuperación de semanas']
const fila = (paso: number, cuenta: Record<string, number>) => ({
  numero_paso: paso, nombre: NOMBRES[paso]!, total: Object.values(cuenta).reduce((a, b) => a + b, 0),
  por_estatus: Object.fromEntries(ESTATUS.map(e => [e, cuenta[e] ?? 0])),
})

const REPORTE = {
  periodo: 'semanal', desde: '2026-11-09', hasta: '2026-11-15', hoy: '2026-11-12', alcance: 'asesor',
  cartera: {
    estatus: ESTATUS,
    etapas: [
      fila(0, { 'Por iniciar': 1, Finalizado: 1 }),
      fila(1, { 'Por iniciar': 1, Finalizado: 1 }),
      fila(2, { 'Por iniciar': 1, 'En proceso cliente': 1 }),
      fila(3, { 'Por iniciar': 1, Finalizado: 1, Bloqueado: 1 }),
      fila(4, { 'Por iniciar': 2 }),
    ],
  },
  finalizados: {
    total: 3,
    lista: [
      { numero_paso: 3, etapa: 'Unificación de NSS', cliente: 'María Elena Rodríguez Salas', fecha_completada: '2026-11-12' },
      { numero_paso: 0, etapa: 'Diagnóstico inicial', cliente: 'María Elena Rodríguez Salas', fecha_completada: '2026-11-11' },
      { numero_paso: 1, etapa: 'Diagnóstico especializado', cliente: 'José Ángel Núñez', fecha_completada: '2026-11-11' },
    ],
  },
  vencimientos: {
    vencidos: 1, por_vencer: 2,
    lista: [
      { numero_paso: 2, etapa: 'Corrección de datos personales', cliente: 'José Ángel Núñez', fecha_compromiso: '2026-11-10', situacion: 'vencido' },
      { numero_paso: 4, etapa: 'Aclaración/recuperación de semanas', cliente: 'María Elena Rodríguez Salas', fecha_compromiso: '2026-11-14', situacion: 'por_vencer' },
    ],
  },
  rechazo: { tasa: 0.25, bloqueos: 1, etapas_con_cambios: 4, motivos: [{ motivo: 'Falta el acta de nacimiento', total: 1 }] },
  clientes_nuevos: { total: 3, por_regimen: [{ regimen: 'IMSS', total: 2 }, { regimen: 'ISSSTE', total: 1 }] },
  trazabilidad: {
    total: 14,
    lista: [
      { cliente: 'María Elena Rodríguez Salas', numero_paso: 3, etapa: 'Unificación de NSS', estatus_anterior: 'En proceso asesor', estatus_nuevo: 'Finalizado', fecha: '2026-11-12', asesor: 'Ana Pérez' },
      { cliente: 'José Ángel Núñez', numero_paso: 0, etapa: 'Diagnóstico inicial', estatus_anterior: null, estatus_nuevo: 'Por iniciar', fecha: '2026-11-10', asesor: 'Carlos Montes' },
    ],
  },
}
// Bloque «Modalidades y finalización» (etapas 5 a 15), datos ficticios con el contrato del backend.
const PASOS_MF = [
  [5, 'Estrategia Modalidad 10'], [6, 'Estrategia Modalidad 40'], [7, 'Modalidad 40 retroactiva'], [8, 'IMSS-ISSSTE/doble pensión'],
  [9, 'Unificación AFORE/cuentas'], [10, 'SAR 92'], [11, 'Solicitud de pensión'], [12, 'Negativa de pensión/recuperación de recursos'],
  [13, 'Juicio/Jurisdicción'], [14, 'Cobranza Final'], [15, 'Finalización'],
] as const
const filaMf = (paso: number, nombre: string, cuenta: Record<string, number>) => ({
  numero_paso: paso, nombre, total: Object.values(cuenta).reduce((a, b) => a + b, 0),
  por_estatus: Object.fromEntries(ESTATUS.map(e => [e, cuenta[e] ?? 0])),
})
const CUENTAS_MF: Record<number, Record<string, number>> = {
  5: { 'Por iniciar': 1, 'En proceso asesor': 1 }, 6: {}, 7: { 'Por iniciar': 1 }, 11: { 'En proceso Instituto': 2 }, 15: { Finalizado: 2, 'Por iniciar': 1 },
}
const MODALIDADES_FINALIZACION = {
  matriz: { estatus: ESTATUS, etapas: PASOS_MF.map(([paso, nombre]) => filaMf(paso, nombre, CUENTAS_MF[paso] ?? {})) },
  finalizados: { total: 2, lista: [
    { numero_paso: 15, etapa: 'Finalización', cliente: 'María Elena Rodríguez Salas', fecha_completada: '2026-11-12' },
    { numero_paso: 5, etapa: 'Estrategia Modalidad 10', cliente: 'José Ángel Núñez', fecha_completada: '2026-11-10' },
  ] },
  vencimientos: { vencidos: 1, por_vencer: 1, lista: [
    { numero_paso: 11, etapa: 'Solicitud de pensión', cliente: 'José Ángel Núñez', fecha_compromiso: '2026-11-09', situacion: 'vencido' },
    { numero_paso: 7, etapa: 'Modalidad 40 retroactiva', cliente: 'María Elena Rodríguez Salas', fecha_compromiso: '2026-11-13', situacion: 'por_vencer' },
  ] },
  clientes_finalizados: { total: 4, en_periodo: 2 },
}
const MODALIDADES_VACIAS = {
  matriz: { estatus: ESTATUS, etapas: PASOS_MF.map(([paso, nombre]) => filaMf(paso, nombre, {})) },
  finalizados: { total: 0, lista: [] },
  vencimientos: { vencidos: 0, por_vencer: 0, lista: [] },
  clientes_finalizados: { total: 0, en_periodo: 0 },
}
const POR_ASESOR = [
  { asesor_id: 'a1', asesor: 'Ana Pérez', clientes: 2, avance_promedio: 44.5 },
  { asesor_id: 'a2', asesor: 'Carlos Montes', clientes: 1, avance_promedio: 20 },
]

function api(rol: Rol, reporte: unknown = REPORTE, falla: boolean | number = false, sinNombre = false) {
  const mock = stubFetch((ruta, o) => {
    const r = ruta as string
    const { query } = (o ?? {}) as Llamada[1]
    if (r === '/ruta/auth/login') return Promise.resolve({ ...SESION_API, usuario: { ...SESION_API.usuario, rol } })
    if (r === '/ruta/reportes') {
      if (falla) return Promise.reject(errorHttp(falla === true ? 500 : falla, { message: 'Error' }))
      const copia = JSON.parse(JSON.stringify(reporte)) as Record<string, unknown>
      return Promise.resolve({ ...copia, periodo: query?.periodo })
    }
    if (r === '/avisos') return Promise.resolve([])
    return Promise.reject(errorHttp(404, { message: `sin simular: ${r}` }))
  })
  ;(mock as unknown as { raw: unknown }).raw = vi.fn(() =>
    Promise.resolve({ headers: new Headers(sinNombre ? {} : { 'content-disposition': 'attachment; filename="Reporte-operativo-mensual-2026-10-01.pdf"' }), _data: new Blob(['%PDF-1.4']) }),
  )
  return mock as typeof mock & { raw: ReturnType<typeof vi.fn> }
}

async function abrir(rol: Rol = 'asesor', reporte: unknown = REPORTE, falla: boolean | number = false, sinNombre = false) {
  setActivePinia(useNuxtApp().$pinia as Pinia)
  const fetchMock = api(rol, reporte, falla, sinNombre)
  await useSessionStore().iniciarSesion('ana@ejemplo.com', 'secreta123')
  const wrapper = await mountSuspended(ReportesPage)
  await vi.waitFor(() => expect(wrapper.text()).not.toMatch(/cargando el reporte/i), { timeout: 4000 })
  return { wrapper, fetchMock }
}
type Pagina = Awaited<ReturnType<typeof abrir>>['wrapper']
const pedidos = (m: ReturnType<typeof api>) => (m.mock.calls as Llamada[]).filter(([r]) => r === '/ruta/reportes').map(([, o]) => o.query)
const valor = (w: Pagina, k: string) => w.find(`[data-tarjeta="${k}"] [data-valor]`).text()
const filas = (w: Pagina, seccion: string, fila: string) => w.findAll(`[data-seccion="${seccion}"] [${fila}]`)

describe('Reportes', () => {
  beforeEach(() => sessionStorage.clear())

  describe('consulta', () => {
    it('al abrir pide el reporte semanal de hoy', async () => {
      const { fetchMock } = await abrir()
      expect(pedidos(fetchMock)).toEqual([{ periodo: 'semanal', fecha: hoyISO() }])
    })

    it('el selector arma la consulta con periodo y fecha (cada cambio vuelve a pedir el reporte)', async () => {
      const { wrapper, fetchMock } = await abrir()
      await wrapper.find('select[name="periodo"]').setValue('mensual')
      await vi.waitFor(() => expect(pedidos(fetchMock)).toHaveLength(2))
      await wrapper.find('input[name="fecha"]').setValue('2026-10-05')
      await vi.waitFor(() => expect(pedidos(fetchMock)).toHaveLength(3))
      expect(pedidos(fetchMock)).toEqual([
        { periodo: 'semanal', fecha: hoyISO() },
        { periodo: 'mensual', fecha: hoyISO() },
        { periodo: 'mensual', fecha: '2026-10-05' },
      ])
    })

    it('si se borra la fecha no pide nada hasta que haya una válida', async () => {
      const { wrapper, fetchMock } = await abrir()
      await wrapper.find('input[name="fecha"]').setValue('')
      await flushPromises()
      expect(pedidos(fetchMock)).toHaveLength(1)
    })

    it('el selector "Periodo de reporte" ofrece semanal, mensual y trimestral', async () => {
      const { wrapper } = await abrir()
      const selector = wrapper.find('select[aria-label="Periodo de reporte"]')
      expect(selector.findAll('option').map(o => o.attributes('value'))).toEqual(['semanal', 'mensual', 'trimestral'])
      expect(selector.findAll('option').map(o => o.text())).toEqual(['Semanal', 'Mensual', 'Trimestral'])
    })

    it('al elegir trimestral pide el reporte trimestral y el PDF usa el mismo periodo', async () => {
      const { wrapper, fetchMock } = await abrir()
      URL.createObjectURL = vi.fn(() => 'blob:reporte')
      URL.revokeObjectURL = vi.fn()
      const clicEnlace = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => undefined)
      await wrapper.find('select[name="periodo"]').setValue('trimestral')
      await vi.waitFor(() => expect(pedidos(fetchMock)).toHaveLength(2))
      expect(pedidos(fetchMock)[1]).toEqual({ periodo: 'trimestral', fecha: hoyISO() })

      await wrapper.find('button[data-accion="exportar-pdf"]').trigger('click')
      await vi.waitFor(() => expect(fetchMock.raw).toHaveBeenCalled())
      expect((fetchMock.raw.mock.calls[0] as [string])[0]).toBe(`/ruta/reportes/pdf?periodo=trimestral&fecha=${hoyISO()}`)
      clicEnlace.mockRestore()
    })

    it('muestra el rango que cubre el reporte', async () => {
      const { wrapper } = await abrir()
      expect(wrapper.find('[data-rango]').text()).toContain('09/11/2026')
      expect(wrapper.find('[data-rango]').text()).toContain('15/11/2026')
    })
  })

  describe('secciones', () => {
    it('tarjetas: etapas finalizadas, vencidas, por vencer y clientes nuevos', async () => {
      const { wrapper } = await abrir()
      expect(valor(wrapper, 'finalizadas')).toBe('3')
      expect(valor(wrapper, 'vencidas')).toBe('1')
      expect(valor(wrapper, 'por-vencer')).toBe('2')
      expect(valor(wrapper, 'nuevos')).toBe('3')
    })

    it('cartera: una fila por etapa (0 a 4) con su total y un tramo por cada estatus con clientes', async () => {
      const { wrapper } = await abrir()
      const f = filas(wrapper, 'cartera', 'data-etapa-fila')
      expect(f).toHaveLength(5)
      expect(f[0]!.text()).toContain('Diagnóstico inicial')
      expect(f[3]!.findAll('[data-segmento]').map(s => s.attributes('title'))).toEqual(['Por iniciar: 1', 'Finalizado: 1', 'Bloqueado: 1'])
      expect(f[4]!.findAll('[data-segmento]')).toHaveLength(1)
    })

    it('avance por etapa: título, explicación, sin dona y barras accesibles con texto además del color', async () => {
      const { wrapper } = await abrir()
      const sec = wrapper.find('[data-seccion="cartera"]')
      expect(sec.find('h3').text()).toBe('Avance por etapa')
      expect(sec.find('[data-explicacion-etapas]').text()).toBe('Cada cliente pasa por 5 etapas iniciales. Aquí ves cuántos clientes están en cada estatus por etapa.')
      expect(wrapper.find('[data-dona]').exists()).toBe(false)
      expect(wrapper.text()).not.toContain('Estatus de las etapas')
      const f = filas(wrapper, 'cartera', 'data-etapa-fila')
      expect(f[3]!.find('[role="img"]').attributes('aria-label')).toBe('Etapa 3, Unificación de NSS: 1 Por iniciar, 1 Finalizado, 1 Bloqueado')
      expect(f[3]!.findAll('[data-segmento]').map(s => s.text())).toEqual(['1', '1', '1'])
      expect(f[4]!.text()).toContain('2 clientes')
    })

    it('avance por etapa: la leyenda suma cada estatus de las 5 etapas y omite los que valen cero', async () => {
      const { wrapper } = await abrir()
      const leyenda = wrapper.findAll('[data-seccion="cartera"] [data-leyenda]').map(l => l.text())
      expect(leyenda).toHaveLength(4) // Por iniciar, En proceso cliente, Finalizado, Bloqueado
      expect(leyenda[0]).toBe('Por iniciar: 6')
      expect(leyenda[2]).toBe('Finalizado: 3')
    })

    it('avance por etapa: una etapa sin clientes lo dice en texto', async () => {
      const vacia = { ...REPORTE, cartera: { ...REPORTE.cartera, etapas: REPORTE.cartera.etapas.map((e, i) => (i === 2 ? fila(2, {}) : e)) } }
      const { wrapper } = await abrir('asesor', vacia)
      const f = filas(wrapper, 'cartera', 'data-etapa-fila')
      expect(f[2]!.find('[data-sin-clientes]').text()).toBe('Sin clientes')
      expect(f[2]!.find('[data-segmento]').exists()).toBe(false)
    })

    it('finalizadas: cliente, etapa y fecha de cada una', async () => {
      const { wrapper } = await abrir()
      const f = filas(wrapper, 'finalizados', 'data-finalizado-fila')
      expect(f).toHaveLength(3)
      expect(f[0]!.text()).toContain('María Elena Rodríguez Salas')
      expect(f[0]!.text()).toContain('Unificación de NSS')
      expect(f[0]!.text()).toContain('12/11/2026')
    })

    it('vencidos y por vencer: cada compromiso con su situación', async () => {
      const { wrapper } = await abrir()
      const f = filas(wrapper, 'vencimientos', 'data-vencimiento-fila')
      expect(f.map(x => x.find('[data-situacion]').text())).toEqual(['Vencido', 'Por vencer'])
      expect(f[0]!.text()).toContain('José Ángel Núñez')
      expect(f[0]!.text()).toContain('10/11/2026')
    })

    it('rechazo: la tasa en porcentaje, los bloqueos sobre las etapas con cambios y los motivos', async () => {
      const { wrapper } = await abrir()
      const s = wrapper.find('[data-seccion="rechazo"]')
      expect(s.find('[data-tasa]').text()).toBe('25%')
      expect(s.text()).toMatch(/1 bloqueo.*4 etapas/)
      expect(filas(wrapper, 'rechazo', 'data-motivo-fila').map(x => x.text())).toEqual([expect.stringContaining('Falta el acta de nacimiento')])
    })

    it('rechazo: una tasa mayor que 1 (1.3333) se muestra como 133.3% sin recortarla a 100', async () => {
      const { wrapper } = await abrir('asesor', { ...REPORTE, rechazo: { ...REPORTE.rechazo, tasa: 1.3333, bloqueos: 4, etapas_con_cambios: 3 } })
      expect(wrapper.find('[data-seccion="rechazo"] [data-tasa]').text()).toBe('133.3%')
    })

    it('clientes nuevos por régimen', async () => {
      const { wrapper } = await abrir()
      const barras = filas(wrapper, 'nuevos', 'data-barra')
      expect(barras.map(b => b.text())).toEqual([expect.stringContaining('IMSS'), expect.stringContaining('ISSSTE')])
      expect(barras[0]!.find('[data-valor-barra]').text()).toBe('2')
    })

    it('trazabilidad de etapas: etapa y cliente, cambio de estatus, fecha y asesor (sin columna de respuesta)', async () => {
      const { wrapper } = await abrir()
      const s = wrapper.find('[data-seccion="trazabilidad"]')
      expect(s.findAll('th').map(th => th.text())).toEqual(['Etapa', 'Cambio de estatus', 'Fecha', 'Asesor'])
      expect(s.text()).not.toMatch(/respuesta/i)
      const f = filas(wrapper, 'trazabilidad', 'data-cambio-fila')
      expect(f).toHaveLength(2)
      expect(f[0]!.text()).toContain('Unificación de NSS')
      expect(f[0]!.text()).toContain('María Elena Rodríguez Salas')
      expect(f[0]!.find('[data-estatus-anterior]').text()).toBe('En proceso asesor')
      expect(f[0]!.find('[data-estatus-nuevo]').text()).toBe('Finalizado')
      expect(f[0]!.text()).toContain('12/11/2026')
      expect(f[0]!.text()).toContain('Ana Pérez')
    })

    it('trazabilidad: sin estatus anterior (primer registro) muestra solo el nuevo, y avisa cuántos cambios hubo en total', async () => {
      const { wrapper } = await abrir()
      const f = filas(wrapper, 'trazabilidad', 'data-cambio-fila')
      expect(f[1]!.find('[data-estatus-anterior]').exists()).toBe(false)
      expect(f[1]!.find('[data-estatus-nuevo]').text()).toBe('Por iniciar')
      expect(wrapper.find('[data-seccion="trazabilidad"]').text()).toMatch(/2 de 14 cambios/)
    })

    it('las listas vacías dicen que no hay nada en el periodo en vez de mostrar tablas vacías', async () => {
      const vacio = {
        ...REPORTE,
        finalizados: { total: 0, lista: [] },
        vencimientos: { vencidos: 0, por_vencer: 0, lista: [] },
        rechazo: { tasa: 0, bloqueos: 0, etapas_con_cambios: 0, motivos: [] },
        clientes_nuevos: { total: 0, por_regimen: [] },
        trazabilidad: { total: 0, lista: [] },
      }
      const { wrapper } = await abrir('asesor', vacio)
      for (const s of ['finalizados', 'vencimientos', 'rechazo', 'nuevos', 'trazabilidad']) {
        expect(wrapper.find(`[data-seccion="${s}"] table`).exists(), s).toBe(false)
        expect(wrapper.find(`[data-seccion="${s}"]`).text(), s).toMatch(/sin |no hubo|no hay|ning/i)
      }
    })
  })

  describe('desglose por asesor', () => {
    it('no aparece si la respuesta no trae por_asesor (Asesor)', async () => {
      const { wrapper } = await abrir('asesor')
      expect(wrapper.find('[data-seccion="por-asesor"]').exists()).toBe(false)
    })

    it('aparece si la respuesta lo trae (Supervisor): asesor, clientes y avance promedio', async () => {
      const { wrapper } = await abrir('supervisor', { ...REPORTE, alcance: 'supervisor', por_asesor: POR_ASESOR })
      const f = filas(wrapper, 'por-asesor', 'data-asesor-fila')
      expect(f.map(x => x.findAll('td').map(td => td.text()))).toEqual([['Ana Pérez', '2', '44.5%'], ['Carlos Montes', '1', '20%']])
    })
  })

  describe('desglose por asesor: fila "Sin asesor"', () => {
    it('la fila con asesor_id null se muestra sin romper la tabla y queda al final', async () => {
      const porAsesor = [...POR_ASESOR, { asesor_id: null, asesor: 'Sin asesor', clientes: 3, avance_promedio: 0 }]
      const { wrapper } = await abrir('supervisor', { ...REPORTE, alcance: 'supervisor', por_asesor: porAsesor })
      const f = filas(wrapper, 'por-asesor', 'data-asesor-fila')
      expect(f).toHaveLength(3)
      expect(f[2]!.findAll('td').map(td => td.text())).toEqual(['Sin asesor', '3', '0%'])
    })
  })

  describe('PDF', () => {
    it('la descarga del PDF usa el mismo periodo y fecha que la vista', async () => {
      const { wrapper, fetchMock } = await abrir()
      const guardados: string[] = []
      URL.createObjectURL = vi.fn(() => 'blob:reporte')
      URL.revokeObjectURL = vi.fn()
      const clicEnlace = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) { guardados.push(this.download) })
      await wrapper.find('select[name="periodo"]').setValue('mensual')
      await wrapper.find('input[name="fecha"]').setValue('2026-10-05')
      await flushPromises()

      await wrapper.find('button[data-accion="exportar-pdf"]').trigger('click')
      await vi.waitFor(() => expect(fetchMock.raw).toHaveBeenCalled())

      const [ruta, opciones] = fetchMock.raw.mock.calls[0] as [string, Llamada[1]]
      expect(ruta).toBe('/ruta/reportes/pdf?periodo=mensual&fecha=2026-10-05')
      expect(opciones.headers!.Authorization).toBe(`Bearer ${useSessionStore().token}`)
      await vi.waitFor(() => expect(guardados).toEqual(['Reporte-operativo-mensual-2026-10-01.pdf']))
      clicEnlace.mockRestore()
    })

    it('si el navegador no recibe Content-Disposition, el archivo se llama Reporte-operativo-{periodo}-{desde}.pdf', async () => {
      const { wrapper, fetchMock } = await abrir('asesor', REPORTE, false, true)
      const guardados: string[] = []
      URL.createObjectURL = vi.fn(() => 'blob:reporte')
      URL.revokeObjectURL = vi.fn()
      const clicEnlace = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (this: HTMLAnchorElement) { guardados.push(this.download) })
      await wrapper.find('button[data-accion="exportar-pdf"]').trigger('click')
      await vi.waitFor(() => expect(fetchMock.raw).toHaveBeenCalled())
      // La fecha del reporte es REPORTE.desde (inicio del periodo), no el día elegido.
      await vi.waitFor(() => expect(guardados).toEqual(['Reporte-operativo-semanal-2026-11-09.pdf']))
      clicEnlace.mockRestore()
    })

    it('si el PDF falla avisa en español según el error', async () => {
      const { wrapper, fetchMock } = await abrir('asesor')
      fetchMock.raw.mockRejectedValueOnce(errorHttp(403, { message: 'Forbidden' }))
      await wrapper.find('button[data-accion="exportar-pdf"]').trigger('click')
      await vi.waitFor(() => expect(wrapper.find('[data-error-pdf]').text()).toMatch(/no tienes permiso|asesores y supervisores/i))
    })

    it('no ofrece el PDF mientras no haya una fecha válida', async () => {
      const { wrapper } = await abrir()
      await wrapper.find('input[name="fecha"]').setValue('')
      expect(wrapper.find('button[data-accion="exportar-pdf"]').attributes('disabled')).toBeDefined()
    })
  })

  describe('errores de la consulta, en español', () => {
    it.each([
      [400, /periodo o la fecha no son válidos/i],
      [401, /sesión .*(venció|no es válida|expir)/i],
      [403, /solo los asesores y supervisores/i],
    ])('un %i dice qué pasó', async (estado, texto) => {
      const { wrapper } = await abrir('asesor', REPORTE, estado)
      expect(wrapper.find('[data-error-reporte]').text()).toMatch(texto)
    })

    it('un 403 no ofrece reintentar (no va a cambiar)', async () => {
      const { wrapper } = await abrir('asesor', REPORTE, 403)
      expect(wrapper.find('button[data-accion="reintentar"]').exists()).toBe(false)
    })
  })

  it('si no se puede cargar el reporte muestra un error con reintentar', async () => {
    const { wrapper, fetchMock } = await abrir('asesor', REPORTE, true)
    expect(wrapper.find('[role="alert"]').text()).toMatch(/no se pudo cargar el reporte/i)
    await wrapper.find('button[data-accion="reintentar"]').trigger('click')
    await vi.waitFor(() => expect(pedidos(fetchMock)).toHaveLength(2))
  })

  describe('Modalidades y finalización (etapas 5 a 15)', () => {
    const con = (bloque: unknown) => ({ ...REPORTE, modalidades_finalizacion: bloque })
    const seccion = (w: Pagina) => w.find('[data-seccion="modalidades-finalizacion"]')

    it('sin la clave del backend no muestra la sección y el resto de la página sigue igual', async () => {
      const { wrapper } = await abrir()
      expect(seccion(wrapper).exists()).toBe(false)
      expect(wrapper.text()).not.toMatch(/Modalidades y finalización/)
      expect(wrapper.find('[data-seccion="cartera"]').exists()).toBe(true)
      expect(valor(wrapper, 'finalizadas')).toBe('3')
    })

    it.each([
      ['null', null],
      ['sin matriz', { finalizados: { total: 0, lista: [] } }],
      ['matriz sin etapas', { matriz: { estatus: [] } }],
    ])('si la clave viene %s tampoco rompe la página', async (_n, bloque) => {
      const { wrapper } = await abrir('asesor', con(bloque))
      expect(seccion(wrapper).exists()).toBe(false)
      expect(wrapper.find('[data-seccion="cartera"]').exists()).toBe(true)
    })

    it('con la clave muestra las 11 filas de la matriz (pasos 5 a 15) con sus conteos', async () => {
      const { wrapper } = await abrir('asesor', con(MODALIDADES_FINALIZACION))
      const matriz = filas(wrapper, 'mf-matriz', 'data-mf-fila')
      expect(matriz).toHaveLength(11)
      expect(matriz[0]!.text()).toContain('5 Estrategia Modalidad 10')
      expect(matriz[10]!.text()).toContain('15 Finalización')
      expect(matriz[0]!.find('[data-mf-total]').text()).toBe('2')
      expect(matriz[10]!.find('[data-mf-total]').text()).toBe('3')
      expect(matriz[1]!.find('[data-mf-total]').text()).toBe('0')
      // una celda por estatus en el orden del catálogo
      expect(matriz[10]!.findAll('[data-mf-celda]').map(c => c.text())).toEqual(['0', '1', '0', '0', '0', '2', '0', '0', '0'])
    })

    it('las tarjetas muestran finalizadas, vencidas, por vencer y clientes con la etapa 15 en Finalizado', async () => {
      const { wrapper } = await abrir('asesor', con(MODALIDADES_FINALIZACION))
      expect(valor(wrapper, 'mf-finalizadas')).toBe('2')
      expect(valor(wrapper, 'mf-vencidas')).toBe('1')
      expect(valor(wrapper, 'mf-por-vencer')).toBe('1')
      expect(valor(wrapper, 'mf-clientes-finalizados')).toBe('4')
      expect(wrapper.find('[data-tarjeta="mf-clientes-finalizados"] [data-en-periodo]').text()).toContain('2 en el periodo')
    })

    it('lista los finalizados y los vencimientos, sin mezclarse con los de las etapas 0 a 4', async () => {
      const { wrapper } = await abrir('asesor', con(MODALIDADES_FINALIZACION))
      expect(filas(wrapper, 'mf-finalizados', 'data-mf-finalizado-fila')).toHaveLength(2)
      expect(filas(wrapper, 'mf-finalizados', 'data-mf-finalizado-fila')[0]!.text()).toContain('15 Finalización')
      const venc = filas(wrapper, 'mf-vencimientos', 'data-mf-vencimiento-fila')
      expect(venc.map(v => v.find('[data-situacion]').text())).toEqual(['Vencido', 'Por vencer'])
      // la sección de F0 a F4 conserva sus datos
      expect(filas(wrapper, 'finalizados', 'data-finalizado-fila')).toHaveLength(3)
      expect(filas(wrapper, 'vencimientos', 'data-vencimiento-fila')).toHaveLength(2)
      expect(valor(wrapper, 'finalizadas')).toBe('3')
    })

    it('sin registros muestra "Sin registros" en la matriz y en cada lista', async () => {
      const { wrapper } = await abrir('asesor', con(MODALIDADES_VACIAS))
      expect(seccion(wrapper).exists()).toBe(true)
      expect(filas(wrapper, 'mf-matriz', 'data-mf-fila')).toHaveLength(0)
      expect(seccion(wrapper).findAll('[data-sin-registros]').map(e => e.text())).toEqual(['Sin registros', 'Sin registros', 'Sin registros'])
      expect(valor(wrapper, 'mf-clientes-finalizados')).toBe('0')
    })

    it('si todo está en «No aplica» tampoco hay seguimiento: la matriz dice "Sin registros"', async () => {
      const soloNoAplica = { ...MODALIDADES_VACIAS, matriz: { estatus: ESTATUS, etapas: PASOS_MF.map(([paso, nombre]) => filaMf(paso, nombre, paso < 8 ? { 'No aplica': 2 } : {})) } }
      const { wrapper } = await abrir('asesor', con(soloNoAplica))
      expect(filas(wrapper, 'mf-matriz', 'data-mf-fila')).toHaveLength(0)
      expect(wrapper.find('[data-seccion="mf-matriz"] [data-sin-registros]').text()).toBe('Sin registros')
    })

    it('si el total supera la lista (máximo 10 del backend) avisa "Se muestran N de total" y las tarjetas usan el total, no la lista', async () => {
      const lista = (n: number, paso: number, nombre: string) => Array.from({ length: n }, (_, i) => ({ numero_paso: paso, etapa: nombre, cliente: `Cliente Ficticio ${i}`, fecha_completada: '2026-11-12' }))
      const venc = Array.from({ length: 10 }, (_, i) => ({ numero_paso: 11, etapa: 'Solicitud de pensión', cliente: `Cliente Ficticio ${i}`, fecha_compromiso: '2026-11-09', situacion: 'vencido' }))
      const bloque = { ...MODALIDADES_FINALIZACION, finalizados: { total: 27, lista: lista(10, 15, 'Finalización') }, vencimientos: { vencidos: 12, por_vencer: 3, lista: venc } }
      const { wrapper } = await abrir('asesor', con(bloque))
      expect(wrapper.find('[data-seccion="mf-finalizados"] [data-mostrando]').text()).toBe('Se muestran 10 de 27')
      expect(wrapper.find('[data-seccion="mf-vencimientos"] [data-mostrando]').text()).toBe('Se muestran 10 de 15')
      expect(valor(wrapper, 'mf-finalizadas')).toBe('27')
      expect(valor(wrapper, 'mf-vencidas')).toBe('12')
      expect(valor(wrapper, 'mf-por-vencer')).toBe('3')
    })

    it('si la lista está completa no muestra el aviso "Se muestran"', async () => {
      const { wrapper } = await abrir('asesor', con(MODALIDADES_FINALIZACION))
      expect(wrapper.find('[data-seccion="mf-finalizados"] [data-mostrando]').exists()).toBe(false)
      expect(wrapper.find('[data-seccion="mf-vencimientos"] [data-mostrando]').exists()).toBe(false)
      expect(wrapper.find('[data-seccion="mf-finalizados"]').text()).not.toMatch(/Se muestran/)
    })

    it('las listas de las etapas 0 a 4 también avisan cuando el total supera la lista', async () => {
      const reporte = { ...REPORTE, finalizados: { total: 14, lista: REPORTE.finalizados.lista } }
      const { wrapper } = await abrir('asesor', reporte)
      expect(wrapper.find('[data-seccion="finalizados"] [data-mostrando]').text()).toBe('Se muestran 3 de 14')
      // en el fixture hay 3 compromisos (1 vencido + 2 por vencer) y la lista trae 2
      expect(wrapper.find('[data-seccion="vencimientos"] [data-mostrando]').text()).toBe('Se muestran 2 de 3')
    })

    it('aclara qué indicadores dependen del periodo y cuáles no', async () => {
      const { wrapper } = await abrir('asesor', con(MODALIDADES_FINALIZACION))
      const nota = (k: string) => wrapper.find(`[data-tarjeta="${k}"] [data-nota-periodo]`).text()
      expect(nota('mf-finalizadas')).toBe('Depende del periodo')
      expect(nota('mf-vencidas')).toBe('No depende del periodo')
      expect(nota('mf-por-vencer')).toBe('No depende del periodo')
      expect(nota('mf-clientes-finalizados')).toBe('Total, sin importar el periodo')
      expect(wrapper.find('[data-tarjeta="mf-clientes-finalizados"] [data-en-periodo]').text()).toContain('en el periodo')
      expect(wrapper.find('[data-seccion="mf-vencimientos"]').text()).toMatch(/No dependen del periodo/)
      expect(wrapper.find('[data-seccion="mf-finalizados"]').text()).toMatch(/Depende del periodo/)
    })

    it('el encabezado menciona las etapas 5 a 15 solo cuando llega el bloque nuevo', async () => {
      const sin = await abrir()
      expect(sin.wrapper.find('[data-descripcion]').text()).toMatch(/etapas 0 a 4/)
      expect(sin.wrapper.find('[data-descripcion]').text()).not.toMatch(/5 a 15/)
      const con2 = await abrir('asesor', con(MODALIDADES_FINALIZACION))
      const texto = con2.wrapper.find('[data-descripcion]').text()
      expect(texto).toMatch(/etapas 0 a 4/)
      expect(texto).toMatch(/etapas 5 a 15/)
    })

    it('el supervisor la ve junto al avance por asesor', async () => {
      const { wrapper } = await abrir('supervisor', { ...con(MODALIDADES_FINALIZACION), alcance: 'supervisor', por_asesor: POR_ASESOR })
      expect(seccion(wrapper).exists()).toBe(true)
      expect(wrapper.find('[data-seccion="por-asesor"]').exists()).toBe(true)
    })

    it('no cambia la consulta: sigue pidiendo /ruta/reportes con periodo y fecha', async () => {
      const { fetchMock } = await abrir('asesor', con(MODALIDADES_FINALIZACION))
      expect(pedidos(fetchMock)).toEqual([{ periodo: 'semanal', fecha: hoyISO() }])
    })

    it('el PDF se sigue descargando con la sección presente', async () => {
      const { wrapper, fetchMock } = await abrir('asesor', con(MODALIDADES_FINALIZACION))
      URL.createObjectURL = vi.fn(() => 'blob:reporte')
      URL.revokeObjectURL = vi.fn()
      const clic = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => undefined)
      await wrapper.find('button[data-accion="exportar-pdf"]').trigger('click')
      await vi.waitFor(() => expect(fetchMock.raw).toHaveBeenCalledTimes(1))
      expect(String(fetchMock.raw.mock.calls[0]![0])).toContain('/ruta/reportes/pdf?periodo=semanal')
      clic.mockRestore()
    })
  })
})
