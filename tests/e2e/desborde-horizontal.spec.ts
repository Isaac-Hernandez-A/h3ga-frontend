import { expect, test, type Page, type Route } from '@playwright/test'
import { CLIENTE, RESPUESTA_ETAPAS } from '../unit/expediente-datos'

// Maquetación: ninguna pantalla principal debe desbordar horizontalmente (franja en blanco a la derecha y barra de
// desplazamiento horizontal). Se mide a anchos de escritorio y de tableta. El backend se simula con page.route
// (sin API ni credenciales). Datos ficticios.

const ENCABEZADOS = {
  'access-control-allow-origin': '*',
  'access-control-allow-headers': '*',
  'access-control-allow-methods': 'GET,POST,PUT,PATCH,DELETE,OPTIONS',
}
// El diseño es de escritorio y tableta; a 390 px (móvil) varias pantallas aún desbordan por la barra lateral, y queda fuera de esta prueba.
const ANCHOS = [1920, 1536, 1366, 1280, 768]
const PAGINAS = [
  { nombre: 'inicio', ruta: '/' },
  { nombre: 'clientes', ruta: '/clientes' },
  { nombre: 'expediente', ruta: `/clientes/${CLIENTE.id}` },
  { nombre: 'archivos', ruta: `/clientes/${CLIENTE.id}/archivos` },
  { nombre: 'agenda', ruta: '/agenda' },
  { nombre: 'avisos', ruta: '/avisos' },
  { nombre: 'reportes', ruta: '/reportes' },
  { nombre: 'usuarios', ruta: '/usuarios' },
]

const NOMBRES_ETAPAS = Array.from({ length: 16 }, (_, i) => `Etapa ${i}`)
const DASHBOARD = {
  fecha: '2026-12-09',
  resumen: { clientes_activos: 3, clientes_pensionados: 0, asesores_activos: null, acciones_proximas_mes: 0, documentos_por_confirmar: 4, documentos_con_observaciones: 0, clientes_avance_detenido: 0 },
  clientes_por_etapa: NOMBRES_ETAPAS.map((nombre, numero_paso) => ({ numero_paso, nombre, clientes: numero_paso === 1 ? 3 : 0 })),
  documentos_por_estatus: { si: 2, por_confirmar: 4, no: 0 },
  acciones_del_mes: [], total_acciones_del_mes: 0,
  documentos_pendientes: [], total_documentos_pendientes: 4,
  clientes_detenidos: [], carga_por_asesor: null, avance_por_cliente: [], total_avance_por_cliente: 0,
}
const ESTATUS = ['No aplica', 'Por iniciar', 'En proceso cliente', 'En proceso asesor', 'En proceso Instituto', 'Finalizado', 'Bloqueado', 'Cancelado', 'Detenido']
const REPORTE = {
  periodo: 'semanal', desde: '2026-12-07', hasta: '2026-12-13', hoy: '2026-12-10', alcance: 'supervisor',
  cartera: {
    estatus: ESTATUS,
    etapas: [0, 1, 2, 3, 4].map(paso => ({ numero_paso: paso, nombre: NOMBRES_ETAPAS[paso], total: 3, por_estatus: Object.fromEntries(ESTATUS.map(e => [e, e === 'Por iniciar' ? 2 : 0])) })),
  },
  finalizados: { total: 0, lista: [] }, vencimientos: { vencidos: 0, por_vencer: 0, lista: [] },
  rechazo: { tasa: 0, bloqueos: 0, etapas_con_cambios: 0, motivos: [] },
  clientes_nuevos: { total: 0, por_regimen: [] }, trazabilidad: { total: 0, lista: [] }, por_asesor: [],
}
const USUARIOS = [
  { id: '11111111-1111-4111-8111-111111111111', nombre: 'Ana Pérez', correo: 'ana@ejemplo.test', rol: 'asesor', rol_id: 1, tipo_asesor_id: 1, activo: true },
  { id: '22222222-2222-4222-8222-222222222222', nombre: 'Luis Gómez', correo: 'luis@ejemplo.test', rol: 'auxiliar', rol_id: 2, tipo_asesor_id: null, activo: true },
]
const documento = (n: number, tipo: number, nombre: string, estatus: string, observaciones: string | null = null) => ({
  id: `d${n}000000-0000-4000-8000-00000000000${n}`, cliente_id: CLIENTE.id, tipo_documento_id: tipo, archivo_path: `x/${n}`, nombre_archivo_original: nombre,
  mime_type: 'application/pdf', estatus, numero_referencia: null, fecha_carga: `2026-10-0${n}T15:00:00.000Z`, subido_por: CLIENTE.asesor_id, observaciones,
})
const DOCUMENTOS = [
  documento(1, 1, 'Acta de nacimiento del cliente ficticio con un nombre de archivo bastante largo para la prueba.pdf', 'por_confirmar'),
  documento(2, 2, 'curp_ficticia_con_un_nombre_sin_espacios_muy_largo_para_forzar_el_ancho_de_la_columna_1234567890.pdf', 'si'),
  documento(3, 3, 'INE.pdf', 'no', 'La imagen está borrosa y no se alcanza a leer el número de la credencial; pedir una nueva copia al cliente.'),
]

async function simular(page: Page) {
  await page.route('http://localhost:3001/api/**', async (route: Route) => {
    const peticion = route.request()
    const ruta = new URL(peticion.url()).pathname.replace(/^\/api/, '')
    if (peticion.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: ENCABEZADOS })
    const json = (cuerpo: unknown, status = 200) => route.fulfill({ status, headers: ENCABEZADOS, contentType: 'application/json', body: JSON.stringify(cuerpo) })
    if (ruta === '/ruta/auth/login') return json({ access_token: 'token.de.prueba', expires_in: 28800, usuario: { id: '11111111-1111-4111-8111-111111111111', nombre: 'Usuario Ficticio', rol: 'supervisor' } })
    if (ruta === '/ruta/dashboard') return json(DASHBOARD)
    if (ruta === '/ruta/clientes') return json([CLIENTE])
    if (ruta === `/ruta/clientes/${CLIENTE.id}`) return json(CLIENTE)
    if (ruta === `/clientes/${CLIENTE.id}/etapas`) return json(RESPUESTA_ETAPAS)
    if (ruta === `/clientes/${CLIENTE.id}/documentos`) return json(DOCUMENTOS)
    if (ruta === '/catalogos/tipos-documento') return json([{ id: 1, nombre: 'Acta de Nacimiento' }, { id: 2, nombre: 'CURP' }, { id: 3, nombre: 'INE' }])
    if (ruta === '/ruta/reportes') return json(REPORTE)
    if (ruta === '/ruta/usuarios') return json(USUARIOS)
    if (ruta === '/agenda' || ruta === '/avisos' || ruta.startsWith('/catalogos/') || ruta.startsWith('/ruta/catalogos/')) return json([])
    return json({ message: `sin simular: ${peticion.method()} ${ruta}` }, 404)
  })
}

// Lista los elementos cuyo borde derecho se pasa del viewport (el primer nivel que sobresale, con su ancestro más cercano con id/clase).
async function medir(page: Page) {
  return page.evaluate(() => {
    const raiz = document.documentElement
    const ancho = raiz.clientWidth
    const sobresalen: string[] = []
    for (const el of Array.from(document.body.querySelectorAll('*'))) {
      const r = el.getBoundingClientRect()
      if (r.width === 0 || r.right <= ancho + 1) continue
      // Se ignora lo que queda recortado por un ancestro con desplazamiento propio (tablas con overflow-x-auto).
      let recortado = false
      for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) {
        const o = getComputedStyle(p).overflowX
        if (o === 'auto' || o === 'scroll' || o === 'hidden' || o === 'clip') { recortado = true; break }
      }
      if (recortado || getComputedStyle(el).position === 'fixed') continue
      sobresalen.push(`${el.tagName.toLowerCase()}.${String(el.getAttribute('class') ?? '').split(/\s+/).slice(0, 6).join('.')} right=${Math.round(r.right)} w=${Math.round(r.width)}`)
    }
    return { scrollWidth: raiz.scrollWidth, clientWidth: ancho, sobresalen: sobresalen.slice(0, 12) }
  })
}

test.describe('Sin desborde horizontal (backend simulado)', () => {
  for (const ancho of ANCHOS) {
    test(`a ${ancho} px ninguna pantalla principal desborda`, async ({ page }) => {
      await page.setViewportSize({ width: ancho, height: 900 })
      await simular(page)
      await page.goto('/login')
      await page.getByPlaceholder('Ingresa tu correo').fill('usuario@ejemplo.test')
      await page.getByPlaceholder('Ingresa tu contraseña').fill('contrasena-ficticia')
      await page.getByRole('button', { name: 'Iniciar sesión' }).click()
      await expect(page).not.toHaveURL(/\/login/)

      const fallos: string[] = []
      for (const { nombre, ruta } of PAGINAS) {
        await page.goto(ruta)
        await page.waitForLoadState('networkidle')
        if (nombre === 'archivos') await expect(page.getByText('INE.pdf')).toBeVisible()
        const m = await medir(page)
        if (process.env.DIAG_DESBORDE) console.log(`${ancho}px ${nombre}: scrollWidth=${m.scrollWidth} clientWidth=${m.clientWidth}`, m.sobresalen)
        if (m.scrollWidth > m.clientWidth) fallos.push(`${nombre}: scrollWidth ${m.scrollWidth} > clientWidth ${m.clientWidth}; sobresalen: ${m.sobresalen.join(' | ')}`)
      }
      expect(fallos, `Páginas con desborde horizontal a ${ancho} px`).toEqual([])
    })
  }
})
