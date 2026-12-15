import { expect, test } from '@playwright/test'

const base = '/api/gestion/servicios-complementarios'
const cliente = { id: 'cliente-ficticio', nombre: 'María', apellido_paterno: 'López', apellido_materno: null }
const servicio = { id: 1, nombre: 'Mejoravit', descripcion: null }
const estados = [{ id: 1, nombre: 'Por iniciar', avance_porcentaje_fijo: 10 }]
const solicitud = {
  id: 'solicitud-ficticia', cliente_id: cliente.id, servicio_id: 1, contrato_id: null,
  estatus_id: 1, avance_porcentaje: 10, accion_a_realizar: null, fecha_compromiso: null,
  fecha_completada: null, observaciones: null as string | null,
  creado_el: '2026-12-15T12:00:00.000Z', actualizado_el: '2026-12-15T12:00:00.000Z',
  clientes: cliente, servicios: servicio, estatus_tramite: { id: 1, nombre: 'Por iniciar', categoria: null },
}

test.beforeEach(async ({ page }) => {
  await page.route('**/api/auth/me', route => route.fulfill({ json: { id: 'asesor-demo', nombre: 'Asesor', apellido_paterno: 'Prueba', apellido_materno: null, correo_electronico: 'asesor@ejemplo.test', rol_id: 1, activo: true, roles: { nombre: 'asesor' } } }))
  await page.route('**/api/avisos?**', route => route.fulfill({ json: [] }))
  await page.addInitScript(() => {
    const exp = Math.floor(Date.now() / 1000) + 3600
    const token = `cabecera.${btoa(JSON.stringify({ exp })).replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', '')}.firma`
    sessionStorage.setItem('h3ga.sesion', JSON.stringify({ token, expiraEn: exp * 1000, usuario: { id: 'asesor-demo', nombre: 'Asesor', rol: 'asesor' } }))
  })
})

test('consulta API, guarda observaciones y muestra documentos y agenda', async ({ page }) => {
  test.setTimeout(60_000)
  let actual = { ...solicitud }
  let historial: { id: string, estatus_anterior_id: number, estatus_nuevo_id: number, observaciones: string, cambiado_por: string, fecha_cambio: string }[] = []
  const llamadas: string[] = []
  await page.route(`**${base}/**`, route => {
    const request = route.request()
    const url = new URL(request.url())
    const path = url.pathname.slice(base.length)
    llamadas.push(`${request.method()} ${path}`)
    if (path === '/catalogos') return route.fulfill({ json: { servicios: [servicio], estados } })
    if (path === '/solicitudes' && request.method() === 'GET') return route.fulfill({ json: { data: [actual], pagination: { page: 1, limit: Number(url.searchParams.get('limit') || 20), total: 1 } } })
    if (path === '/solicitudes/solicitud-ficticia/seguimiento') {
      const body = request.postDataJSON() as { observaciones: string }
      actual = { ...actual, observaciones: body.observaciones }
      historial = [{ id: 'historial-ficticio', estatus_anterior_id: 1, estatus_nuevo_id: 1, observaciones: body.observaciones, cambiado_por: 'asesor-demo', fecha_cambio: '2026-12-15T13:00:00.000Z' }]
      return route.fulfill({ json: actual })
    }
    if (path === '/solicitudes/solicitud-ficticia') return route.fulfill({ json: { ...actual, historial } })
    if (path === '/solicitudes/solicitud-ficticia/documentos' || path === '/solicitudes/solicitud-ficticia/agenda') return route.fulfill({ json: [] })
    return route.fulfill({ status: 404, json: { message: 'Ruta inesperada en la prueba' } })
  })
  await page.route('**/api/catalogos/tipos-documento', route => route.fulfill({ json: [{ id: 1, nombre: 'Identificación' }] }))

  await page.goto('/servicios-complementarios')
  await expect(page.getByRole('heading', { name: 'Servicios complementarios', level: 2 })).toBeVisible({ timeout: 30_000 })
  await expect(page.getByRole('row', { name: /María López/ })).toBeVisible()
  await page.getByRole('link', { name: 'Ver detalle' }).click()
  await expect(page.getByRole('heading', { name: 'María López', level: 3 })).toBeVisible()
  await page.getByRole('textbox', { name: 'Observaciones' }).fill('Observación de prueba')
  await page.getByRole('button', { name: 'Guardar cambios' }).click()
  await expect.poll(() => historial.length).toBe(1)
  await page.getByRole('tab', { name: 'Historial' }).click()
  await expect(page.getByText('Observación de prueba')).toBeVisible()
  await page.getByRole('tab', { name: 'Documentos' }).click()
  await expect(page.getByText('Aún no hay documentos vinculados.')).toBeVisible()
  await page.getByRole('tab', { name: 'Agenda' }).click()
  await expect(page.getByText('No hay alertas registradas.')).toBeVisible()
  expect(llamadas).toContain('PATCH /solicitudes/solicitud-ficticia/seguimiento')
  expect(llamadas).toContain('GET /solicitudes/solicitud-ficticia/documentos')
  expect(llamadas).toContain('GET /solicitudes/solicitud-ficticia/agenda')
})
