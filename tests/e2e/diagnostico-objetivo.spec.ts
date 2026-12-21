import { expect, test } from '@playwright/test'
import type { Page } from '@playwright/test'
import { CLIENTE, RESPUESTA_ETAPAS } from '../unit/expediente-datos'

// Datos ficticios; la API va simulada. Cubre el paso 3 del Diagnóstico inicial con «Objetivo del cliente» vacío.
const OBJETIVOS = ['Corrección de datos personales', 'Modalidad 10', 'Modalidad 40'].map((nombre, i) => ({ id: i + 1, nombre }))

async function simular(page: Page, opciones: { patch400?: boolean } = {}) {
  const exp = Math.floor(Date.now() / 1000) + 3600
  const token = `cabecera.${Buffer.from(JSON.stringify({ exp })).toString('base64url')}.firma`
  await page.addInitScript(([t, e]) => {
    sessionStorage.setItem('h3ga.sesion', JSON.stringify({ token: t, expiraEn: Number(e) * 1000, usuario: { id: 'usuario-e2e', nombre: 'Asesor', rol: 'asesor' } }))
  }, [token, String(exp)])
  const peticiones: string[] = []
  await page.route('**/api/**', async (route) => {
    const { pathname } = new URL(route.request().url())
    const metodo = route.request().method()
    const ruta = pathname.replace(/^\/api/, '')
    const json = (body: unknown, status = 200) => route.fulfill({ status, json: body })
    if (metodo !== 'GET') peticiones.push(`${metodo} ${ruta}`)
    if (ruta === '/ruta/clientes/' + CLIENTE.id) {
      if (metodo === 'PATCH') {
        return opciones.patch400
          ? json({ statusCode: 400, message: ['objetivo_cliente must be one of the following values: pensionarse_asap, mejorar_monto_pension, negativa_pension'], error: 'Bad Request' }, 400)
          : json({ ...CLIENTE, objetivo_cliente: 'pensionarse_asap' })
      }
      return json({ ...CLIENTE, objetivo_cliente: '' })
    }
    if (ruta === `/clientes/${CLIENTE.id}/etapas`) return json(RESPUESTA_ETAPAS)
    if (ruta === '/catalogos/objetivos-especificos') return json(OBJETIVOS)
    if (ruta.endsWith('/modalidades')) return json(metodo === 'GET' ? { modalidades: [] } : {})
    if (ruta.endsWith('/objetivos-especificos')) return json(metodo === 'GET' ? [] : {})
    if (ruta.startsWith('/catalogos/') || ruta === '/agenda' || ruta === '/avisos' || ruta.endsWith('/documentos') || ruta.endsWith('/correcciones')) return json([])
    return json({ message: 'Ruta sin simular' }, 404)
  })
  return peticiones
}

test('paso 3 con objetivo vacío: avisa en español, no envía nada y da el foco al selector', async ({ page }) => {
  const peticiones = await simular(page)
  await page.goto(`/clientes/${CLIENTE.id}/f0?paso=3`)
  const selector = page.locator('select[name="objetivo_cliente"]')
  // El primer arranque del servidor de desarrollo compila la página: se da más margen a la primera espera.
  await expect(selector).toBeVisible({ timeout: 45_000 })

  await page.locator('button[data-accion="continuar"]').click()

  await expect(page.getByText('Selecciona el objetivo del cliente para continuar.')).toBeVisible()
  await expect(selector).toHaveAttribute('aria-invalid', 'true')
  await expect(selector).toHaveAttribute('aria-describedby', 'objetivo-cliente-error')
  await expect(selector).toBeFocused()
  await expect(page.getByText(/must be one of|objetivo_cliente|estado guardado/)).toHaveCount(0)
  expect(peticiones).toEqual([])

  await selector.selectOption('pensionarse_asap')
  await expect(page.getByText('Selecciona el objetivo del cliente para continuar.')).toHaveCount(0)
})

test('un 400 del backend se muestra traducido, sin texto en inglés', async ({ page }) => {
  await simular(page, { patch400: true })
  await page.goto(`/clientes/${CLIENTE.id}/f0?paso=3`)
  await expect(page.locator('select[name="objetivo_cliente"]')).toBeVisible({ timeout: 45_000 })
  await page.locator('select[name="objetivo_cliente"]').selectOption('pensionarse_asap')
  await page.locator('button[data-accion="continuar"]').click()
  await expect(page.getByRole('alert').filter({ hasText: 'Selecciona el objetivo del cliente para continuar.' })).toBeVisible()
  await expect(page.getByText(/must be one of|objetivo_cliente/)).toHaveCount(0)
})
