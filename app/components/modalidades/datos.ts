import type { ClienteModalidad, DocumentoModalidad, ModalidadId, PerfilModalidad } from '~/types/modalidades'

export const nombresModalidad: Record<ModalidadId, string> = {
  m10: 'Modalidad 10', m40: 'Modalidad 40', m40r: 'Modalidad 40 retroactiva',
}
export const abreviaturasModalidad: Record<ModalidadId, string> = { m10: 'M10', m40: 'M40', m40r: 'M40R' }
export const tiposDocumento = ['Historial laboral IMSS', 'Constancia de semanas cotizadas', 'Comprobante de actividad independiente', 'Comprobante de pago', 'Baja del régimen obligatorio', 'Solicitud de reingreso', 'Identificación oficial', 'Otro']

export const clientesModalidades: ClienteModalidad[] = [
  { id: 'paco-castro', nombre: 'Paco Luis Castro Martínez', asesor: 'Joyce Mabel', ingreso: '2026-01-12', telefono: '998 444 929', correo: 'Castro@email.com', direccion: 'Calle Sur 12, CDMX', nacimiento: '1965-02-21', objetivo: 'Seguir generando semanas y mejorar su pensión.', modalidades: ['m10', 'm40r'], seguimiento: { m10: { estado: 'En proceso asesor', cita: '2026-10-24', salario: '875.90' }, m40r: { estado: 'En proceso cliente', cita: '', salario: '875.90' } } },
  { id: 'maria-rodriguez', nombre: 'María Elena Rodríguez Salas', asesor: 'Joyce Mabel', ingreso: '2026-01-12', telefono: '998 220 411', correo: 'maria@example.com', direccion: 'Av. Centro 18, CDMX', nacimiento: '1966-06-18', objetivo: 'Mejorar el monto de su pensión.', modalidades: ['m40', 'm40r'], seguimiento: { m40: { estado: 'Finalizado', cita: '2026-09-10', salario: '875.90' }, m40r: { estado: 'Finalizado', cita: '', salario: '875.90' } } },
  { id: 'hector-ramirez', nombre: 'Héctor Ramírez López', asesor: 'Joyce Mabel', ingreso: '2026-02-18', telefono: '998 350 219', correo: 'hector@example.com', direccion: 'Calle Norte 20, CDMX', nacimiento: '1964-05-17', objetivo: 'Conservar sus derechos.', modalidades: ['m10'], seguimiento: { m10: { estado: 'Por iniciar', cita: '2026-11-04', salario: '875.90' } } },
  { id: 'ana-garcia', nombre: 'Ana García Torres', asesor: 'Joyce Mabel', ingreso: '2026-03-05', telefono: '998 512 336', correo: 'ana@example.com', direccion: 'Av. Reforma 44, CDMX', nacimiento: '1962-08-09', objetivo: 'Aumentar su salario promedio.', modalidades: ['m40'], seguimiento: { m40: { estado: 'En proceso cliente', cita: '2026-11-11', salario: '875.90' } } },
  { id: 'luis-mendoza', nombre: 'Luis Mendoza Pérez', asesor: 'Joyce Mabel', ingreso: '2026-04-20', telefono: '998 510 900', correo: 'luis@example.com', direccion: 'Calle Reforma 6, CDMX', nacimiento: '1960-11-30', objetivo: 'Evaluar reingreso retroactivo.', modalidades: ['m40r'], seguimiento: { m40r: { estado: 'Cancelado', cita: '2026-10-09', salario: '875.90' } } },
  { id: 'rosa-vargas', nombre: 'Rosa Vargas Díaz', asesor: 'Joyce Mabel', ingreso: '2026-05-03', telefono: '998 781 455', correo: 'rosa@example.com', direccion: 'Calle Sur 8, CDMX', nacimiento: '1967-04-15', objetivo: 'Continuar cotizando.', modalidades: ['m10'], seguimiento: { m10: { estado: 'Por iniciar', cita: '2026-12-02', salario: '875.90' } } },
]

export const perfilVacio: PerfilModalidad = {
  afore: null, nss: null, curp: null, rfc: null, subdelegacion: null, ine: null,
  primerAltaImss: null, regimen: null, ultimaBajaLaboral: null, ultimoPatron: null,
  vencimientoConservacion: null, citaSubdelegacion: null,
  semanasRecuperar: null, semanasEfectivas: null, semanasReconocidas: null,
}

// Datos ficticios exclusivos del perfil de Modalidades. La ausencia se muestra como tal.
export const perfilesModalidades: Record<string, Partial<PerfilModalidad>> = {
  'paco-castro': {
    afore: 'Citibanamex', nss: '0189654321', curp: 'GOBR650221HDFMXXX',
    rfc: 'GOBR650221HDFMXXX', subdelegacion: 'Subdelegación 4 Sur',
    ine: 'GOBR650221HDFMXXX', primerAltaImss: '1988-03-15', regimen: 'Ley 73',
    ultimaBajaLaboral: '2024-08-05', ultimoPatron: 'Servicios del Centro',
    vencimientoConservacion: '2026-12-15', citaSubdelegacion: 'Subdelegación 4 Sur',
    semanasRecuperar: 41, semanasEfectivas: 1383, semanasReconocidas: 1416,
  },
  'maria-rodriguez': {
    afore: 'Profuturo', nss: '0189664322', primerAltaImss: '1990-04-10',
    regimen: 'Ley 73', semanasReconocidas: 1260,
  },
}

const plantillas: Record<ModalidadId, [string, string][]> = {
  m10: [['Historial laboral IMSS', 'IMSS'], ['Constancia de semanas cotizadas', 'Constancia'], ['Comprobante de actividad independiente', 'Comprobante'], ['Comprobantes de pago Modalidad 10', 'Comprobante']],
  m40: [['Historial laboral IMSS', 'IMSS'], ['Constancia de semanas cotizadas', 'Constancia'], ['Baja del régimen obligatorio', 'Régimen'], ['Comprobantes de pago Modalidad 40', 'Comprobante']],
  m40r: [['Historial laboral IMSS', 'IMSS'], ['Constancia de semanas cotizadas', 'Constancia'], ['Solicitud de reingreso', 'Solicitud'], ['Comprobantes de pago retroactivo', 'Comprobante']],
}

export function documentosIniciales(clienteId: string, modalidades: ModalidadId[]): DocumentoModalidad[] {
  return modalidades.flatMap(modalidad => plantillas[modalidad].map(([nombre, tipo], indice) => ({
    id: `${clienteId}-${modalidad}-${indice}`, clienteId, modalidad, nombre: nombre!, tipo: tipo!,
    fecha: `2026-10-${17 - indice * 2}`, referencia: indice === 0 ? 'REF-IMSS-1026' : '',
    observaciones: indice === 0 ? 'Confirmado en expediente' : '', confirmado: indice === 0,
  })))
}
