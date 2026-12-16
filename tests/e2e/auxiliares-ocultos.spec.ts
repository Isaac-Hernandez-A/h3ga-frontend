import { expect, test, type Page, type Route } from '@playwright/test'
import { CLIENTE, RESPUESTA_ETAPAS } from '../unit/expediente-datos'

// El Asesor no ve "Auxiliares autorizados" en el expediente: autoriza desde Gestión Auxiliar (/gestion-auxiliar). El
// Supervisor la sigue viendo, solo en lectura. El backend se simula con page.route; datos ficticios.
const ENCABEZADOS = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': 'GET,POST,PUT,PATCH,DELETE,OPTIONS' }
type Rol = 'asesor' | 'supervisor'

async function simular(page: Page, rol: Rol, llamadas: string[]) {
  await page.route('**/api/**', async (route: Route) => {
    const peticion = route.request()
    const ruta = new URL(peticion.url()).pathname.replace(/^\/api/, '')
    if (peticion.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: ENCABEZADOS })
    llamadas.push(`${peticion.method()} ${ruta}`)
    const json = (cuerpo: unknown, status = 200) => route.fulfill({ status, headers: ENCABEZADOS, contentType: 'application/json', body: JSON.stringify(cuerpo) })
    if (ruta === '/ruta/auth/login') return json({ access_token: 'token.de.prueba', expires_in: 28800, usuario: { id: '11111111-1111-4111-8111-111111111111', nombre: 'Usuario Ficticio', rol } })
    if (ruta === `/ruta/clientes/${CLIENTE.id}`) return json(CLIENTE)
    if (ruta === `/clientes/${CLIENTE.id}/etapas`) return json(RESPUESTA_ETAPAS)
    if (ruta === `/clientes/${CLIENTE.id}/auxiliares` || ruta === '/ruta/auxiliares') return json([])
    if (ruta === '/avisos' || ruta === '/agenda' || ruta.startsWith('/catalogos/') || ruta.endsWith('/documentos')) return json([])
    return json({ message: `sin simular: ${peticion.method()} ${ruta}` }, 404)
  })
}

async function abrirExpediente(page: Page, rol: Rol, llamadas: string[]) {
  await simular(page, rol, llamadas)
  await page.goto('/login')
  await page.getByPlaceholder('Ingresa tu correo').fill('usuario@ejemplo.test')
  await page.getByPlaceholder('Ingresa tu contraseña').fill('contrasena-ficticia')
  await page.getByRole('button', { name: 'Iniciar sesión' }).click()
  await expect(page).not.toHaveURL(/\/login/)
  await page.goto(`/clientes/${CLIENTE.id}`)
  await expect(page.locator('[data-perfil]')).toBeVisible()
}

test.setTimeout(120_000)

test.describe('Auxiliares autorizados en el expediente (backend simulado)', () => {
  test('el Asesor no ve la sección ni la pide al backend', async ({ page }) => {
    const llamadas: string[] = []
    await abrirExpediente(page, 'asesor', llamadas)
    await expect(page.locator('[data-auxiliares]')).toHaveCount(0)
    expect(llamadas.some(l => l.endsWith('/auxiliares'))).toBe(false)
  })

  test('el Supervisor la ve en solo lectura (sin autorizar ni cambiar el estado)', async ({ page }) => {
    await abrirExpediente(page, 'supervisor', [])
    await expect(page.locator('[data-auxiliares]')).toBeVisible()
    await expect(page.locator('[data-accion="autorizar-auxiliar"]')).toHaveCount(0)
    await expect(page.locator('[data-accion="alternar-auxiliar"]')).toHaveCount(0)
  })
})
