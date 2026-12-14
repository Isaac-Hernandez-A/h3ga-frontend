import { expect, test, type Page, type Route } from '@playwright/test'

// Tanda 3a: el Dashboard en /ruta/dashboard y "marcar recibido" en los documentos del cliente.
// El backend se simula con page.route: no hace falta la API ni credenciales. Todos los datos son ficticios.

const CLIENTE_ID = 'c1111111-1111-4111-8111-111111111111'
const ASESOR_ID = '11111111-1111-4111-8111-111111111111'
const ENCABEZADOS = {
  'access-control-allow-origin': '*',
  'access-control-allow-headers': '*',
  'access-control-allow-methods': 'GET,POST,PUT,PATCH,DELETE,OPTIONS',
}

const CLIENTE = {
  id: CLIENTE_ID, nombre: 'Cliente', apellido_paterno: 'Ficticio', apellido_materno: 'Prueba', curp: null, asesor_id: ASESOR_ID, fecha_ingreso: '2026-01-12',
  referido_por: '', telefono: '9981234567', correo_electronico: 'cliente@ejemplo.test', rfc: null, fecha_nacimiento: '1965-02-21', estado_civil: 'casado',
  dependientes_economicos: 0, regimen_id: 1, nss: null, ley_probable_id: 1, semanas_imss_reconocidas: 500, semanas_a_recuperar: null, tiene_issste: 'no',
  afore_id: 1, observaciones_generales: '', requiere_contadora: 'no', sexo: 'mujer', ocupacion: null, domicilio: 'Calle Sur 12', estado: 'Quintana Roo',
  subdelegacion_imss_probable: '', cambio_afore: 'no', ine: null, objetivo_cliente: 'pensionarse_asap',
}
const documento = (n: number, tipo: number, nombre: string, estatus: string) => ({
  id: `d${n}000000-0000-4000-8000-00000000000${n}`, cliente_id: CLIENTE_ID, tipo_documento_id: tipo, archivo_path: `x/${n}`, nombre_archivo_original: nombre,
  mime_type: 'application/pdf', estatus, numero_referencia: null, fecha_carga: `2026-10-0${n}T15:00:00.000Z`, subido_por: ASESOR_ID, observaciones: null,
})
const NOMBRES_ETAPAS = Array.from({ length: 16 }, (_, i) => `Etapa ${i}`)
const dashboard = {
  fecha: '2026-12-09',
  resumen: { clientes_activos: 3, clientes_pensionados: 0, asesores_activos: null, acciones_proximas_mes: 0, documentos_por_confirmar: 4, documentos_con_observaciones: 0, clientes_avance_detenido: 0 },
  clientes_por_etapa: NOMBRES_ETAPAS.map((nombre, numero_paso) => ({ numero_paso, nombre, clientes: numero_paso === 1 ? 3 : 0 })),
  documentos_por_estatus: { si: 2, por_confirmar: 4, no: 0 },
  acciones_del_mes: [], total_acciones_del_mes: 0,
  documentos_pendientes: [], total_documentos_pendientes: 4,
  clientes_detenidos: [], carga_por_asesor: null, avance_por_cliente: [], total_avance_por_cliente: 0,
}

interface Simulacion {
  documentos: ReturnType<typeof documento>[]
  recibido?: (id: string) => { status: number, cuerpo: unknown }
  llamadas: string[]
  cuerposSubida?: string[]
  cuerposRevision?: string[]
}

async function simular(page: Page, sim: Simulacion) {
  await page.route('http://localhost:3001/api/**', async (route: Route) => {
    const peticion = route.request()
    const { pathname } = new URL(peticion.url())
    const ruta = pathname.replace(/^\/api/, '')
    const metodo = peticion.method()
    if (metodo === 'OPTIONS') return route.fulfill({ status: 204, headers: ENCABEZADOS })
    sim.llamadas.push(`${metodo} ${ruta}`)
    const json = (cuerpo: unknown, status = 200) => route.fulfill({ status, headers: ENCABEZADOS, contentType: 'application/json', body: JSON.stringify(cuerpo) })

    if (ruta === '/ruta/auth/login') return json({ access_token: 'token.de.prueba', expires_in: 28800, usuario: { id: ASESOR_ID, nombre: 'Ana Pérez', rol: 'asesor' } })
    if (ruta === '/ruta/dashboard') return json(dashboard)
    if (ruta === `/ruta/clientes/${CLIENTE_ID}`) return json(CLIENTE)
    if (ruta === `/clientes/${CLIENTE_ID}/etapas`) return json({ avance_global: 10, etapas: [] })
    if (ruta === `/clientes/${CLIENTE_ID}/documentos` && metodo === 'GET') return json(sim.documentos)
    if (ruta === `/clientes/${CLIENTE_ID}/documentos` && metodo === 'POST') {
      sim.cuerposSubida?.push(peticion.postDataBuffer()?.toString('latin1') ?? '')
      return json({ ...documento(9, 3, 'Nuevo.pdf', 'por_confirmar'), numero_referencia: '26-12-001' }, 201)
    }
    const revisa = ruta.match(new RegExp(`^/clientes/${CLIENTE_ID}/documentos/([^/]+)$`))
    if (revisa && metodo === 'PATCH') {
      sim.cuerposRevision?.push(peticion.postData() ?? '')
      return json({ ...sim.documentos.find(d => d.id === revisa[1])!, estatus: 'si' })
    }
    const marca = ruta.match(new RegExp(`^/clientes/${CLIENTE_ID}/documentos/([^/]+)/recibido$`))
    if (marca && metodo === 'PATCH') {
      const resultado = sim.recibido?.(marca[1]!)
      if (resultado) return json(resultado.cuerpo, resultado.status)
      const doc = sim.documentos.find(d => d.id === marca[1])!
      doc.estatus = 'si'
      return json(doc)
    }
    if (ruta === '/catalogos/tipos-documento') return json([{ id: 1, nombre: 'Acta de Nacimiento' }, { id: 2, nombre: 'CURP' }, { id: 3, nombre: 'INE' }])
    if (ruta === '/catalogos/estatus' || ruta === '/catalogos/regimenes' || ruta === '/catalogos/leyes-probables' || ruta === '/catalogos/afores') return json([])
    if (ruta === '/agenda' || ruta === '/avisos') return json([])
    return json({ message: `sin simular: ${metodo} ${ruta}` }, 404)
  })
}

async function entrarComoAsesor(page: Page) {
  await page.goto('/login')
  await page.getByPlaceholder('Ingresa tu correo').fill('ana@ejemplo.test')
  await page.getByPlaceholder('Ingresa tu contraseña').fill('contrasena-ficticia')
  await page.getByRole('button', { name: 'Iniciar sesión' }).click()
  await expect(page).not.toHaveURL(/\/login/)
}

test.describe('Tanda 3a (backend simulado)', () => {
  test('el Dashboard se pide a /ruta/dashboard y cuenta los documentos por confirmar', async ({ page }) => {
    const sim: Simulacion = { documentos: [], llamadas: [] }
    await simular(page, sim)
    await entrarComoAsesor(page)
    await expect(page.locator('[data-tarjeta="documentos"] [data-valor]')).toHaveText('4')
    expect(sim.llamadas).toContain('GET /ruta/dashboard')
    expect(sim.llamadas).not.toContain('GET /dashboard')
  })

  test('marcar un documento como recibido lo deja aprobado y ya no se puede reemplazar', async ({ page }) => {
    const sim: Simulacion = { documentos: [documento(1, 1, 'Acta ficticia.pdf', 'por_confirmar'), documento(2, 2, 'Curp ficticia.pdf', 'si')], llamadas: [] }
    await simular(page, sim)
    await entrarComoAsesor(page)
    await page.goto(`/clientes/${CLIENTE_ID}/archivos`)

    const fila = page.locator('tbody tr', { hasText: 'Acta ficticia.pdf' })
    await expect(page.locator('tbody tr', { hasText: 'Curp ficticia.pdf' }).locator('[data-accion="marcar-recibido"]')).toHaveCount(0)
    await fila.locator('[data-accion="marcar-recibido"]').click()
    await expect(fila).toContainText('Aprobado')
    await expect(fila.locator('[data-accion="marcar-recibido"]')).toHaveCount(0)
    expect(sim.llamadas.filter(l => l.endsWith('/recibido'))).toHaveLength(1)

    await page.locator('[data-accion="anadir"]').click()
    const opcion = page.locator('select[name="tipo_documento_id"] option', { hasText: 'CURP' })
    await expect(opcion).toBeDisabled()
    await expect(opcion).toContainText('ya recibido')
  })

  test('un 409 (cliente pausado) y un 403 se explican con un aviso claro', async ({ page }) => {
    let intento = 0
    const sim: Simulacion = {
      documentos: [documento(1, 1, 'Acta ficticia.pdf', 'por_confirmar')],
      llamadas: [],
      recibido: () => (++intento === 1 ? { status: 409, cuerpo: { message: 'Cliente pausado' } } : { status: 403, cuerpo: { message: 'Prohibido' } }),
    }
    await simular(page, sim)
    await entrarComoAsesor(page)
    await page.goto(`/clientes/${CLIENTE_ID}/archivos`)

    const boton = page.locator('tbody tr', { hasText: 'Acta ficticia.pdf' }).locator('[data-accion="marcar-recibido"]')
    await boton.click()
    await expect(page.locator('[data-error-recibido]')).toContainText('pausado')
    await boton.click()
    await expect(page.locator('[data-error-recibido]')).toContainText('asesor dueño')
    await expect(page.locator('tbody tr', { hasText: 'Acta ficticia.pdf' })).toContainText('Por confirmar')
  })

  test('Añadir documento no pide ni envía número de referencia, y la lista muestra el folio que devuelve el backend', async ({ page }) => {
    const sim: Simulacion = { documentos: [documento(1, 1, 'Acta ficticia.pdf', 'por_confirmar')], llamadas: [], cuerposSubida: [] }
    await simular(page, sim)
    await entrarComoAsesor(page)
    await page.goto(`/clientes/${CLIENTE_ID}/archivos`)

    await page.locator('[data-accion="anadir"]').click()
    await expect(page.locator('input[name="numero_referencia"]')).toHaveCount(0)
    await page.locator('select[name="tipo_documento_id"]').selectOption('3')
    await page.locator('input[name="archivo"]').setInputFiles({ name: 'Nuevo.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.4') })
    await page.locator('[data-accion="confirmar-subir"]').click()

    await expect(page.locator('tbody tr', { hasText: 'Nuevo.pdf' }).locator('[data-dato="folio"]')).toHaveText('26-12-001')
    expect(sim.cuerposSubida).toHaveLength(1)
    expect(sim.cuerposSubida![0]).not.toContain('numero_referencia')
    expect(sim.cuerposSubida![0]).toContain('tipo_documento_id')
  })

  test('Revisar documento muestra el folio como texto, no se puede editar y no se envía al guardar', async ({ page }) => {
    const doc = { ...documento(1, 1, 'Acta ficticia.pdf', 'por_confirmar'), numero_referencia: '26-10-001' }
    const sim: Simulacion = { documentos: [doc], llamadas: [], cuerposRevision: [] }
    await simular(page, sim)
    await entrarComoAsesor(page)
    await page.goto(`/clientes/${CLIENTE_ID}/archivos`)

    await expect(page.locator('tbody tr', { hasText: 'Acta ficticia.pdf' }).locator('[data-dato="folio"]')).toHaveText('26-10-001')
    await page.locator('[data-accion="revisar"]').first().click()
    await expect(page.locator('[data-dato="numero-referencia"]')).toHaveText('26-10-001')
    await expect(page.locator('input[name="numero_referencia"]')).toHaveCount(0)
    await page.locator('input[name="estatus"][value="si"]').check()
    await page.locator('[data-accion="guardar-revision"]').click()
    await expect.poll(() => sim.cuerposRevision!.length).toBe(1)
    expect(JSON.parse(sim.cuerposRevision![0]!)).toEqual({ estatus: 'si' })
  })
})
