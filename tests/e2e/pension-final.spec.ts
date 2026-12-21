import { expect, test, type Page } from '@playwright/test'

// Pensión final con la API real del backend (contrato #136): las respuestas se simulan con rutas de Playwright,
// con datos ficticios, y se comprueba lo que la pantalla le pide y le muestra al asesor.
const BASE = '/api/gestion/proceso-final'
const CLIENTE_ID = '11111111-1111-4111-8111-111111111111'
const OTRO_ID = '22222222-2222-4222-8222-222222222222'
const ETAPA_SOLICITUD = 'aaaaaaaa-0011-4aaa-8aaa-aaaaaaaaaa11'

const estatus = [
  { id: 1, nombre: 'No aplica', categoria: 'no_aplica' },
  { id: 2, nombre: 'Por iniciar', categoria: 'pendiente' },
  { id: 3, nombre: 'En proceso cliente', categoria: 'en_proceso' },
  { id: 4, nombre: 'En proceso asesor', categoria: 'en_proceso' },
  { id: 5, nombre: 'En proceso Instituto', categoria: 'en_proceso' },
  { id: 6, nombre: 'Finalizado', categoria: 'completado' },
]

const pasos = [
  { id: 9, numero_paso: 8, nombre: 'IMSS-ISSSTE/doble pensión' },
  { id: 10, numero_paso: 9, nombre: 'Unificación AFORE/cuentas' },
  { id: 11, numero_paso: 10, nombre: 'SAR 92' },
  { id: 12, numero_paso: 11, nombre: 'Solicitud de pensión' },
  { id: 13, numero_paso: 12, nombre: 'Negativa de pensión/recuperación de recursos' },
  { id: 14, numero_paso: 13, nombre: 'Juicio/Jurisdicción' },
  { id: 15, numero_paso: 14, nombre: 'Cobranza Final' },
]

const documentoSubido = {
  id: 'dddddddd-0001-4ddd-8ddd-dddddddddddd',
  nombre_archivo_original: 'constancia.png',
  mime_type: 'image/png',
  fecha_carga: '2026-12-21T03:30:00.000Z',
  estatus: 'Recibido',
  tipo_documento_id: 1,
  numero_referencia: null,
  observaciones: null,
  subido_por: 'asesor-demo',
  tipo_documento: { id: 1, nombre: 'Identificación oficial' },
}

interface Estado {
  estatusId: number
  accion: string | null
  compromiso: string | null
  documentos: typeof documentoSubido[]
  patch: Record<string, unknown> | null
  llamadas: string[]
}

function etapa(paso: typeof pasos[number], estado: Estado) {
  const esSolicitud = paso.numero_paso === 11
  const estatusId = esSolicitud ? estado.estatusId : 2
  return {
    id: esSolicitud ? ETAPA_SOLICITUD : `aaaaaaaa-00${paso.numero_paso}-4aaa-8aaa-aaaaaaaaaa00`,
    cliente_id: CLIENTE_ID,
    estatus_id: estatusId,
    avance_porcentaje: estatusId === 6 ? 100 : 10,
    accion_a_realizar: esSolicitud ? estado.accion : null,
    fecha_compromiso: esSolicitud ? estado.compromiso : null,
    fecha_completada: null,
    reactivado_en: null,
    motivo_rechazo: null,
    actualizado_el: '2026-12-21T03:30:00.000Z',
    etapas_proceso: paso,
    estatus_tramite: estatus.find(e => e.id === estatusId),
    pension_final_datos_tramite: null,
    documentos: esSolicitud ? estado.documentos : [],
  }
}

async function simularApi(page: Page): Promise<Estado> {
  const estado: Estado = { estatusId: 2, accion: null, compromiso: null, documentos: [], patch: null, llamadas: [] }
  await page.route('**/api/auth/me', route => route.fulfill({ json: { id: 'asesor-demo', nombre: 'Asesor', apellido_paterno: 'Prueba', apellido_materno: null, correo_electronico: 'asesor@ejemplo.test', rol_id: 1, activo: true, roles: { nombre: 'asesor' } } }))
  await page.route('**/api/avisos?**', route => route.fulfill({ json: [] }))
  await page.route('**/api/catalogos/estatus', route => route.fulfill({ json: estatus }))
  await page.route('**/api/catalogos/tipos-documento', route => route.fulfill({ json: [{ id: 1, nombre: 'Identificación oficial' }] }))
  await page.route('**/api/catalogos/objetivos-especificos', route => route.fulfill({ json: [] }))
  await page.route('**/api/clientes/**', route => route.fulfill({ json: [] }))
  await page.route('**/api/gestion/documental/clientes/**', route => route.fulfill({ status: 404, json: { message: 'Sin datos institucionales' } }))
  await page.route('**/api/ruta/clientes/**', route => route.fulfill({
    json: { id: CLIENTE_ID, nombre: 'María', apellido_paterno: 'López', apellido_materno: 'Pech', telefono: '998 555 0101', correo_electronico: 'maria@ejemplo.test', domicilio: 'Calle 13 #103', fecha_nacimiento: '1964-11-05', fecha_ingreso: '2026-10-14', curp: 'AAAA800101HQRXXX01', nss: '00000000103' },
  }))
  await page.route(`**${BASE}/**`, (route) => {
    const request = route.request()
    const url = new URL(request.url())
    const path = url.pathname.slice(BASE.length)
    estado.llamadas.push(`${request.method()} ${path}${url.search}`)

    if (path === '/indicadores') return route.fulfill({ json: { etapas_por_iniciar: 6, etapas_en_proceso: 0, etapas_finalizadas: 0, etapas_restringidas: 0, etapas_con_acciones_vencidas: 0, clientes_con_compromisos_programados: 0 } })
    if (path === '/clientes' && request.method() === 'GET') {
      const q = url.searchParams.get('q')
      const fila = (id: string, nombre: string, ingreso: string, actualizado: string) => ({
        cliente_id: id, nombre, fases_activas: [], fecha_ingreso: ingreso, ultima_actualizacion: actualizado,
        estado: 'Pendiente', etapas_aplicables: 4, etapas_completadas: 0, avance_porcentaje: 10, proximo_compromiso: null,
      })
      const data = q ? [] : [
        // 03:30 UTC del 21 es la noche del 20 en Cancún: la fecha civil de la pantalla debe ser 20/12/2026.
        fila(CLIENTE_ID, 'María López Pech', '2026-10-14', '2026-12-21T03:30:00.000Z'),
        fila(OTRO_ID, 'Pedro Canul May', '2026-11-04', '2026-11-04T14:00:00.000Z'),
      ]
      return route.fulfill({ json: { data, pagination: { page: 1, limit: 12, total: data.length, totalPages: 1 } } })
    }
    if (path === `/clientes/${CLIENTE_ID}/compromisos`) return route.fulfill({ json: [] })
    if (path === `/clientes/${CLIENTE_ID}/cobranza-final`) return route.fulfill({ status: 404, json: { message: 'Sin información financiera' } })
    if (path === `/clientes/${CLIENTE_ID}/etapas/${ETAPA_SOLICITUD}` && request.method() === 'PATCH') {
      estado.patch = request.postDataJSON() as Record<string, unknown>
      const dto = estado.patch as { estatus_id?: number, accion_a_realizar?: string | null, fecha_compromiso?: string | null }
      if (dto.estatus_id === 1) return route.fulfill({ status: 400, json: { message: 'No aplica no es válido en Pensión final' } })
      if (dto.estatus_id) estado.estatusId = dto.estatus_id
      estado.accion = dto.accion_a_realizar ?? null
      estado.compromiso = dto.fecha_compromiso ?? null
      return route.fulfill({ json: etapa(pasos[3]!, estado) })
    }
    if (path === `/clientes/${CLIENTE_ID}`) {
      const etapas = pasos.map(p => etapa(p, estado))
      return route.fulfill({
        json: {
          id: CLIENTE_ID, nombre: 'María', apellido_paterno: 'López', apellido_materno: 'Pech',
          afore: { id: 3, nombre: 'Citibanamex' }, regimen_principal: { id: 1, nombre: 'IMSS' },
          // Solo IMSS-ISSSTE está asignada: AFORE y SAR 92 existen como etapas pero no se asignaron.
          fases_activas: [{ id: ETAPA_SOLICITUD, numero_paso: 8, nombre: pasos[0]!.nombre, estatus: estatus[1] }],
          etapas, etapas_tramite: etapas, compromisos: [],
        },
      })
    }
    if (path === '/documentos' && request.method() === 'POST') {
      estado.documentos = [documentoSubido]
      return route.fulfill({ status: 201, json: { ...documentoSubido, cliente_id: CLIENTE_ID, etapa_tramite_id: ETAPA_SOLICITUD } })
    }
    if (path === `/documentos/${documentoSubido.id}` && request.method() === 'DELETE') {
      estado.documentos = []
      return route.fulfill({ status: 204, body: '' })
    }
    return route.fulfill({ status: 404, json: { message: `Ruta inesperada en la prueba: ${request.method()} ${path}` } })
  })
  return estado
}

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    const exp = Math.floor(Date.now() / 1000) + 3600
    const token = `cabecera.${btoa(JSON.stringify({ exp })).replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', '')}.firma`
    sessionStorage.setItem('h3ga.sesion', JSON.stringify({ token, expiraEn: exp * 1000, usuario: { id: 'asesor-demo', nombre: 'Asesor', rol: 'asesor' } }))
  })
})

test('listado desde la API: fechas de Cancún, búsqueda y perfil del cliente', async ({ page }) => {
  test.setTimeout(90_000)
  const estado = await simularApi(page)
  await page.goto('/pension-final')
  await expect(page.getByRole('heading', { name: 'Pensión final', level: 1 })).toBeVisible({ timeout: 30_000 })
  await expect(page.getByRole('link', { name: 'Ver detalles' })).toHaveCount(2)
  const tarjeta = page.locator('.final-clientes > *').filter({ hasText: 'María López Pech' })
  await expect(tarjeta).toContainText('14/10/2026') // fecha civil de ingreso: no se desplaza
  await expect(tarjeta).toContainText('20/12/2026') // instante 2026-12-21T03:30Z en Cancún
  await expect(tarjeta).not.toContainText('21/12/2026')
  expect(estado.llamadas.some(l => l.startsWith('GET /clientes'))).toBe(true)

  await page.getByRole('textbox', { name: 'Buscar por asesor o cliente' }).fill('sin coincidencia')
  await expect(page.getByText('No hay clientes que coincidan')).toBeVisible()
  await page.getByRole('button', { name: 'Limpiar filtros' }).click()
  await expect(page.getByRole('link', { name: 'Ver detalles' })).toHaveCount(2)

  await page.getByRole('link', { name: 'Ver detalles' }).first().click()
  await expect(page.getByRole('heading', { name: 'Seguimiento de Proceso Final' })).toBeVisible()
  // El perfil lista solo las etapas asignadas: IMSS-ISSSTE sí; AFORE y SAR 92 no.
  const perfil = page.locator('p', { hasText: 'Etapas actuales' }).locator('..')
  await expect(perfil).toContainText('IMSS-ISSSTE/doble pensión')
  await expect(perfil).not.toContainText('Unificación AFORE/cuentas')
  await expect(perfil).not.toContainText('SAR 92')
})

test('seguimiento de la etapa: sin «No aplica», guarda por PATCH y sube y elimina documentos', async ({ page }) => {
  test.setTimeout(90_000)
  const estado = await simularApi(page)
  await page.goto(`/pension-final/${CLIENTE_ID}`)
  await expect(page.getByRole('heading', { name: 'Seguimiento de Proceso Final' })).toBeVisible({ timeout: 30_000 })
  await page.getByRole('tab', { name: 'Resolución de pensión' }).click()
  await expect(page.getByRole('heading', { name: 'Solicitud de Pensión' })).toBeVisible()

  const selector = page.locator('select').first()
  const opciones = await selector.locator('option').allTextContents()
  expect(opciones).toContain('En proceso asesor')
  expect(opciones).not.toContain('No aplica')

  await selector.selectOption({ label: 'En proceso asesor' })
  await page.locator('input[type="number"]').first().fill('40')
  await page.getByRole('textbox', { name: /Acción pendiente/i }).fill('Revisar la solicitud con el cliente')
  await page.getByRole('button', { name: 'Guardar cambios' }).first().click()
  await expect(page.getByText('Cambios guardados', { exact: true })).toBeVisible()
  await expect(page.getByText('Cambios guardados localmente')).toHaveCount(0)
  expect(estado.patch).toMatchObject({ estatus_id: 4, accion_a_realizar: 'Revisar la solicitud con el cliente', avance_porcentaje: 40 })
  expect(estado.llamadas).toContain(`PATCH /clientes/${CLIENTE_ID}/etapas/${ETAPA_SOLICITUD}`)

  await page.getByRole('button', { name: 'Subir archivo' }).first().click()
  const modal = page.getByRole('dialog', { name: 'Subir documentos' })
  await expect(modal).toBeVisible()
  await modal.getByRole('button', { name: 'Guardar cambios' }).click()
  await expect(modal.getByRole('alert')).toContainText('Selecciona un archivo')
  await modal.locator('input[type="file"]').setInputFiles({ name: 'constancia.png', mimeType: 'image/png', buffer: Buffer.from('imagen de prueba') })
  await modal.getByRole('button', { name: 'Guardar cambios' }).click()
  await expect(page.getByText('Documento subido', { exact: true })).toBeVisible()
  const fila = page.getByRole('row', { name: /constancia.png/ })
  await expect(fila).toBeVisible()
  await expect(fila).toContainText('20/12/2026') // fecha_carga es un instante: se muestra en Cancún

  await fila.getByRole('button', { name: 'Eliminar documento' }).click()
  await page.getByRole('dialog', { name: 'Eliminar documento' }).getByRole('button', { name: 'Eliminar', exact: true }).click()
  await expect(page.getByText('Documento eliminado', { exact: true })).toBeVisible()
  await expect(page.getByText('constancia.png')).toHaveCount(0)
})
