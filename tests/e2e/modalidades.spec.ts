import { expect, test } from '@playwright/test'

const clienteId = '11111111-1111-4111-8111-111111111111'
const otroId = '22222222-2222-4222-8222-222222222222'
const cliente = (id: string, nombre: string) => ({ id, nombre, apellido_paterno: 'López', apellido_materno: null, fecha_ingreso: '2026-10-20T00:00:00.000Z', nss: '12345678901', semanas_imss_reconocidas: 800, afore: { id: 7, nombre: 'AFORE Prueba' }, regimen_principal: { id: 3, nombre: 'Ley 73' } })
const fase = (nombre: string) => ({ id: 17, nombre, orden: 1 })
const estatus = (nombre: string) => ({ id: 31, nombre, etiqueta: nombre === 'Finalizado' ? 'Concluido' : nombre, categoria: nombre === 'Finalizado' ? 'completado' : 'en_proceso', descripcion: null, terminal: nombre === 'Finalizado', avance_porcentaje_fijo: null, avance_editable: false, avance_min: null, avance_max: null })
const seguimiento = (modalidad: string, faseNombre: string, estatusNombre: string, cita: string | null) => ({ modalidad, fase: fase(faseNombre), estatus: estatus(estatusNombre), fecha_cita_imss: cita, ultimo_salario_diario_registrado: '350.25', motivo_cierre: null, creado_el: '2026-10-20T00:00:00Z', actualizado_el: '2026-11-25T00:00:00Z' })
const m10 = seguimiento('modalidad_10', 'Prospecto', 'Por iniciar', '2026-12-20T00:00:00.000Z')
const m40r = seguimiento('modalidad_40_retroactiva', 'En análisis', 'En proceso asesor', '2026-12-22T00:00:00.000Z')
const aplicacion = (id: string, modalidades: typeof m10[]) => ({ id: '33333333-3333-4333-8333-333333333333', cliente_id: id, tipo_modalidad: 'mixta', creado_el: '2026-10-20T00:00:00Z', actualizado_el: '2026-11-25T00:00:00Z', valores_historicos_compartidos: { fecha_cita_imss: null, ultimo_salario_diario_registrado: null, motivo_cierre: null, atribucion_modalidad: null }, modalidades })
const documento = { id: '44444444-4444-4444-8444-444444444444', cliente_id: clienteId, tipo_documento_id: 9, nombre_archivo_original: 'constancia.pdf', mime_type: 'application/pdf', estatus: 'por_confirmar', numero_referencia: null, fecha_carga: '2026-11-25T00:00:00.000Z', observaciones: null, subido_por: null, etapa_tramite_id: null, tipo_documento: { nombre: 'Constancia' }, etapa_tramite: null, modalidad: 'modalidad_10', general: false }
const agenda = { zona_horaria: 'America/Cancun', eventos: [], compromisos: [], citas_imss: [] }
const lista = { data: [{ ...cliente(clienteId, 'Ana'), seguimiento: aplicacion(clienteId, [m10, m40r]) }, { ...cliente(otroId, 'Luis'), seguimiento: aplicacion(otroId, [m10]) }], pagination: { page: 1, limit: 20, total: 2, totalPages: 1 } }

function sesionGestion(rol: string) {
  const exp = Math.floor(Date.now() / 1000) + 3600
  const token = `cabecera.${btoa(JSON.stringify({ exp })).replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', '')}.firma`
  sessionStorage.setItem('h3ga.sesion', JSON.stringify({
    token, expiraEn: exp * 1000,
    usuario: { id: 'usuario-e2e', nombre: 'Asesor', rol: rol === 'auxiliar administrativo' ? 'auxiliar' : 'asesor' },
  }))
}
async function simularApi(page: import('@playwright/test').Page) {
  await page.route('**/api/auth/me', route => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ id: 'usuario-e2e', nombre: 'Asesor', apellido_paterno: 'Prueba', apellido_materno: null, correo_electronico: 'prueba@example.com', rol_id: 1, activo: true, roles: { nombre: 'asesor' } }) }))
  await page.route('**/api/gestion/modalidades/**', route => {
    const url = new URL(route.request().url())
    let body: unknown = null
    let status = 200
    if (url.pathname.endsWith('/clientes')) body = url.searchParams.get('q') ? { ...lista, data: lista.data.filter(c => c.nombre.toLowerCase().includes(url.searchParams.get('q')!.toLowerCase())), pagination: { ...lista.pagination, total: 1 } } : lista
    else if (url.pathname.endsWith('/catalogos')) body = { fases: [fase('Prospecto'), fase('En análisis')], estatus: [estatus('Por iniciar'), estatus('En proceso asesor')] }
    else if (url.pathname.endsWith('/clientes/' + clienteId)) body = { cliente: cliente(clienteId, 'Ana'), seguimiento: aplicacion(clienteId, [m10, m40r]), agenda, documentos: [documento] }
    else if (url.pathname.endsWith('/clientes/' + otroId)) body = { cliente: cliente(otroId, 'Luis'), seguimiento: aplicacion(otroId, [m10]), agenda, documentos: [] }
    else if (url.pathname.includes('/modalidades/')) body = { cliente: cliente(clienteId, 'Ana'), seguimiento: url.pathname.endsWith('modalidad_10') ? m10 : m40r, diagnostico_referencia: { trabaja_cuenta_propia: 'Sí', actividad_economica: 'Comercio', ingreso_mensual_aproximado: '12000', modalidad10_criterios: [], diagnostico_objetivos_m10: [] }, etapa_referencia: null, valores_historicos_compartidos: {}, limitaciones: { etapa_no_disponible: true, sincronizacion_etapa_modalidad: false, finales_alternativos_pendientes: true } }
    else status = 404
    return route.fulfill({ status, contentType: 'application/json', body: JSON.stringify(body) })
  })
}
test.beforeEach(async ({ page }) => {
  await page.addInitScript(sesionGestion, 'asesor')
  await simularApi(page)
})

test('listado real simulado, filtro y navegación UUID', async ({ page }, testInfo) => {
  const peticiones: string[] = []
  page.on('request', request => { if (request.url().includes('/gestion/modalidades')) peticiones.push(request.method()) })
  await page.goto('/modalidades')
  await expect(page.getByRole('heading', { name: 'Clientes por modalidad' })).toBeVisible({ timeout: 20_000 })
  await expect(page.getByRole('article')).toHaveCount(2)
  await expect(page.getByText('Ana López')).toBeVisible()
  await page.getByRole('searchbox').fill('Ana')
  await expect(page.getByRole('article')).toHaveCount(1)
  await expect(page.getByRole('link', { name: /Ver detalles/ })).toHaveAttribute('href', '/modalidades/' + clienteId)
  if (testInfo.project.name === 'chrome') await page.screenshot({ path: testInfo.outputPath('clientes-conectados.png'), fullPage: true })
  expect(peticiones.length).toBeGreaterThan(0)
  expect(peticiones.every(metodo => metodo === 'GET')).toBe(true)
})

test('detalle con dos modalidades, datos independientes y acciones pendientes', async ({ page }, testInfo) => {
  const metodos: string[] = []
  page.on('request', request => { if (request.url().includes('/gestion/modalidades')) metodos.push(request.method()) })
  await page.goto('/modalidades/' + clienteId)
  await expect(page.getByRole('heading', { name: 'Detalles de la modalidad' })).toBeVisible()
  await expect(page.locator('[data-perfil]')).toContainText('Modalidad 10 · Prospecto')
  await expect(page.locator('[data-perfil]')).toContainText('Modalidad 40 retroactiva · En análisis')
  await page.getByRole('tab', { name: 'Modalidad 10' }).click()
  await expect(page.getByRole('row', { name: /constancia.pdf/ })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Guardar cambios' })).toBeDisabled()
  await page.getByRole('button', { name: /Seleccionar o arrastrar un archivo/ }).click()
  await expect(page.getByRole('dialog', { name: 'Subir documento' })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Aceptar' })).toBeDisabled()
  await page.getByRole('dialog').getByRole('button', { name: 'Cancelar' }).click()
  if (testInfo.project.name === 'chrome') await page.screenshot({ path: testInfo.outputPath('modalidad-10-conectada.png'), fullPage: true })
  await page.getByRole('tab', { name: 'Modalidad 40 retroactiva' }).click()
  await expect(page.getByText('Sin documentos para esta modalidad.')).toBeVisible()
  await expect(page.getByLabel('Fecha de cita IMSS')).toHaveValue('2026-12-22')
  await page.getByRole('tab', { name: 'Resumen' }).click()
  await expect(page.getByText('20/12/2026')).toBeVisible()
  await expect(page.getByText('22/12/2026')).toBeVisible()
  if (testInfo.project.name === 'chrome') await page.screenshot({ path: testInfo.outputPath('resumen-conectado.png'), fullPage: true })
  expect(metodos.every(metodo => metodo === 'GET')).toBe(true)
})

test('lista vacía y errores no muestran clientes ficticios', async ({ page }) => {
  await page.route('**/api/gestion/modalidades/clientes?**', route => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ data: [], pagination: { page: 1, limit: 20, total: 0, totalPages: 0 } }) }))
  await page.goto('/modalidades')
  await expect(page.getByText('No se encontraron clientes con esos filtros.')).toBeVisible()
  await expect(page.getByRole('article')).toHaveCount(0)
  await page.route('**/api/gestion/modalidades/clientes?**', route => route.fulfill({ status: 500, contentType: 'application/json', body: '{}' }))
  await page.reload()
  await expect(page.getByRole('alert')).toContainText('No se pudo consultar Modalidades.')
  await expect(page.getByRole('article')).toHaveCount(0)
})

test('asesor no ve un cliente denegado y auxiliar no accede', async ({ page, browser }) => {
  await page.route('**/api/gestion/modalidades/clientes/' + clienteId, route => route.fulfill({ status: 403, contentType: 'application/json', body: '{}' }))
  await page.goto('/modalidades/' + clienteId)
  await expect(page.getByText('Acceso denegado a este cliente.')).toBeVisible()
  const contexto = await browser.newContext()
  await contexto.addInitScript(sesionGestion, 'auxiliar administrativo')
  await contexto.route('**/api/auth/me', route => route.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ id: 'usuario-e2e', nombre: 'Auxiliar', apellido_paterno: 'Prueba', apellido_materno: null, correo_electronico: 'prueba@example.com', rol_id: 2, activo: true, roles: { nombre: 'auxiliar administrativo' } }) }))
  const auxiliar = await contexto.newPage()
  await auxiliar.goto('http://localhost:3000/modalidades')
  await expect(auxiliar).toHaveURL('http://localhost:3000/')
  await contexto.close()
})

test('sesión expirada y cliente inexistente muestran estados distintos', async ({ page }) => {
  await page.route('**/api/gestion/modalidades/clientes?**', route => route.fulfill({ status: 401, contentType: 'application/json', body: '{}' }))
  await page.goto('/modalidades')
  await expect(page.getByRole('alert')).toContainText('Sesión expirada.')
  await expect(page.getByRole('article')).toHaveCount(0)
  expect(await page.evaluate(() => sessionStorage.getItem('h3ga.sesion'))).toBeNull()
  await page.route('**/api/gestion/modalidades/clientes/' + otroId, route => route.fulfill({ status: 404, contentType: 'application/json', body: '{}' }))
  await page.addInitScript(sesionGestion, 'asesor')
  await page.goto('/modalidades/' + otroId)
  await expect(page.getByText('Cliente no encontrado.')).toBeVisible()
})
