// Genera docs/pruebas-resultados-frontend.md con el mismo formato del reporte del backend (suites y casos).
//
// Uso:
//   node scripts/reporte-pruebas.mjs                  corre Vitest (unitarias) y Playwright (extremo a extremo) y escribe el reporte
//   node scripts/reporte-pruebas.mjs --sin-e2e        solo Vitest; los casos CF-15 a CF-22 quedan como pendientes
//   node scripts/reporte-pruebas.mjs --vitest v.json --e2e p.json   usa resultados ya generados (no corre nada)
//   opciones: --salida docs/pruebas-resultados-frontend.md   --fecha AAAA-MM-DD
//
// Las pruebas de extremo a extremo necesitan la API real con la base de pruebas y estas variables de entorno:
//   E2E_SUPERVISOR_CORREO, E2E_SUPERVISOR_CONTRASENA (Supervisor inicial) y, si no es la de por omisión,
//   NUXT_PUBLIC_API_BASE. Sin ellas se omiten y el reporte lo dice.
import { spawnSync } from 'node:child_process'
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const RAIZ = resolve(dirname(fileURLToPath(import.meta.url)), '..')

// Los 22 casos de la especificación (sección 7), para que la tabla de casos esté completa aunque algo no se haya corrido.
export const CASOS = [
  ['CF-01', 'el login guarda token y usuario en sessionStorage y en el almacén'],
  ['CF-02', 'al vencer el token se cierra la sesión y se redirige a /login con mensaje'],
  ['CF-03', 'el composable agrega Authorization a cada petición'],
  ['CF-04', '401 limpia la sesión y redirige; 403 muestra aviso sin cerrar sesión'],
  ['CF-05', 'un 400 con arreglo de mensajes se convierte en errores por campo'],
  ['CF-06', 'el middleware redirige a /login sin sesión, y al inicio con rol no permitido'],
  ['CF-07', 'el menú muestra solo las entradas de cada rol'],
  ['CF-08', 'el formulario de login valida campos obligatorios y muestra el error genérico del 401'],
  ['CF-09', 'cambio de estatus: Bloqueado exige motivo; En proceso acepta de 20 a 90 y rechaza fuera de rango'],
  ['CF-10', 'el formulario de agenda exige cliente, fecha y tipo; el selector lista solo los clientes que devuelve la API'],
  ['CF-11', 'el contador de avisos refleja los pendientes y baja al atender'],
  ['CF-12', 'las pestañas del expediente dependen del rol y en etapas el Auxiliar no ve el cambio de estatus'],
  ['CF-13', 'la descarga de PDF envía el token y guarda el archivo con el nombre de la cabecera'],
  ['CF-14', 'la búsqueda local de clientes filtra por nombre y CURP'],
  ['CF-15', 'Asesor: entra, crea un cliente, abre el expediente, cambia el estatus de una etapa y ve el historial'],
  ['CF-16', 'Asesor: descarga el PDF del F0 y su contenido empieza con %PDF-'],
  ['CF-17', 'Asesor: agenda un evento y lo reagenda'],
  ['CF-18', 'Auxiliar: ve solo clientes autorizados, sube un documento, ve las etapas en solo lectura y no ve Reportes ni Usuarios'],
  ['CF-19', 'Supervisor: crea y desactiva un usuario y reasigna un cliente'],
  ['CF-20', 'Supervisor: genera el reporte semanal y descarga su PDF'],
  ['CF-21', 'aparece un aviso para un compromiso a 2 días y se atiende'],
  ['CF-22', 'una ruta sin permiso redirige; con token vencido se vuelve al login'],
]

function opciones(argv) {
  const o = {}
  for (let i = 0; i < argv.length; i++) {
    if (!argv[i].startsWith('--')) throw new Error(`Argumento desconocido: ${argv[i]}`)
    const nombre = argv[i].slice(2)
    if (nombre === 'sin-e2e') o[nombre] = true
    else if (argv[i + 1] === undefined) throw new Error(`Falta el valor de --${nombre}`)
    else o[nombre] = argv[++i]
  }
  return o
}

function fechaCancun() {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Cancun', year: 'numeric', month: '2-digit', day: '2-digit' }).format(new Date())
}

const resultadoDe = estado => (estado === 'passed' ? '✔ Pasa' : estado === 'failed' ? '✘ Falla' : '○ Pendiente')
const celda = texto => texto.replaceAll('|', '\\|').replace(/\s+/g, ' ').trim()
const nombreDeSuite = ruta => {
  const normal = ruta.replaceAll('\\', '/')
  const i = normal.lastIndexOf('/tests/')
  return i >= 0 ? normal.slice(i + 1) : normal
}
const claveCaso = id => Number(/^CF-(\d+)/.exec(id)[1])

// ---------- Resultados de Vitest (mismo formato que Jest) ----------
function pruebasDeVitest(resultados) {
  return (resultados?.testResults ?? []).map(s => ({
    suite: nombreDeSuite(s.name),
    tipo: 'Unitaria',
    segundos: Math.max(0, (s.endTime ?? 0) - (s.startTime ?? 0)) / 1000,
    pruebas: (s.assertionResults ?? []).map(p => ({ titulo: p.title, estado: p.status })),
  }))
}

// ---------- Resultados de Playwright (--reporter=json) ----------
function especificaciones(suite, acumulado = []) {
  for (const spec of suite.specs ?? []) acumulado.push({ archivo: spec.file ?? suite.file, spec })
  for (const hijo of suite.suites ?? []) especificaciones(hijo, acumulado)
  return acumulado
}
const estadoPlaywright = prueba => {
  if (prueba.status === 'expected' || prueba.status === 'flaky') return 'passed'
  if (prueba.status === 'unexpected') return 'failed'
  return 'skipped'
}
function pruebasDePlaywright(resultados) {
  const porArchivo = new Map()
  for (const raiz of resultados?.suites ?? []) {
    for (const { archivo, spec } of especificaciones(raiz)) {
      const nombre = nombreDeSuite(join('tests', 'e2e', archivo ?? raiz.file ?? 'e2e.spec.ts'))
      const grupo = porArchivo.get(nombre) ?? { suite: nombre, tipo: 'Extremo a extremo', segundos: 0, pruebas: [] }
      const prueba = spec.tests?.[0]
      const segundos = (prueba?.results ?? []).reduce((a, r) => a + (r.duration ?? 0), 0) / 1000
      grupo.segundos += segundos
      grupo.pruebas.push({ titulo: spec.title, estado: prueba ? estadoPlaywright(prueba) : 'skipped' })
      porArchivo.set(nombre, grupo)
    }
  }
  return [...porArchivo.values()]
}

export function generarReporte({ vitest, e2e, fecha, e2eOmitido, capturas = [] }) {
  const suites = [...pruebasDeVitest(vitest), ...pruebasDePlaywright(e2e)]
  const filas = suites
    .map(s => ({
      suite: s.suite,
      tipo: s.tipo,
      total: s.pruebas.length,
      pasan: s.pruebas.filter(p => p.estado === 'passed').length,
      fallan: s.pruebas.filter(p => p.estado === 'failed').length,
      segundos: s.segundos,
    }))
    .sort((a, b) => a.tipo.localeCompare(b.tipo) || a.suite.localeCompare(b.suite))
  const suma = campo => filas.reduce((acc, f) => acc + f[campo], 0)

  const casos = suites
    .flatMap(s => s.pruebas)
    .filter(p => /^CF-\d+/.test(p.titulo))
    .map((p) => {
      const [, id, descripcion] = /^(CF-\d+)\s*(.*)$/s.exec(p.titulo)
      return { id, descripcion, estado: p.estado }
    })
  // Casos de la especificación que no tuvieron ninguna prueba (por ejemplo, los de extremo a extremo omitidos).
  for (const [id, descripcion] of CASOS) {
    if (!casos.some(c => c.id === id)) casos.push({ id, descripcion, estado: 'pendiente' })
  }
  casos.sort((a, b) => claveCaso(a.id) - claveCaso(b.id) || a.descripcion.localeCompare(b.descripcion))

  const lineas = [
    '# Resultados de pruebas del frontend',
    '',
    `Generado el ${fecha} con \`node scripts/reporte-pruebas.mjs\` a partir de \`vitest\` (pruebas unitarias con la API simulada) y \`playwright\` (extremo a extremo con la API real y la base de pruebas, datos ficticios). No se edita a mano.`,
    '',
    e2eOmitido
      ? `> **Extremo a extremo no ejecutado:** ${e2eOmitido} Los casos CF-15 a CF-22 aparecen como pendientes.`
      : '> Extremo a extremo ejecutado contra la API real con la base de pruebas.',
    '',
    '## Resumen por suite',
    '',
    '| Suite | Tipo | Pruebas | Pasan | Fallan | Tiempo (s) |',
    '| ----- | ---- | ------- | ----- | ------ | ---------- |',
    ...filas.map(f => `| ${f.suite} | ${f.tipo} | ${f.total} | ${f.pasan} | ${f.fallan} | ${f.segundos.toFixed(2)} |`),
    `| **Total** | | **${suma('total')}** | **${suma('pasan')}** | **${suma('fallan')}** | **${suma('segundos').toFixed(2)}** |`,
    '',
    'Las pruebas pendientes (`skip`, `todo` u omitidas) cuentan en "Pruebas" pero no en "Pasan" ni "Fallan".',
    '',
    '## Casos CF',
    '',
    '| ID | Descripción | Resultado |',
    '| -- | ----------- | --------- |',
    ...casos.map(c => `| ${c.id} | ${celda(c.descripcion)} | ${resultadoDe(c.estado)} |`),
    '',
  ]
  if (capturas.length > 0) {
    lineas.push('## Capturas (datos ficticios)', '', 'Tomadas por Playwright en `docs/capturas/`.', '', '| Archivo |', '| ------- |', ...capturas.map(c => `| ${c} |`), '')
  }
  return lineas.join('\n')
}

// ---------- Ejecución ----------
function correr(argumentos, env = {}) {
  // pnpm es un .cmd en Windows: con shell funciona igual en todas las plataformas.
  const r = spawnSync('pnpm', argumentos, { cwd: RAIZ, shell: true, stdio: ['ignore', 'inherit', 'inherit'], env: { ...process.env, ...env } })
  return r.status ?? 1
}

function leerJson(ruta) {
  return existsSync(ruta) ? JSON.parse(readFileSync(ruta, 'utf8')) : null
}

function principal() {
  const o = opciones(process.argv.slice(2))
  const dir = mkdtempSync(join(tmpdir(), 'h3ga-pruebas-'))
  let codigo = 0
  try {
    let vitest
    if (o.vitest) {
      vitest = leerJson(resolve(o.vitest))
    }
    else {
      const salida = join(dir, 'vitest.json')
      codigo = Math.max(codigo, correr(['exec', 'vitest', 'run', '--reporter=json', `--outputFile=${salida}`]))
      vitest = leerJson(salida)
    }

    let e2e = null
    let e2eOmitido = null
    if (o.e2e) {
      e2e = leerJson(resolve(o.e2e))
    }
    else if (o['sin-e2e']) {
      e2eOmitido = 'se pidió con --sin-e2e.'
    }
    else if (!process.env.E2E_SUPERVISOR_CORREO || !process.env.E2E_SUPERVISOR_CONTRASENA) {
      e2eOmitido = 'faltan las variables E2E_SUPERVISOR_CORREO y E2E_SUPERVISOR_CONTRASENA (credenciales del Supervisor inicial de la base de pruebas).'
    }
    else {
      const salida = join(dir, 'e2e.json')
      codigo = Math.max(codigo, correr(['exec', 'playwright', 'test', '--reporter=json'], { PLAYWRIGHT_JSON_OUTPUT_NAME: salida }))
      e2e = leerJson(salida)
      if (!e2e) e2eOmitido = 'Playwright no produjo resultados (revisa que la API y el navegador estén disponibles).'
    }

    const carpeta = join(RAIZ, 'docs', 'capturas')
    const capturas = existsSync(carpeta) ? readdirSync(carpeta).filter(a => /\.(png|pdf)$/.test(a)).sort() : []
    const destino = resolve(o.salida ?? join(RAIZ, 'docs', 'pruebas-resultados-frontend.md'))
    writeFileSync(destino, generarReporte({ vitest, e2e, fecha: o.fecha ?? fechaCancun(), e2eOmitido, capturas }))
    console.log(`Reporte escrito en ${destino}`)
  }
  finally {
    rmSync(dir, { recursive: true, force: true })
  }
  process.exit(codigo)
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) principal()
