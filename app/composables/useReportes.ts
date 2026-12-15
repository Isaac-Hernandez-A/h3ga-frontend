import type { PeriodoReporte, ReporteOperativo } from '~/types/reporte'

// Reporte operativo semanal, mensual o trimestral (Asesor y Supervisor). El backend limita el alcance por rol: el Asesor ve sus
// clientes y el Supervisor todos, con el desglose por asesor.
export function useReportes() {
  const api = useApi()
  const consulta = (periodo: PeriodoReporte, fecha: string) => `periodo=${periodo}&fecha=${fecha}`

  return {
    generar: (periodo: PeriodoReporte, fecha: string) => api.get<ReporteOperativo>('/ruta/reportes', { query: { periodo, fecha } }),
    // Mismo periodo y fecha que la vista. El nombre lo da el backend en Content-Disposition; si el navegador no lo recibe
    // (CORS), se arma aquí: Reporte-operativo-{periodo}-{desde}.pdf, con `desde` el inicio del periodo del reporte.
    descargarPdf: (periodo: PeriodoReporte, fecha: string, desde: string) => api.descargar(`/ruta/reportes/pdf?${consulta(periodo, fecha)}`, `Reporte-operativo-${periodo}-${desde}.pdf`),
  }
}
