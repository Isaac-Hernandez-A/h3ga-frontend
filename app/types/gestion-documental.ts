// Modelo de presentación; no describe un contrato de API.
export interface ContactoDocumental {
  telefono: string | null
  correo: string | null
  whatsapp: string | null
}

export interface ClienteDocumental {
  id: string
  nombre: string | null
  asesor: string | null
  asesorId?: string | null
  aforeId?: number | null
  afore?: string | null
  fechaIngreso: string | null
  // Fecha civil "AAAA-MM-DD" para comparar sin depender del formato de presentación.
  fechaIngresoISO?: string | null
  // null = no se pudo consultar; [] = se consultó y no hay etapas vigentes.
  etapasActivas: string[] | null
  pasosActivos?: number[] | null
  contacto: ContactoDocumental
  documentosPendientes: number | null
}
