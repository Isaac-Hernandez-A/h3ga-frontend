import { expect, test, type Page, type Route } from '@playwright/test'

// Tanda 3b: Reportes en /ruta/reportes. El backend se simula con page.route (sin API ni credenciales). Datos ficticios.
// La simulación NO expone Content-Disposition por CORS, como pasa con el backend real: el nombre del PDF lo arma el frontend.

const ENCABEZADOS = {
  'access-control-allow-origin': '*',
  'access-control-allow-headers': '*',
  'access-control-allow-methods': 'GET,POST,PUT,PATCH,DELETE,OPTIONS',
}
const ESTATUS = ['No aplica', 'Por iniciar', 'En proceso cliente', 'En proceso asesor', 'En proceso Instituto', 'Finalizado', 'Bloqueado', 'Cancelado', 'Detenido']
const NOMBRES = ['Diagnóstico inicial', 'Diagnóstico especializado', 'Corrección de datos personales', 'Unificación de NSS', 'Aclaración/recuperación de semanas']
const fila = (paso: number) => ({ numero_paso: paso, nombre: NOMBRES[paso]!, total: 2, por_estatus: Object.fromEntries(ESTATUS.map(e => [e, e === 'Por iniciar' ? 2 : 0])) })

const reporte = (periodo: string) => ({
  periodo, desde: '2026-10-01', hasta: '2026-12-31', hoy: '2026-12-10', alcance: 'supervisor',
  cartera: { estatus: ESTATUS, etapas: [0, 1, 2, 3, 4].map(fila) },
  finalizados: { total: 0, lista: [] },
  vencimientos: { vencidos: 0, por_vencer: 0, lista: [] },
  rechazo: { tasa: 1.3333, bloqueos: 4, etapas_con_cambios: 3, motivos: [{ motivo: 'Falta un documento', total: 4 }] },
  clientes_nuevos: { total: 1, por_regimen: [{ regimen: 'IMSS', total: 1 }] },
  trazabilidad: { total: 1, lista: [{ cliente: 'Cliente Ficticio', numero_paso: 0, etapa: 'Diagnóstico inicial', estatus_anterior: null, estatus_nuevo: 'Por iniciar', fecha: '2026-12-01', asesor: 'Sin asesor' }] },
  por_asesor: [
    { asesor_id: 'a1', asesor: 'Ana Pérez', clientes: 2, avance_promedio: 44.5 },
    { asesor_id: null, asesor: 'Sin asesor', clientes: 3, avance_promedio: 0 },
  ],
})

async function simular(page: Page, opciones: { estado?: number, llamadas: string[] }) {
  await page.route('http://localhost:3001/api/**', async (route: Route) => {
    const peticion = route.request()
    const url = new URL(peticion.url())
    const ruta = url.pathname.replace(/^\/api/, '')
    if (peticion.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: ENCABEZADOS })
    opciones.llamadas.push(`${peticion.method()} ${ruta}${url.search}`)
    const json = (cuerpo: unknown, status = 200) => route.fulfill({ status, headers: ENCABEZADOS, contentType: 'application/json', body: JSON.stringify(cuerpo) })
    if (ruta === '/ruta/auth/login') return json({ access_token: 'token.de.prueba', expires_in: 28800, usuario: { id: '33333333-3333-4333-8333-333333333333', nombre: 'Sara Supervisora', rol: 'supervisor' } })
    if (ruta === '/ruta/reportes' || ruta === '/ruta/reportes/pdf') {
      if (opciones.estado) return json({ message: 'error' }, opciones.estado)
      if (ruta === '/ruta/reportes') return json(reporte(url.searchParams.get('periodo') ?? 'semanal'))
      return route.fulfill({ status: 200, headers: ENCABEZADOS, contentType: 'application/pdf', body: '%PDF-1.4' })
    }
    if (ruta === '/avisos' || ruta === '/agenda') return json([])
    return json({ message: `sin simular: ${peticion.method()} ${ruta}` }, 404)
  })
}

async function entrar(page: Page) {
  await page.goto('/login')
  await page.getByPlaceholder('Ingresa tu correo').fill('sara@ejemplo.test')
  await page.getByPlaceholder('Ingresa tu contraseña').fill('contrasena-ficticia')
  await page.getByRole('button', { name: 'Iniciar sesión' }).click()
  await expect(page).not.toHaveURL(/\/login/)
  await page.goto('/reportes')
}

test.describe('Tanda 3b: reportes (backend simulado)', () => {
  test('pide /ruta/reportes, muestra la tasa sin recortar y la fila "Sin asesor"', async ({ page }) => {
    const llamadas: string[] = []
    await simular(page, { llamadas })
    await entrar(page)
    await page.locator('select[name="periodo"]').selectOption('trimestral')
    await expect(page.locator('[data-seccion="rechazo"] [data-tasa]')).toHaveText('133.3%')
    expect(llamadas.some(l => l.startsWith('GET /ruta/reportes?periodo=trimestral&fecha='))).toBe(true)
    const filas = page.locator('[data-seccion="por-asesor"] [data-asesor-fila]')
    await expect(filas).toHaveCount(2)
    await expect(filas.nth(1)).toContainText('Sin asesor')
    await expect(page.locator('[data-seccion="trazabilidad"]')).toContainText('Cliente Ficticio')
  })

  test('el PDF se descarga con el nombre Reporte-operativo-{periodo}-{desde}.pdf aunque no llegue Content-Disposition', async ({ page }) => {
    const llamadas: string[] = []
    await simular(page, { llamadas })
    await entrar(page)
    await page.locator('select[name="periodo"]').selectOption('trimestral')
    await expect(page.locator('[data-seccion="rechazo"] [data-tasa]')).toHaveText('133.3%')
    const descarga = page.waitForEvent('download')
    await page.locator('[data-accion="exportar-pdf"]').click()
    expect((await descarga).suggestedFilename()).toBe('Reporte-operativo-trimestral-2026-10-01.pdf')
    expect(llamadas.some(l => l.startsWith('GET /ruta/reportes/pdf?periodo=trimestral&fecha='))).toBe(true)
  })

  test('un 403 explica que solo asesores y supervisores ven los reportes', async ({ page }) => {
    await simular(page, { estado: 403, llamadas: [] })
    await entrar(page)
    await expect(page.locator('[data-error-reporte]')).toContainText('Solo los asesores y supervisores')
  })

  test('un 400 explica que el periodo o la fecha no son válidos', async ({ page }) => {
    await simular(page, { estado: 400, llamadas: [] })
    await entrar(page)
    await expect(page.locator('[data-error-reporte]')).toContainText('El periodo o la fecha no son válidos')
  })
})
