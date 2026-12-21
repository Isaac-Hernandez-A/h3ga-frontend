import { expect, test } from '@playwright/test'

const base = '/api/gestion/servicios-complementarios'
const cliente = { id: 'cliente-ficticio', nombre: 'María', apellido_paterno: 'López', apellido_materno: null }
const datosCliente = {
  id: cliente.id, nombre: 'María', apellido_paterno: 'López', apellido_materno: '', telefono: '998 555 0101',
  correo_electronico: 'maria@ejemplo.test', domicilio: 'Calle 13 #103', estado: 'Quintana Roo', fecha_nacimiento: '1964-11-05',
  curp: 'AAAA800101HQRXXX01', rfc: 'AAAA800101AB1', ine: 'INE0000000001', nss: '00000000103', semanas_imss_reconocidas: 520,
  semanas_a_recuperar: 25, subdelegacion_imss_probable: 'Subdelegación 1', objetivo_cliente: 'pensionarse_asap',
}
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
  // El perfil del detalle pide GET /ruta/clientes/:id una sola vez (cada prueba puede sustituir esta respuesta).
  await page.route('**/api/ruta/clientes/**', route => route.fulfill({ json: datosCliente }))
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

test('valida hora en agenda y registra alerta con el contrato nuevo', async ({ page }) => {
  test.setTimeout(60_000)
  const actual = { ...solicitud }
  const alertas: Array<{ id: string, aviso: { id: string, fecha_alerta: string | null, atendido: boolean, eventos_agenda: { id: string, fecha: string, hora: string | null, motivo: string, estatus: string } | null } }> = []
  let postBody: { motivo: string, fecha: string, hora: string } | null = null
  let posts = 0
  await page.route(`**${base}/**`, (route) => {
    const request = route.request()
    const url = new URL(request.url())
    const path = url.pathname.slice(base.length)
    if (path === '/catalogos') return route.fulfill({ json: { servicios: [servicio], estados } })
    if (path === '/solicitudes' && request.method() === 'GET') return route.fulfill({ json: { data: [actual], pagination: { page: 1, limit: 20, total: 1 } } })
    if (path === '/solicitudes/solicitud-ficticia') return route.fulfill({ json: { ...actual, historial: [] } })
    if (path === '/solicitudes/solicitud-ficticia/documentos') return route.fulfill({ json: [] })
    if (path === '/solicitudes/solicitud-ficticia/agenda' && request.method() === 'GET') return route.fulfill({ json: alertas })
    if (path === '/solicitudes/solicitud-ficticia/alertas' && request.method() === 'POST') {
      posts += 1
      postBody = request.postDataJSON() as { motivo: string, fecha: string, hora: string }
      const creada = { id: 'alerta-1', aviso: { id: 'aviso-1', tipo: 'tramite', fecha_alerta: '2026-12-18T00:00:00.000Z', atendido: false, eventos_agenda: { id: 'evento-1', fecha: '2026-12-18T00:00:00.000Z', hora: '10:30:00', motivo: postBody.motivo, estatus: 'pendiente' } } }
      alertas.unshift({ id: creada.id, aviso: { id: creada.aviso.id, fecha_alerta: creada.aviso.fecha_alerta, atendido: false, eventos_agenda: creada.aviso.eventos_agenda } })
      return route.fulfill({ status: 201, json: creada })
    }
    return route.fulfill({ status: 404, json: { message: 'Ruta inesperada en la prueba' } })
  })
  await page.route('**/api/catalogos/tipos-documento', route => route.fulfill({ json: [] }))

  await page.goto('/servicios-complementarios/solicitud-ficticia')
  await expect(page.getByRole('heading', { name: 'María López', level: 3 })).toBeVisible({ timeout: 30_000 })
  await page.getByRole('tab', { name: 'Agenda' }).click()
  await page.getByRole('button', { name: 'Nueva alerta' }).click()

  await page.getByRole('button', { name: 'Registrar alerta' }).click()
  await expect(page.getByText('Captura el motivo de la cita.')).toBeVisible()
  expect(posts).toBe(0)

  await page.getByLabel('Motivo').fill('Revisión de documentos')
  await page.getByRole('button', { name: 'Registrar alerta' }).click()
  await expect(page.getByText('Selecciona la fecha de la cita.')).toBeVisible()
  expect(posts).toBe(0)

  await page.getByLabel('Fecha').fill('2026-12-18')
  await page.getByRole('button', { name: 'Registrar alerta' }).click()
  await expect(page.getByText('Selecciona la hora de la cita.')).toBeVisible()
  expect(posts).toBe(0)

  await page.getByLabel('Hora').evaluate((el) => {
    const input = el as HTMLInputElement
    input.value = '25:99'
    input.dispatchEvent(new Event('input', { bubbles: true }))
    input.dispatchEvent(new Event('change', { bubbles: true }))
  })
  await page.getByRole('button', { name: 'Registrar alerta' }).click()
  await expect(page.locator('[role="alert"]')).toContainText(/Selecciona la hora de la cita\.|Introduce una hora válida\./)
  expect(posts).toBe(0)

  await page.getByLabel('Hora').fill('10:30')
  await page.getByRole('button', { name: 'Registrar alerta' }).click()

  await expect.poll(() => posts).toBe(1)
  expect(postBody).toEqual({ motivo: 'Revisión de documentos', fecha: '2026-12-18', hora: '10:30' })
  await expect(page.getByRole('row', { name: /Revisión de documentos/ })).toBeVisible()
  await expect(page.getByRole('row', { name: /10:30 AM/ })).toBeVisible()

  await page.getByRole('button', { name: 'Nueva alerta' }).click()
  await expect(page.getByLabel('Motivo')).toHaveValue('')
  await expect(page.getByLabel('Fecha')).toHaveValue('')
  await expect(page.getByLabel('Hora')).toHaveValue('')
})

test('muestra hora histórica nula y conserva datos ante error 400', async ({ page }) => {
  test.setTimeout(60_000)
  const actual = { ...solicitud }
  let posts = 0
  const alertas = [{
    id: 'alerta-historica',
    aviso: {
      id: 'aviso-historico',
      fecha_alerta: '2026-12-10T00:00:00.000Z',
      atendido: false,
      eventos_agenda: { id: 'evento-historico', fecha: '2026-12-10T00:00:00.000Z', hora: null, motivo: 'Cita histórica', estatus: 'pendiente' },
    },
  }]
  await page.route(`**${base}/**`, (route) => {
    const request = route.request()
    const url = new URL(request.url())
    const path = url.pathname.slice(base.length)
    if (path === '/catalogos') return route.fulfill({ json: { servicios: [servicio], estados } })
    if (path === '/solicitudes' && request.method() === 'GET') return route.fulfill({ json: { data: [actual], pagination: { page: 1, limit: 20, total: 1 } } })
    if (path === '/solicitudes/solicitud-ficticia') return route.fulfill({ json: { ...actual, historial: [] } })
    if (path === '/solicitudes/solicitud-ficticia/documentos') return route.fulfill({ json: [] })
    if (path === '/solicitudes/solicitud-ficticia/agenda' && request.method() === 'GET') return route.fulfill({ json: alertas })
    if (path === '/solicitudes/solicitud-ficticia/alertas' && request.method() === 'POST') {
      posts += 1
      return route.fulfill({ status: 400, json: { message: 'La hora es obligatoria.' } })
    }
    return route.fulfill({ status: 404, json: { message: 'Ruta inesperada en la prueba' } })
  })
  await page.route('**/api/catalogos/tipos-documento', route => route.fulfill({ json: [] }))

  await page.goto('/servicios-complementarios/solicitud-ficticia')
  await expect(page.getByRole('heading', { name: 'María López', level: 3 })).toBeVisible({ timeout: 30_000 })
  await page.getByRole('tab', { name: 'Agenda' }).click()
  await expect(page.getByRole('row', { name: /Cita histórica/ })).toContainText('Sin hora registrada')

  await page.getByRole('button', { name: 'Nueva alerta' }).click()
  await page.getByLabel('Motivo').fill('Cita con error')
  await page.getByLabel('Fecha').fill('2026-12-18')
  await page.getByLabel('Hora').fill('09:15')
  await page.getByRole('button', { name: 'Registrar alerta' }).click()

  await expect.poll(() => posts).toBe(1)
  await expect(page.getByText('La hora es obligatoria.')).toBeVisible()
  await expect(page.getByLabel('Motivo')).toHaveValue('Cita con error')
  await expect(page.getByLabel('Fecha')).toHaveValue('2026-12-18')
  await expect(page.getByLabel('Hora')).toHaveValue('09:15')
})

test('acepta hora límite 00:00 en agenda de servicios complementarios', async ({ page }) => {
  test.setTimeout(60_000)
  const actual = { ...solicitud }
  const alertas: Array<{ id: string, aviso: { id: string, fecha_alerta: string | null, atendido: boolean, eventos_agenda: { id: string, fecha: string, hora: string | null, motivo: string, estatus: string } | null } }> = []
  let postBody: { motivo: string, fecha: string, hora: string } | null = null
  await page.route(`**${base}/**`, (route) => {
    const request = route.request()
    const url = new URL(request.url())
    const path = url.pathname.slice(base.length)
    if (path === '/catalogos') return route.fulfill({ json: { servicios: [servicio], estados } })
    if (path === '/solicitudes' && request.method() === 'GET') return route.fulfill({ json: { data: [actual], pagination: { page: 1, limit: 20, total: 1 } } })
    if (path === '/solicitudes/solicitud-ficticia') return route.fulfill({ json: { ...actual, historial: [] } })
    if (path === '/solicitudes/solicitud-ficticia/documentos') return route.fulfill({ json: [] })
    if (path === '/solicitudes/solicitud-ficticia/agenda' && request.method() === 'GET') return route.fulfill({ json: alertas })
    if (path === '/solicitudes/solicitud-ficticia/alertas' && request.method() === 'POST') {
      postBody = request.postDataJSON() as { motivo: string, fecha: string, hora: string }
      const creada = { id: 'alerta-0', aviso: { id: 'aviso-0', tipo: 'tramite', fecha_alerta: '2026-12-18T00:00:00.000Z', atendido: false, eventos_agenda: { id: 'evento-0', fecha: '2026-12-18T00:00:00.000Z', hora: '00:00:00', motivo: postBody.motivo, estatus: 'pendiente' } } }
      alertas.unshift({ id: creada.id, aviso: { id: creada.aviso.id, fecha_alerta: creada.aviso.fecha_alerta, atendido: false, eventos_agenda: creada.aviso.eventos_agenda } })
      return route.fulfill({ status: 201, json: creada })
    }
    return route.fulfill({ status: 404, json: { message: 'Ruta inesperada en la prueba' } })
  })
  await page.route('**/api/catalogos/tipos-documento', route => route.fulfill({ json: [] }))

  await page.goto('/servicios-complementarios/solicitud-ficticia')
  await expect(page.getByRole('heading', { name: 'María López', level: 3 })).toBeVisible({ timeout: 30_000 })
  await page.getByRole('tab', { name: 'Agenda' }).click()
  await page.getByRole('button', { name: 'Nueva alerta' }).click()
  await page.getByLabel('Motivo').fill('Cita madrugada')
  await page.getByLabel('Fecha').fill('2026-12-18')
  await page.getByLabel('Hora').fill('00:00')
  await page.getByRole('button', { name: 'Registrar alerta' }).click()

  await expect.poll(() => postBody?.hora).toBe('00:00')
  await expect(page.getByRole('row', { name: /Cita madrugada/ })).toContainText('12:00 AM')
})



test('el perfil muestra los datos del cliente con una sola petición y sobrevive a un 404', async ({ page }) => {
  test.setTimeout(60_000)
  const peticiones: string[] = []
  let responder404 = false
  await page.route('**/api/ruta/clientes/**', route => {
    peticiones.push(new URL(route.request().url()).pathname)
    return responder404 ? route.fulfill({ status: 404, json: { message: 'Cliente no encontrado' } }) : route.fulfill({ json: datosCliente })
  })
  await page.route(`**${base}/**`, route => {
    const path = new URL(route.request().url()).pathname.slice(base.length)
    if (path === '/catalogos') return route.fulfill({ json: { servicios: [servicio], estados } })
    if (path === '/solicitudes/solicitud-ficticia') return route.fulfill({ json: { ...solicitud, historial: [] } })
    return route.fulfill({ json: [] })
  })
  await page.goto('/servicios-complementarios/solicitud-ficticia')
  await expect(page.getByRole('heading', { name: 'María López', level: 3 })).toBeVisible({ timeout: 30_000 })
  await expect(page.getByText('Teléfono: 998 555 0101')).toBeVisible()
  await expect(page.getByText('Correo: maria@ejemplo.test')).toBeVisible()
  await expect(page.getByText('AAAA800101HQRXXX01')).toBeVisible()
  expect(peticiones).toEqual(['/api/ruta/clientes/cliente-ficticio'])

  responder404 = true
  await page.reload()
  await expect(page.getByRole('heading', { name: 'María López', level: 3 })).toBeVisible({ timeout: 30_000 })
  await expect(page.getByText('Teléfono: No disponible')).toBeVisible()
  await expect(page.locator('[data-perfil-error]')).toContainText('No se pudieron cargar los datos del cliente')
  await expect(page.getByRole('alert')).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'Guardar cambios' })).toBeVisible()
})
