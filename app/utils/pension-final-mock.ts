import type {
  AlertaFinal,
  ClienteFinal,
  DocumentoFinal,
  FaseFinal,
  FaseId,
} from "~/types/pension-final";

// Datos simulados de las referencias de docs/02-modulos/proceso-final.
const documentos: DocumentoFinal[] = [
  {
    id: "historial",
    nombre: "Historial laboral IMSS",
    creado: "17/10/2026",
    tipo: "IMSS",
  },
  {
    id: "constancia",
    nombre: "Constancia de semanas cotizadas",
    creado: "15/10/2026",
    tipo: "Constancia",
  },
  {
    id: "solicitud",
    nombre: "Solicitud de reingreso",
    creado: "13/10/2026",
    tipo: "Solicitud",
  },
  {
    id: "comprobante",
    nombre: "Comprobantes de pago retroactivo",
    creado: "11/10/2026",
    tipo: "Comprobante",
  },
];

const documentosNegativa: DocumentoFinal[] = [
  {
    id: "neg-oficio",
    nombre: "Oficio de negativa de pensión",
    creado: "22/10/2026",
    tipo: "IMSS",
  },
  {
    id: "neg-acuse",
    nombre: "Acuse de notificación de negativa",
    creado: "22/10/2026",
    tipo: "Constancia",
  },
  {
    id: "neg-analisis",
    nombre: "Análisis de motivos de negativa",
    creado: "24/10/2026",
    tipo: "Solicitud",
  },
];

const documentosJuicio: DocumentoFinal[] = [
  {
    id: "jui-demanda",
    nombre: "Borrador de demanda",
    creado: "05/11/2026",
    tipo: "Solicitud",
  },
  {
    id: "jui-expediente",
    nombre: "Expediente integrado para juicio",
    creado: "07/11/2026",
    tipo: "Constancia",
  },
];

const faseBase: FaseFinal[] = [
  {
    id: "imss",
    nombre: "IMSS-ISSSTE",
    descripcion: "Revisión de historial",
    estado: "Finalizado",
    accion: "Integrar historial laboral IMSS-ISSSTE",
    compromiso: "20/10/2026",
    documentos,
  },
  {
    id: "afore",
    nombre: "Unificación de afore",
    descripcion: "Consolidación de cuentas individuales",
    estado: "Proceso asesor",
    accion: "Integrar historial laboral IMSS-ISSSTE",
    compromiso: "20/10/2026",
    documentos,
  },
  {
    id: "sar92",
    nombre: "SAR 92",
    descripcion: "Recuperación de recursos del SAR 92",
    estado: "En proceso cliente",
    accion: "Integrar historial laboral IMSS-ISSSTE",
    compromiso: "20/10/2026",
    documentos,
  },
  {
    id: "solicitud",
    nombre: "Solicitud de Pensión",
    descripcion: "Trámite formal ante la institución",
    estado: "Finalizado",
    accion: "Solicitud presentada",
    compromiso: "20/10/2026",
    documentos,
  },
  {
    id: "negativa",
    nombre: "Negativa de Pensión",
    descripcion:
      "Seguimiento de la respuesta negativa de la institución y definición de la ruta a seguir",
    estado: "Proceso asesor",
    accion: "Revisar oficio de negativa y definir estrategia",
    compromiso: "30/10/2026",
    documentos: documentosNegativa,
  },
  {
    id: "juicio",
    nombre: "Juicio Final",
    descripcion:
      "Seguimiento del juicio para la resolución del caso de pensión",
    estado: "Por iniciar",
    accion: "Integrar expediente para demanda",
    compromiso: "15/11/2026",
    documentos: documentosJuicio,
  },
];

const combinaciones: FaseId[][] = [
  ["imss", "afore"],
  ["imss", "afore"],
  ["imss", "sar92"],
  ["imss", "sar92"],
  ["imss", "sar92"],
  ["imss", "sar92"],
  ["imss", "sar92"],
  ["imss", "afore"],
];

export const clientesFinalMock: ClienteFinal[] = combinaciones.map(
  (fasesActivas, i) => ({
    id: `muestra-${i + 1}`,
    nombre: "Paco Luis Castro Martinez",
    asesor: "Joyce Mabel",
    ingreso: "01/10/2026",
    actualizado: i < 2 ? "08/11/2026" : "23/12/2026",
    estado:
      i === 5 || i === 7 ? "Cancelado" : i === 6 ? "Por iniciar" : "Finalizado",
    fasesActivas,
    telefono: "998 444 929",
    correo: "Castro@email.com",
    direccion: "Calle Sur 12, CDMX",
    nacimiento: "21/02/1965",
    objetivo: "Seguir generando semanas y mejorar su pensión.",
    etapasActuales: [
      {
        numero_paso: 7,
        nombre: "Modalidades",
        estado: "Finalizado",
      },
      {
        numero_paso: 8,
        nombre: "IMSS–ISSSTE",
        estado: "En proceso cliente",
      },
      {
        numero_paso: 9,
        nombre: "Unificación de AFORE",
        estado: "Proceso asesor",
      },
      {
        numero_paso: 11,
        nombre: "Solicitud de Pensión",
        estado: "Por iniciar",
      },
    ],
    afores: "0189654321",
    nss: "0189654321",
    curp: "GOBR650221HDFMXXX",
    rfc: "GOBR650221HDFMXXX",
    subdelegacion: "Subdelegación 4 Sur",
    identificacion: "GOBR650221HDFMXXX",
    fases: faseBase.map((f) => ({
      ...f,
      documentos: f.documentos.map((d) => ({ ...d })),
    })),
  }),
);

export const alertasFinalMock: AlertaFinal[] = [
  {
    id: "unificacion",
    titulo: "Seguimiento de unificación (4 día/s)",
    fecha: "24/10/2026",
  },
  {
    id: "poder",
    titulo: "Firma de poder notarial (20 día/s)",
    fecha: "24/10/2026",
  },
  {
    id: "derechos",
    titulo: "La conservación de derechos (54 día/s)",
    fecha: "15/12/2026",
  },
];

export const etapasFinal = [
  "Por iniciar",
  "En proceso cliente",
  "Proceso asesor",
  "Proceso instituto",
  "Finalizado",
] as const;
export const tiposDocumentoFinal = [
  "IMSS",
  "Constancia",
  "Solicitud",
  "Comprobante",
  "Constancia IMSS",
];
export const indicadoresFinalMock = [
  {
    label: "Clientes con cita programada",
    valor: 7,
    icono: "i-lucide-users-round",
    tono: "bg-neutral-200",
  },
  {
    label: "Acciones vencidas",
    valor: 3,
    icono: "i-lucide-clock-3",
    tono: "bg-amber-100",
  },
  {
    label: "Por iniciar",
    valor: 9,
    icono: "i-lucide-chart-no-axes-column",
    tono: "bg-sky-100",
  },
  {
    label: "Fases finalizadas",
    valor: 5,
    icono: "i-lucide-check",
    tono: "bg-green-100",
  },
  {
    label: "Bloqueadas o restringidas",
    valor: 2,
    icono: "i-lucide-triangle-alert",
    tono: "bg-red-100",
  },
];

// Datos simulados para Cobranza Final (solo lectura). Estructura alineada al endpoint futuro
// GET /gestion/proceso-final/clientes/:clienteId/cobranza-final
export const cobranzaFinalMockPorCliente: Record<
  string,
  import("~/types/pension-final").CobranzaFinalMock
> = {
  "muestra-1": {
    etapa: "Cobranza Final",
    identificacion_cobranza_final: {
      cliente_id: "muestra-1",
      nombre_cliente: "Paco Luis Castro Martinez",
    },
    alcance:
      "Información financiera general del cliente asociada al proceso de cobranza.",
    limitacion:
      "Pensión Final consulta y presenta esta información; no registra ni valida pagos.",
    limitaciones: [
      "La información es de solo lectura.",
      "Solo los pagos validados se contabilizan en el total pagado confirmado.",
    ],
    resumen_financiero: {
      total_contratado: 48000,
      total_pagado: 36000,
      saldo_pendiente: 12000,
      porcentaje_cobranza: 75,
      estado_financiero: "Con saldo pendiente",
      ultimo_pago: "15/11/2026",
      numero_contratos: 2,
      numero_contratos_con_total_definido: 2,
      numero_contratos_sin_total_definido: 0,
      numero_pagos: 4,
      numero_pagos_contabilizados: 3,
    },
    contratos: [
      {
        id: "ct-1-1",
        folio: "CTR-2026-0142",
        servicio: "Gestión de pensión IMSS",
        estado: "En cobranza",
        fecha_contrato: "10/02/2026",
        fecha_estimada_termino: "30/12/2026",
        importe_contratado: 30000,
        total_pagado: 22500,
        saldo_pendiente: 7500,
        porcentaje_cobranza: 75,
        tiene_sobrepago: false,
        monto_contratado_evaluable: true,
      },
      {
        id: "ct-1-2",
        folio: "CTR-2026-0198",
        servicio: "Regularización de semanas",
        estado: "Activo",
        fecha_contrato: "05/05/2026",
        fecha_estimada_termino: "15/01/2027",
        importe_contratado: 18000,
        total_pagado: 13500,
        saldo_pendiente: 4500,
        porcentaje_cobranza: 75,
        tiene_sobrepago: false,
        monto_contratado_evaluable: true,
      },
    ],
    pagos: [
      {
        id: "pg-1-1",
        fecha_pago: "15/11/2026",
        contrato_folio: "CTR-2026-0142",
        monto: 7500,
        forma_pago: "Transferencia",
        referencia: "TRF-88421",
        folio_recibo: "REC-1021",
        estado: "Validado",
        contabiliza_para_cobranza: true,
      },
      {
        id: "pg-1-2",
        fecha_pago: "01/10/2026",
        contrato_folio: "CTR-2026-0142",
        monto: 7500,
        forma_pago: "Efectivo",
        referencia: "EFE-0012",
        folio_recibo: "REC-0988",
        estado: "Validado",
        contabiliza_para_cobranza: true,
      },
      {
        id: "pg-1-3",
        fecha_pago: "20/09/2026",
        contrato_folio: "CTR-2026-0198",
        monto: 13500,
        forma_pago: "Transferencia",
        referencia: "TRF-77109",
        folio_recibo: "REC-0940",
        estado: "Validado",
        contabiliza_para_cobranza: true,
      },
      {
        id: "pg-1-4",
        fecha_pago: "28/11/2026",
        contrato_folio: "CTR-2026-0142",
        monto: 7500,
        forma_pago: "Depósito",
        referencia: "DEP-3321",
        folio_recibo: "REC-1035",
        estado: "Pendiente de revisión financiera",
        contabiliza_para_cobranza: false,
      },
    ],
    reglas_calculo: {
      solo_pagos_validados: true,
      porcentaje_base: "total_pagado_confirmado / total_contratado",
      manejo_sobrepago:
        "Se muestra como estado especial; no se ajusta automáticamente.",
    },
  },
  "muestra-2": {
    etapa: "Cobranza Final",
    identificacion_cobranza_final: {
      cliente_id: "muestra-2",
      nombre_cliente: "Paco Luis Castro Martinez",
    },
    alcance:
      "Información financiera general del cliente asociada al proceso de cobranza.",
    limitacion:
      "Pensión Final consulta y presenta esta información; no registra ni valida pagos.",
    limitaciones: [
      "La información es de solo lectura.",
      "Solo los pagos validados se contabilizan en el total pagado confirmado.",
    ],
    resumen_financiero: {
      total_contratado: 25000,
      total_pagado: 25000,
      saldo_pendiente: 0,
      porcentaje_cobranza: 100,
      estado_financiero: "Pagado",
      ultimo_pago: "02/08/2026",
      numero_contratos: 1,
      numero_contratos_con_total_definido: 1,
      numero_contratos_sin_total_definido: 0,
      numero_pagos: 2,
      numero_pagos_contabilizados: 2,
    },
    contratos: [
      {
        id: "ct-2-1",
        folio: "CTR-2026-0088",
        servicio: "Gestión de pensión IMSS",
        estado: "Pagado",
        fecha_contrato: "15/01/2026",
        fecha_estimada_termino: "15/08/2026",
        importe_contratado: 25000,
        total_pagado: 25000,
        saldo_pendiente: 0,
        porcentaje_cobranza: 100,
        tiene_sobrepago: false,
        monto_contratado_evaluable: true,
      },
    ],
    pagos: [
      {
        id: "pg-2-1",
        fecha_pago: "02/08/2026",
        contrato_folio: "CTR-2026-0088",
        monto: 12500,
        forma_pago: "Transferencia",
        referencia: "TRF-55001",
        folio_recibo: "REC-0802",
        estado: "Validado",
        contabiliza_para_cobranza: true,
      },
      {
        id: "pg-2-2",
        fecha_pago: "15/03/2026",
        contrato_folio: "CTR-2026-0088",
        monto: 12500,
        forma_pago: "Transferencia",
        referencia: "TRF-41022",
        folio_recibo: "REC-0610",
        estado: "Validado",
        contabiliza_para_cobranza: true,
      },
    ],
    reglas_calculo: {
      solo_pagos_validados: true,
      porcentaje_base: "total_pagado_confirmado / total_contratado",
      manejo_sobrepago:
        "Se muestra como estado especial; no se ajusta automáticamente.",
    },
  },
  "muestra-3": {
    etapa: "Cobranza Final",
    identificacion_cobranza_final: {
      cliente_id: "muestra-3",
      nombre_cliente: "Paco Luis Castro Martinez",
    },
    alcance:
      "Información financiera general del cliente asociada al proceso de cobranza.",
    limitacion:
      "Pensión Final consulta y presenta esta información; no registra ni valida pagos.",
    limitaciones: [
      "La información es de solo lectura.",
      "Existen contratos sin importe definido; el saldo global no es determinable.",
    ],
    resumen_financiero: {
      total_contratado: null,
      total_pagado: 8000,
      saldo_pendiente: null,
      porcentaje_cobranza: null,
      estado_financiero: "Sin información",
      ultimo_pago: "10/10/2026",
      numero_contratos: 2,
      numero_contratos_con_total_definido: 1,
      numero_contratos_sin_total_definido: 1,
      numero_pagos: 2,
      numero_pagos_contabilizados: 1,
    },
    contratos: [
      {
        id: "ct-3-1",
        folio: "CTR-2026-0205",
        servicio: "Recuperación SAR 92",
        estado: "Activo",
        fecha_contrato: "20/06/2026",
        fecha_estimada_termino: null,
        importe_contratado: 15000,
        total_pagado: 8000,
        saldo_pendiente: 7000,
        porcentaje_cobranza: 53.33,
        tiene_sobrepago: false,
        monto_contratado_evaluable: true,
      },
      {
        id: "ct-3-2",
        folio: "CTR-2026-0211",
        servicio: "Asesoría complementaria",
        estado: "Sin total definido",
        fecha_contrato: "01/07/2026",
        fecha_estimada_termino: null,
        importe_contratado: null,
        total_pagado: 0,
        saldo_pendiente: null,
        porcentaje_cobranza: null,
        tiene_sobrepago: false,
        monto_contratado_evaluable: false,
      },
    ],
    pagos: [
      {
        id: "pg-3-1",
        fecha_pago: "10/10/2026",
        contrato_folio: "CTR-2026-0205",
        monto: 8000,
        forma_pago: "Transferencia",
        referencia: "TRF-66010",
        folio_recibo: "REC-0991",
        estado: "Validado",
        contabiliza_para_cobranza: true,
      },
      {
        id: "pg-3-2",
        fecha_pago: "05/11/2026",
        contrato_folio: "CTR-2026-0205",
        monto: 2000,
        forma_pago: "Efectivo",
        referencia: "EFE-0044",
        folio_recibo: "REC-1010",
        estado: "Observado",
        contabiliza_para_cobranza: false,
      },
    ],
    reglas_calculo: {
      solo_pagos_validados: true,
      porcentaje_base: "total_pagado_confirmado / total_contratado",
      manejo_sobrepago:
        "Se muestra como estado especial; no se ajusta automáticamente.",
    },
  },
  "muestra-5": {
    etapa: "Cobranza Final",
    identificacion_cobranza_final: {
      cliente_id: "muestra-5",
      nombre_cliente: "Paco Luis Castro Martinez",
    },
    alcance:
      "Información financiera general del cliente asociada al proceso de cobranza.",
    limitacion:
      "Pensión Final consulta y presenta esta información; no registra ni valida pagos.",
    limitaciones: [
      "La información es de solo lectura.",
      "Se detectó un sobrepago en uno de los contratos.",
    ],
    resumen_financiero: {
      total_contratado: 20000,
      total_pagado: 22000,
      saldo_pendiente: 0,
      porcentaje_cobranza: 100,
      estado_financiero: "Con sobrepago",
      ultimo_pago: "18/11/2026",
      numero_contratos: 1,
      numero_contratos_con_total_definido: 1,
      numero_contratos_sin_total_definido: 0,
      numero_pagos: 3,
      numero_pagos_contabilizados: 3,
    },
    contratos: [
      {
        id: "ct-5-1",
        folio: "CTR-2026-0155",
        servicio: "Gestión de pensión IMSS",
        estado: "Pagado",
        fecha_contrato: "01/03/2026",
        fecha_estimada_termino: "01/10/2026",
        importe_contratado: 20000,
        total_pagado: 22000,
        saldo_pendiente: 0,
        porcentaje_cobranza: 100,
        tiene_sobrepago: true,
        monto_contratado_evaluable: true,
      },
    ],
    pagos: [
      {
        id: "pg-5-1",
        fecha_pago: "18/11/2026",
        contrato_folio: "CTR-2026-0155",
        monto: 2000,
        forma_pago: "Transferencia",
        referencia: "TRF-90110",
        folio_recibo: "REC-1044",
        estado: "Validado",
        contabiliza_para_cobranza: true,
      },
      {
        id: "pg-5-2",
        fecha_pago: "01/07/2026",
        contrato_folio: "CTR-2026-0155",
        monto: 10000,
        forma_pago: "Transferencia",
        referencia: "TRF-70011",
        folio_recibo: "REC-0790",
        estado: "Validado",
        contabiliza_para_cobranza: true,
      },
      {
        id: "pg-5-3",
        fecha_pago: "01/04/2026",
        contrato_folio: "CTR-2026-0155",
        monto: 10000,
        forma_pago: "Efectivo",
        referencia: "EFE-0090",
        folio_recibo: "REC-0650",
        estado: "Validado",
        contabiliza_para_cobranza: true,
      },
    ],
    reglas_calculo: {
      solo_pagos_validados: true,
      porcentaje_base: "total_pagado_confirmado / total_contratado",
      manejo_sobrepago:
        "Se muestra como estado especial; no se ajusta automáticamente.",
    },
  },
  "muestra-6": {
    etapa: "Cobranza Final",
    identificacion_cobranza_final: {
      cliente_id: "muestra-6",
      nombre_cliente: "Paco Luis Castro Martinez",
    },
    alcance:
      "Información financiera general del cliente asociada al proceso de cobranza.",
    limitacion:
      "Pensión Final consulta y presenta esta información; no registra ni valida pagos.",
    limitaciones: ["La información es de solo lectura."],
    resumen_financiero: {
      total_contratado: 0,
      total_pagado: 0,
      saldo_pendiente: 0,
      porcentaje_cobranza: null,
      estado_financiero: "Sin información",
      ultimo_pago: null,
      numero_contratos: 0,
      numero_contratos_con_total_definido: 0,
      numero_contratos_sin_total_definido: 0,
      numero_pagos: 0,
      numero_pagos_contabilizados: 0,
    },
    contratos: [],
    pagos: [],
    reglas_calculo: {
      solo_pagos_validados: true,
      porcentaje_base: "total_pagado_confirmado / total_contratado",
      manejo_sobrepago:
        "Se muestra como estado especial; no se ajusta automáticamente.",
    },
  },
};

// Escenario adicional para referencia manual (cliente con contratos pero sin pagos).
export const cobranzaFinalSinPagosMock: import("~/types/pension-final").CobranzaFinalMock =
  {
    etapa: "Cobranza Final",
    identificacion_cobranza_final: {
      cliente_id: "muestra-sin-pagos",
      nombre_cliente: "Cliente de muestra",
    },
    alcance:
      "Información financiera general del cliente asociada al proceso de cobranza.",
    limitacion:
      "Pensión Final consulta y presenta esta información; no registra ni valida pagos.",
    limitaciones: ["La información es de solo lectura."],
    resumen_financiero: {
      total_contratado: 12000,
      total_pagado: 0,
      saldo_pendiente: 12000,
      porcentaje_cobranza: 0,
      estado_financiero: "Con saldo pendiente",
      ultimo_pago: null,
      numero_contratos: 1,
      numero_contratos_con_total_definido: 1,
      numero_contratos_sin_total_definido: 0,
      numero_pagos: 0,
      numero_pagos_contabilizados: 0,
    },
    contratos: [
      {
        id: "ct-sp-1",
        folio: "CTR-2026-0300",
        servicio: "Gestión de pensión",
        estado: "Activo",
        fecha_contrato: "01/12/2026",
        fecha_estimada_termino: "01/06/2027",
        importe_contratado: 12000,
        total_pagado: 0,
        saldo_pendiente: 12000,
        porcentaje_cobranza: 0,
        tiene_sobrepago: false,
        monto_contratado_evaluable: true,
      },
    ],
    pagos: [],
    reglas_calculo: {
      solo_pagos_validados: true,
      porcentaje_base: "total_pagado_confirmado / total_contratado",
      manejo_sobrepago:
        "Se muestra como estado especial; no se ajusta automáticamente.",
    },
  };
