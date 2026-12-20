import type { FilaCartera, ModalidadesFinalizacion } from '~/types/reporte'

// Color de cada estatus en las gráficas del reporte (los nombres vienen de `cartera.estatus`).
export const COLOR_ESTATUS: Record<string, string> = {
  'No aplica': '#d4d4d4',
  'Por iniciar': '#a3a3a3',
  'En proceso cliente': '#4dc9d6',
  'En proceso asesor': '#55b0d4',
  'En proceso Instituto': '#043f43',
  'Finalizado': '#16a34a',
  'Bloqueado': '#e5a50a',
  'Cancelado': '#737373',
  'Detenido': '#e11d48',
}
// Color del número dentro de un tramo, para que se lea sobre el fondo del estatus.
const FONDOS_OSCUROS = new Set(['En proceso Instituto', 'Cancelado', 'Detenido'])
export const textoSobreEstatus = (nombre: string) => (FONDOS_OSCUROS.has(nombre) ? 'text-white' : 'text-neutral-900')
export const colorEstatus = (nombre: string) => COLOR_ESTATUS[nombre] ?? '#a3a3a3'

// Tramos de una barra de cartera: solo los estatus con clientes, en el orden del catálogo.
export function tramos(fila: FilaCartera, estatus: string[]) {
  return estatus.map(nombre => ({ nombre, valor: fila.por_estatus[nombre] ?? 0 })).filter(t => t.valor > 0)
}

// Suma de cada estatus en todas las etapas (para la leyenda de la gráfica), sin los que valen 0.
export function totalesPorEstatus(etapas: FilaCartera[], estatus: string[]) {
  return estatus
    .map(nombre => ({ nombre, valor: etapas.reduce((a, e) => a + (e.por_estatus[nombre] ?? 0), 0), color: colorEstatus(nombre) }))
    .filter(t => t.valor > 0)
}

// Bloque «Modalidades y finalización»: devuelve el bloque solo si trae una matriz usable. Un backend anterior no manda la
// clave (o la manda incompleta) y entonces la página no muestra la sección.
export function bloqueModalidades(reporte: { modalidades_finalizacion?: ModalidadesFinalizacion | null } | null | undefined): ModalidadesFinalizacion | null {
  const bloque = reporte?.modalidades_finalizacion
  if (!bloque || !Array.isArray(bloque.matriz?.etapas) || !Array.isArray(bloque.matriz?.estatus)) return null
  return {
    ...bloque,
    finalizados: bloque.finalizados ?? { total: 0, lista: [] },
    vencimientos: bloque.vencimientos ?? { vencidos: 0, por_vencer: 0, lista: [] },
    clientes_finalizados: bloque.clientes_finalizados ?? { total: 0, en_periodo: 0 },
  }
}

// Clientes con la etapa en ese estatus (0 si el estatus no viene en la fila).
export const celdaMatriz = (fila: FilaCartera, estatus: string) => fila.por_estatus[estatus] ?? 0

// Total de una columna de la matriz (un estatus en todos los pasos).
export const totalColumna = (filas: FilaCartera[], estatus: string) => filas.reduce((a, f) => a + celdaMatriz(f, estatus), 0)

// Total de etapas de toda la matriz.
export const totalMatriz = (filas: FilaCartera[]) => filas.reduce((a, f) => a + f.total, 0)

// Etapas con seguimiento real: todas menos las que están en «No aplica» (una modalidad ya retirada, por ejemplo). Si es 0 la
// matriz se muestra como "Sin registros".
export const totalConSeguimiento = (filas: FilaCartera[]) => filas.reduce((a, f) => a + f.total - celdaMatriz(f, 'No aplica'), 0)

// El backend manda máximo 10 filas por lista; si el total es mayor se avisa ("Se muestran 10 de 27"). null si la lista está completa.
export const textoMostrando = (mostradas: number, total: number) => (total > mostradas ? `Se muestran ${mostradas} de ${total}` : null)

// 0.25 -> "25%"
export const porcentaje = (fraccion: number) => `${Math.round(fraccion * 1000) / 10}%`
// 44.5 -> "44.5%", 20 -> "20%"
export const porcentajeDe = (valor: number) => `${Math.round(valor * 10) / 10}%`

// Mensaje en español para un error de GET /ruta/reportes (o de su PDF). `null`: sin conexión, que useApi ya avisó.
export function mensajeErrorReporte(status: number): string | null {
  if (status === 0) return null
  if (status === 400) return 'El periodo o la fecha no son válidos. Elige un periodo semanal, mensual o trimestral y una fecha completa.'
  if (status === 401) return 'Tu sesión ya no es válida. Inicia sesión de nuevo.'
  if (status === 403) return 'Solo los asesores y supervisores pueden consultar los reportes.'
  return 'No se pudo cargar el reporte.'
}
