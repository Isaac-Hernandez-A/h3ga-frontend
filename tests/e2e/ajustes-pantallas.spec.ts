import { expect, test, type Page, type Route } from '@playwright/test'
import { CLIENTE, RESPUESTA_ETAPAS } from '../unit/expediente-datos'

// Ajustes de pantalla: agenda sin pestañas, campana que abre el aviso, Avisos de solo lectura para el Supervisor,
// "Avance por etapa" en Reportes y "Descargar PDF" directo del F0. El backend se simula con page.route (sin API ni
// credenciales). Datos ficticios.

const ENCABEZADOS = {
  'access-control-allow-origin': '*',
  'access-control-allow-headers': '*',
  'access-control-allow-methods': 'GET,POST,PUT,PATCH,DELETE,OPTIONS',
}
const ESTATUS = ['No aplica', 'Por iniciar', 'En proceso cliente', 'En proceso asesor', 'En proceso Instituto', 'Finalizado', 'Bloqueado', 'Cancelado', 'Detenido']
const NOMBRES = ['Diagnóstico inicial', 'Diagnóstico especializado', 'Corrección de datos personales', 'Unificación de NSS', 'Aclaración/recuperación de semanas']
const fila = (paso: number) => ({ numero_paso: paso, nombre: NOMBRES[paso]!, total: 3, por_estatus: Object.fromEntries(ESTATUS.map(e => [e, e === 'Por iniciar' ? 2 : e === 'Finalizado' ? 1 : 0])) })
const REPORTE = {
  periodo: 'semanal', desde: '2026-12-07', hasta: '2026-12-13', hoy: '2026-12-10', alcance: 'asesor',
  cartera: { estatus: ESTATUS, etapas: [0, 1, 2, 3, 4].map(fila) },
  finalizados: { total: 0, lista: [] }, vencimientos: { vencidos: 0, por_vencer: 0, lista: [] },
  rechazo: { tasa: 0, bloqueos: 0, etapas_con_cambios: 0, motivos: [] },
  clientes_nuevos: { total: 0, por_regimen: [] }, trazabilidad: { total: 0, lista: [] }, por_asesor: [],
}

const dia = (dias: number) => { const f = new Date(); f.setDate(f.getDate() + dias); return `${f.getFullYear()}-${String(f.getMonth() + 1).padStart(2, '0')}-${String(f.getDate()).padStart(2, '0')}` }
const evento = (id: string, dias: number, motivo: string, estatus: string) => ({ id, cliente_id: CLIENTE.id, asesor_id: 'a1', fecha: `${dia(dias)}T00:00:00.000Z`, hora: '10:00:00', motivo, estatus })
const EVENTOS = [evento('e1', 1, 'Cita de mañana', 'pendiente'), evento('e2', 0, 'Cita de hoy', 'pendiente'), evento('e3', -3, 'Cita vieja', 'pendiente')]
const aviso = (id: string, titulo: string, dias: number) => ({
  id, tipo: 'tramite', atendido: false, atendido_por: null, fecha_atencion: null, fecha_alerta: `${dia(dias - 2)}T06:00:00.000Z`,
  etapa_tramite_id: `et-${id}`, evento_id: null, cliente_id: CLIENTE.id, cliente_nombre: 'Cliente Ficticio', asesor_id: 'a1', asesor_nombre: 'Ana Pérez',
  titulo, descripcion: `Descripción de ${titulo}`, fecha_compromiso: `${dia(dias)}T00:00:00.000Z`, hora: null, numero_paso: 1, avance_porcentaje: 30, estatus_id: 4,
})
const AVISOS = [aviso('av-1', 'Primer aviso', 0), aviso('av-2', 'Segundo aviso', -1)]

async function simular(page: Page, rol: 'asesor' | 'supervisor', llamadas: string[] = []) {
  await page.route('http://localhost:3001/api/**', async (route: Route) => {
    const peticion = route.request()
    const url = new URL(peticion.url())
    const ruta = url.pathname.replace(/^\/api/, '')
    if (peticion.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: ENCABEZADOS })
    llamadas.push(`${peticion.method()} ${ruta}`)
    const json = (cuerpo: unknown, status = 200) => route.fulfill({ status, headers: ENCABEZADOS, contentType: 'application/json', body: JSON.stringify(cuerpo) })
    if (ruta === '/ruta/auth/login') return json({ access_token: 'token.de.prueba', expires_in: 28800, usuario: { id: '11111111-1111-4111-8111-111111111111', nombre: 'Usuario Ficticio', rol } })
    if (ruta === '/avisos') return json(AVISOS)
    if (ruta === '/agenda') return json(EVENTOS)
    if (ruta === '/ruta/clientes') return json([CLIENTE])
    if (ruta === `/ruta/clientes/${CLIENTE.id}`) return json(CLIENTE)
    if (ruta === `/clientes/${CLIENTE.id}/etapas`) return json(RESPUESTA_ETAPAS)
    if (ruta === `/clientes/${CLIENTE.id}/diagnostico-inicial/pdf`) return route.fulfill({ status: 200, headers: ENCABEZADOS, contentType: 'application/pdf', body: '%PDF-1.4' })
    if (ruta === '/ruta/reportes') return json(REPORTE)
    if (ruta.startsWith('/catalogos/')) return json([])
    return json({ message: `sin simular: ${peticion.method()} ${ruta}` }, 404)
  })
}

async function entrar(page: Page, destino: string) {
  await page.goto('/login')
  await page.getByPlaceholder('Ingresa tu correo').fill('usuario@ejemplo.test')
  await page.getByPlaceholder('Ingresa tu contraseña').fill('contrasena-ficticia')
  await page.getByRole('button', { name: 'Iniciar sesión' }).click()
  await expect(page).not.toHaveURL(/\/login/)
  await page.goto(destino)
}

test.describe('Ajustes de pantalla (backend simulado)', () => {
  test('agenda: sin pestañas; la vista inicial muestra lo próximo y "Limpiar filtros" toda la agenda', async ({ page }) => {
    await simular(page, 'asesor')
    await entrar(page, '/agenda')
    await expect(page.locator('[data-evento]')).toHaveCount(2)
    await expect(page.locator('[data-motivo]')).toHaveText(['Cita de hoy', 'Cita de mañana'])
    for (const texto of ['Próximas', 'Pendientes', 'Todas']) await expect(page.getByRole('tab', { name: texto })).toHaveCount(0)
    await page.locator('[data-accion="limpiar-filtros"]').click()
    await expect(page.locator('[data-evento]')).toHaveCount(3)
  })

  test('campana: sin botón "Atender"; elegir un aviso abre Avisos con ese aviso resaltado', async ({ page }) => {
    await simular(page, 'asesor')
    await entrar(page, '/')
    await page.locator('button[data-campana]').click()
    await expect(page.locator('[data-panel-campana]')).toBeVisible()
    await expect(page.getByRole('button', { name: /Atender/ })).toHaveCount(0)
    await page.locator('[data-aviso-campana] a', { hasText: 'Segundo aviso' }).click()
    await expect(page).toHaveURL(/\/avisos\?aviso=av-2$/)
    await expect(page.locator('[data-aviso-id="av-2"]')).toHaveAttribute('aria-current', 'true')
    await expect(page.locator('[data-detalle-titulo]')).toHaveText('Segundo aviso')
    await expect(page.locator('[data-accion="atender"]')).toBeVisible()
  })

  test('avisos: el Supervisor solo ve, sin "Marcar como atendido"', async ({ page }) => {
    await simular(page, 'supervisor')
    await entrar(page, '/avisos?aviso=av-1')
    await expect(page.locator('[data-detalle-titulo]')).toHaveText('Primer aviso')
    await expect(page.locator('[data-accion="atender"]')).toHaveCount(0)
    await expect(page.locator('[data-accion="ver-expediente"]')).toBeVisible()
  })

  test('reportes: "Avance por etapa" en barras por estatus, sin la dona', async ({ page }) => {
    await simular(page, 'supervisor')
    await entrar(page, '/reportes')
    const sec = page.locator('[data-seccion="cartera"]')
    await expect(sec.getByRole('heading', { name: 'Avance por etapa' })).toBeVisible()
    await expect(sec).toContainText('Cada cliente pasa por 5 etapas iniciales. Aquí ves cuántos clientes están en cada estatus por etapa.')
    await expect(sec.locator('[data-etapa-fila]')).toHaveCount(5)
    await expect(sec.locator('[data-etapa-fila]').first().getByRole('img')).toHaveAttribute('aria-label', 'Etapa 0, Diagnóstico inicial: 2 Por iniciar, 1 Finalizado')
    await expect(page.locator('[data-dona]')).toHaveCount(0)
  })

  test('F0: con la información completa baja el PDF directo', async ({ page }) => {
    const llamadas: string[] = []
    await simular(page, 'asesor', llamadas)
    await entrar(page, `/clientes/${CLIENTE.id}/f0`)
    const descarga = page.waitForEvent('download')
    await page.locator('[data-accion="descargar-pdf"]').click()
    await descarga
    expect(llamadas).toContain(`GET /clientes/${CLIENTE.id}/diagnostico-inicial/pdf`)
  })
})
