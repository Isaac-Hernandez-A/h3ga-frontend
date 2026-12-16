import type { AlertaFinal, ClienteFinal, DocumentoFinal, FaseFinal, FaseId } from '~/types/pension-final'

// Datos simulados de las referencias de docs/02-modulos/proceso-final.
const documentos: DocumentoFinal[] = [
  { id: 'historial', nombre: 'Historial laboral IMSS', creado: '17/10/2026', tipo: 'IMSS' },
  { id: 'constancia', nombre: 'Constancia de semanas cotizadas', creado: '15/10/2026', tipo: 'Constancia' },
  { id: 'solicitud', nombre: 'Solicitud de reingreso', creado: '13/10/2026', tipo: 'Solicitud' },
  { id: 'comprobante', nombre: 'Comprobantes de pago retroactivo', creado: '11/10/2026', tipo: 'Comprobante' },
]

const faseBase: FaseFinal[] = [
  { id: 'imss', nombre: 'IMSS–ISSSTE', descripcion: 'Revisión de historial', estado: 'Finalizado', accion: 'Integrar historial laboral IMSS–ISSSTE', compromiso: '20/10/2026', documentos },
  { id: 'afore', nombre: 'Unificación de afore', descripcion: 'Consolidación de cuentas individuales', estado: 'Proceso asesor', accion: 'Integrar historial laboral IMSS–ISSSTE', compromiso: '20/10/2026', documentos },
  { id: 'sar92', nombre: 'SAR 92', descripcion: 'Recuperación de recursos del SAR 92', estado: 'En proceso cliente', accion: 'Integrar historial laboral IMSS–ISSSTE', compromiso: '20/10/2026', documentos },
  { id: 'solicitud', nombre: 'Solicitud de Pensión', descripcion: 'Trámite formal ante la institución', estado: 'Finalizado', accion: 'Solicitud presentada', compromiso: '20/10/2026', documentos },
  { id: 'negativa', nombre: 'Negativa de Pensión', descripcion: 'Seguimiento de negativa de pensión', estado: 'Por iniciar', accion: '', compromiso: '', documentos: [] },
  { id: 'juicio', nombre: 'Juicio Final', descripcion: 'Seguimiento de juicio final', estado: 'Por iniciar', accion: '', compromiso: '', documentos: [] },
]

const combinaciones: FaseId[][] = [
  ['imss', 'afore'], ['imss', 'afore'], ['imss', 'sar92'], ['imss', 'sar92'],
  ['imss', 'sar92'], ['imss', 'sar92'], ['imss', 'sar92'], ['imss', 'afore'],
]

export const clientesFinalMock: ClienteFinal[] = combinaciones.map((fasesActivas, i) => ({
  id: `muestra-${i + 1}`,
  nombre: 'Paco Luis Castro Martinez',
  asesor: 'Joyce Mabel',
  ingreso: '01/10/2026',
  actualizado: i < 2 ? '08/11/2026' : '23/12/2026',
  estado: i === 5 || i === 7 ? 'Cancelado' : i === 6 ? 'Por iniciar' : 'Finalizado',
  fasesActivas,
  telefono: '998 444 929',
  correo: 'Castro@email.com',
  direccion: 'Calle Sur 12, CDMX',
  nacimiento: '21/02/1965',
  objetivo: 'Seguir generando semanas y mejorar su pensión.',
  etapasActuales: [{ nombre: 'Modalidad 40', estado: 'En proceso' }, { nombre: 'Modalidad 40 R', estado: 'Por iniciar' }],
  afores: '0189654321',
  nss: '0189654321',
  curp: 'GOBR650221HDFMXXX',
  rfc: 'GOBR650221HDFMXXX',
  subdelegacion: 'Subdelegación 4 Sur',
  identificacion: 'GOBR650221HDFMXXX',
  fases: faseBase.map(f => ({ ...f, documentos: f.documentos.map(d => ({ ...d })) })),
}))

export const alertasFinalMock: AlertaFinal[] = [
  { id: 'unificacion', titulo: 'Seguimiento de unificación (4 día/s)', fecha: '24/10/2026' },
  { id: 'poder', titulo: 'Firma de poder notarial (20 día/s)', fecha: '24/10/2026' },
  { id: 'derechos', titulo: 'La conservación de derechos (54 día/s)', fecha: '15/12/2026' },
]

export const etapasFinal = ['Por iniciar', 'En proceso cliente', 'Proceso asesor', 'Proceso instituto', 'Finalizado'] as const
export const tiposDocumentoFinal = ['IMSS', 'Constancia', 'Solicitud', 'Comprobante', 'Constancia IMSS']
export const indicadoresFinalMock = [
  { label: 'Clientes con cita programada', valor: 7, icono: 'i-lucide-users-round', tono: 'bg-neutral-200' },
  { label: 'Acciones vencidas', valor: 3, icono: 'i-lucide-clock-3', tono: 'bg-amber-100' },
  { label: 'Por iniciar', valor: 9, icono: 'i-lucide-chart-no-axes-column', tono: 'bg-sky-100' },
  { label: 'Fases finalizadas', valor: 5, icono: 'i-lucide-check', tono: 'bg-green-100' },
  { label: 'Bloqueadas o restringidas', valor: 2, icono: 'i-lucide-triangle-alert', tono: 'bg-red-100' },
]
