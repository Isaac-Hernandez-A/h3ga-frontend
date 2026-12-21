import { describe, expect, it } from 'vitest'
import {
  adaptarClienteDetalle,
  adaptarClienteFinalDetalle,
  adaptarClienteListado,
  adaptarCobranza,
  adaptarCompromiso,
  adaptarDocumento,
  construirFormDataDocumento,
  construirQueryClientes,
  construirRutasProcesoFinal,
  esEtapaNoAplicable,
  fechaIsoAVisible,
  instanteAVisibleCancun,
  estatusSeleccionablesPf,
  instanteACivilCancun,
  fechaVisibleAIso,
  filtrarEtapasAplicables,
  mapearEstadoEtapa,
} from '../../app/utils/pension-final-api'
import type {
  ProcesoFinalClienteDetalleApi,
  ProcesoFinalCobranzaApi,
  ProcesoFinalCompromisoApi,
  ProcesoFinalDocumentoApi,
} from '../../app/types/pension-final-api'

describe('pension-final-api utils', () => {
  it('construye rutas con encoding y base correcta', () => {
    const r = construirRutasProcesoFinal()
    expect(r.clientes()).toBe('/gestion/proceso-final/clientes')
    expect(r.cliente('a/b')).toBe('/gestion/proceso-final/clientes/a%2Fb')
    expect(r.etapa('c1', 'e 1')).toBe('/gestion/proceso-final/clientes/c1/etapas/e%201')
    expect(r.documentoVisualizar('doc-1')).toBe('/gestion/proceso-final/documentos/doc-1/visualizar')
    expect(r.cobranzaFinal('c1')).toBe('/gestion/proceso-final/clientes/c1/cobranza-final')
  })

  it('construye query omitiendo vacíos y conservando filtros', () => {
    expect(construirQueryClientes({ page: 2, limit: 20, q: '  Ana  ', etapa_paso: 11, estatus_id: 3, orden: 'compromiso' })).toEqual({
      page: 2,
      limit: 20,
      q: 'Ana',
      etapa_paso: 11,
      estatus_id: 3,
      orden: 'compromiso',
    })
    expect(construirQueryClientes({ q: '   ' })).toEqual({})
  })

  it('mapea etapas por paso y detecta no_aplica', () => {
    expect(esEtapaNoAplicable({ categoria: 'no_aplica' })).toBe(true)
    expect(esEtapaNoAplicable({ categoria: 'en_proceso' })).toBe(false)
    const etapas = [
      { id: '1', estatus_tramite: { categoria: 'no_aplica' } },
      { id: '2', estatus_tramite: { categoria: 'en_proceso' } },
    ]
    expect(filtrarEtapasAplicables(etapas).map(e => e.id)).toEqual(['2'])
  })

  it('mapea estados conocidos y marca pendientes los no verificables', () => {
    expect(mapearEstadoEtapa({ id: 2, nombre: 'Por iniciar', categoria: 'por_iniciar' }).estadoVisual).toBe('Por iniciar')
    expect(mapearEstadoEtapa({ id: 6, nombre: 'Finalizado', categoria: 'completado' }).estadoVisual).toBe('Finalizado')
    const generico = mapearEstadoEtapa({ id: 3, nombre: 'En proceso', categoria: 'en_proceso' })
    expect(generico.estadoVisual).toBeNull()
    expect(generico.mapeoPendiente).toBe(true)
    const restringido = mapearEstadoEtapa({ id: 7, nombre: 'Bloqueado', categoria: 'excepcion' })
    expect(restringido.estadoVisual).toBeNull()
    expect(restringido.bloqueado).toBe(true)
    expect(restringido.restringido).toBe(true)
  })

  it('convierte fechas ISO a visible y dd/mm/aaaa a ISO sin shift', () => {
    expect(fechaIsoAVisible('2026-12-16T00:00:00.000Z')).toBe('16/12/2026')
    expect(fechaIsoAVisible('2026-12-16')).toBe('16/12/2026')
    expect(fechaIsoAVisible(null)).toBeNull()
    expect(fechaVisibleAIso('16/12/2026')).toBe('2026-12-16')
    expect(fechaVisibleAIso('')).toBeNull()
    expect(fechaVisibleAIso(null)).toBeNull()
    expect(fechaVisibleAIso('31/02/2026')).toBeUndefined()
    expect(fechaVisibleAIso('2026-12-16')).toBeUndefined()
  })

  it('excluye «No aplica» del selector de estatus de Pensión final', () => {
    const catalogo = [
      { id: 1, nombre: 'No aplica', categoria: 'no_aplica' },
      { id: 2, nombre: 'Por iniciar', categoria: 'por_iniciar' },
      { id: 6, nombre: 'Finalizado', categoria: 'completado' },
      { id: 9, nombre: ' NO APLICA ', categoria: 'otro' },
    ]
    expect(estatusSeleccionablesPf(catalogo).map(e => e.id)).toEqual([2, 6])
    expect(estatusSeleccionablesPf(null)).toEqual([])
  })

  it('convierte instantes UTC a día civil de America/Cancun', () => {
    expect(instanteAVisibleCancun('2026-12-21T03:30:00.000Z')).toBe('20/12/2026')
    expect(instanteACivilCancun('2026-12-21T03:30:00.000Z')).toBe('2026-12-20')
    expect(instanteAVisibleCancun('2026-12-21T05:00:00.000Z')).toBe('21/12/2026')
    expect(instanteAVisibleCancun('2026-12-21T04:59:59.000Z')).toBe('20/12/2026')
    expect(instanteAVisibleCancun(null)).toBeNull()
    expect(instanteAVisibleCancun('basura')).toBeNull()
  })

  it('usa Cancún en ultima_actualizacion y fecha_carga, no en fechas civiles', () => {
    const cliente = adaptarClienteListado({
      cliente_id: 'c1',
      nombre: 'Ana Perez',
      fases_activas: [],
      fecha_ingreso: '2026-12-21T00:00:00.000Z',
      ultima_actualizacion: '2026-12-21T03:30:00.000Z',
      estado: null,
      etapas_aplicables: 5,
      etapas_completadas: 2,
      avance_porcentaje: null,
      proximo_compromiso: '2026-12-21T00:00:00.000Z',
    })
    expect(cliente.ultimaActualizacionVisible).toBe('20/12/2026')
    expect(cliente.fechaIngresoVisible).toBe('21/12/2026')
    expect(cliente.proximoCompromisoVisible).toBe('21/12/2026')
  })

  it('adapta cliente listado/detalle preservando nulos y sin inventar campos', () => {
    expect(adaptarClienteListado({
  cliente_id: 'c1',
  nombre: 'Ana Perez',
  fases_activas: [],
  fecha_ingreso: null,
  ultima_actualizacion: null,
  estado: null,
  etapas_aplicables: 5,
  etapas_completadas: 2,
  avance_porcentaje: null,
  proximo_compromiso: null,
})).toMatchObject({
  id: 'c1',
  avancePorcentaje: null,
  proximoCompromisoVisible: null,
  fasesActivas: [],
})
    const detalle: ProcesoFinalClienteDetalleApi = {
      id: 'c1',
      nombre: 'Ana',
      apellido_paterno: 'Perez',
      apellido_materno: null,
      afore: null,
      regimen_principal: { id: 1, nombre: 'IMSS Ley 73' },
      fases_activas: [],
      etapas: [{
        id: 'e11',
        cliente_id: 'c1',
        estatus_id: 2,
        avance_porcentaje: 10,
        accion_a_realizar: null,
        fecha_compromiso: '2026-12-20T00:00:00.000Z',
        fecha_completada: null,
        reactivado_en: null,
        motivo_rechazo: null,
        actualizado_el: '2026-12-16T00:00:00.000Z',
        etapas_proceso: { id: 11, numero_paso: 11, nombre: 'Solicitud de pensión' },
        estatus_tramite: { id: 2, nombre: 'Por iniciar', categoria: 'por_iniciar' },
        documentos: [],
        pension_final_datos_tramite: null,
      }],
      compromisos: [],
    }
    const ui = adaptarClienteDetalle(detalle)
expect(ui.nombre).toBe('Ana Perez')
expect(ui.afore).toBeNull()
expect(ui.regimen).toBe('IMSS Ley 73')
expect(ui.fasesActivas).toEqual([])
expect(ui.etapas[0].faseId).toBe('solicitud')
expect(ui.etapas[0].fechaCompromisoVisible).toBe('20/12/2026')
  })

  it('el perfil lista como etapas actuales solo las fases asignadas', () => {
    const etapa = (paso: number) => ({
      id: `e${paso}`,
      cliente_id: 'c1',
      estatus_id: 2,
      avance_porcentaje: 10,
      accion_a_realizar: null,
      fecha_compromiso: null,
      fecha_completada: null,
      reactivado_en: null,
      motivo_rechazo: null,
      actualizado_el: '2026-12-16T00:00:00.000Z',
      etapas_proceso: { id: paso, numero_paso: paso, nombre: `Paso ${paso}` },
      estatus_tramite: { id: 2, nombre: 'Por iniciar', categoria: 'por_iniciar' },
      documentos: [],
      pension_final_datos_tramite: null,
    })
    const detalle: ProcesoFinalClienteDetalleApi = {
      id: 'c1',
      nombre: 'Ana',
      apellido_paterno: 'Perez',
      apellido_materno: null,
      afore: null,
      regimen_principal: null,
      // Solo IMSS (paso 8) está asignada; AFORE (9) y SAR 92 (10) existen pero no se asignaron.
      fases_activas: [{ id: 'f8', numero_paso: 8, nombre: 'IMSS', estatus: 'Por iniciar' }] as never,
      etapas: [8, 9, 10, 11].map(etapa),
      compromisos: [],
    }
    const ui = adaptarClienteFinalDetalle({
      clientePersona: null,
      detalle: adaptarClienteDetalle(detalle),
      objetivosNombres: [],
      datosInstitucionales: null,
      historialLaboral: null,
      asesorNombre: null,
    })
    expect(ui.etapasActuales.map(e => e.numero_paso)).toEqual([8, 11])
    expect(ui.fases.map(f => f.id)).toEqual(['imss', 'solicitud'])
  })

  it('adapta documentos y conserva ids/metadatos', () => {
    const doc: ProcesoFinalDocumentoApi = {
      id: 'd1',
      cliente_id: 'c1',
      tipo_documento_id: 5,
      etapa_tramite_id: 'e1',
      nombre_archivo_original: 'archivo.pdf',
      mime_type: 'application/pdf',
      estatus: null,
      numero_referencia: '26-12-001',
      fecha_carga: '2026-12-15T10:00:00.000Z',
      observaciones: null,
      tipo_documento: { id: 5, nombre: 'RFC / constancia de situación fiscal' },
      archivo: { nombre: 'archivo.pdf', mime_type: 'application/pdf', disponible: true },
    }
    const ui = adaptarDocumento(doc)
    expect(ui.id).toBe('d1')
    expect(ui.tipoId).toBe(5)
    expect(ui.disponible).toBe(true)
    expect(ui.creadoVisible).toBe('15/12/2026')
    expect(ui.numeroReferencia).toBe('26-12-001')
  })

  it('construye FormData con archivo y campos de documento', () => {
  const file = new File(['hola'], 'prueba.pdf', { type: 'application/pdf' })

  const form = construirFormDataDocumento({
    file,
    tipo_documento_id: 5,
    etapa_tramite_id: 'e1',
    cliente_id: 'c1',
  })

  expect(form.get('archivo')).toBe(file)
  expect(form.has('file')).toBe(false)
  expect(form.get('tipo_documento_id')).toBe('5')
  expect(form.get('etapa_tramite_id')).toBe('e1')
  expect(form.get('cliente_id')).toBe('c1')
})

  it('adapta cobranza conservando nulos, decimales y no contabilizados', () => {
    const api: ProcesoFinalCobranzaApi = {
      etapa: { id: 'e14', cliente_id: 'c1', estatus_id: 3, avance_porcentaje: 20, accion_a_realizar: null, fecha_compromiso: null, fecha_completada: null, reactivado_en: null, motivo_rechazo: null, actualizado_el: null, etapas_proceso: { id: 14, numero_paso: 14, nombre: 'Cobranza final' }, estatus_tramite: { id: 3, nombre: 'En proceso', categoria: 'en_proceso' } },
      identificacion_cobranza_final: false,
      alcance: 'alcance',
      limitacion: 'limitacion',
      limitaciones: ['l1'],
      resumen_financiero: {
        total_contratado: '12000.50',
        total_pagado: '1000.00',
        saldo_pendiente: '11000.50',
        porcentaje_cobranza: 8.33,
        estado_financiero: 'con_saldo_pendiente',
        ultimo_pago: '2026-11-15T00:00:00.000Z',
        numero_contratos: 1,
        numero_contratos_con_total_definido: 1,
        numero_contratos_sin_total_definido: 0,
        numero_pagos: 2,
        numero_pagos_contabilizados: 1,
      },
      contratos: [{
        contrato_id: 'ct1', folio: 'F1', servicio: { id: 1, nombre: 'Servicio', codigo_folio: 'S' }, estado_contrato: { id: 1, nombre: 'Activo' },
        fecha_contrato: '2026-01-01T00:00:00.000Z', fecha_termino_estimada: null, plazo_indefinido: false,
        total_contratado: '12000.50', total_pagado: '1000.00', saldo_pendiente: '11000.50', porcentaje_cobranza: 8.33,
        ultimo_pago: '2026-11-15T00:00:00.000Z', numero_pagos: 2, numero_pagos_contabilizados: 1, tiene_sobrepago: false, monto_contratado_evaluable: true,
      }],
      pagos: [
        { id: 'p1', contrato_id: 'ct1', contrato: { id: 'ct1', folio: 'F1', servicio: { id: 1, nombre: 'Servicio', codigo_folio: 'S' }, estado: { id: 1, nombre: 'Activo' } }, monto: '1000.00', fecha_pago: '2026-11-15T00:00:00.000Z', fecha_registro: null, referencia_pago: 'REF', folio_recibo: 'R1', observaciones: null, estado_pago: { id: 1, nombre: 'Validado' }, forma_pago: { id: 1, nombre: 'Transferencia' }, contabiliza_para_cobranza: true },
        { id: 'p2', contrato_id: 'ct1', contrato: { id: 'ct1', folio: 'F1', servicio: { id: 1, nombre: 'Servicio', codigo_folio: 'S' }, estado: { id: 1, nombre: 'Activo' } }, monto: '500.00', fecha_pago: null, fecha_registro: null, referencia_pago: null, folio_recibo: null, observaciones: null, estado_pago: { id: 2, nombre: 'Observado' }, forma_pago: null, contabiliza_para_cobranza: false },
      ],
      reglas_calculo: { total_pagado: 'solo validados', porcentaje_cobranza: 'pagado/contratado', saldo_pendiente: 'contratado-pagado' },
    }

    const ui = adaptarCobranza(api)
    expect(ui.resumen_financiero.total_contratado).toBe(12000.5)
    expect(ui.resumen_financiero.total_pagado).toBe(1000)
    expect(ui.resumen_financiero.saldo_pendiente).toBe(11000.5)
    expect(ui.resumen_financiero.estado_financiero).toBe('Con saldo pendiente')
    expect(ui.pagos[0].contabiliza_para_cobranza).toBe(true)
    expect(ui.pagos[1].contabiliza_para_cobranza).toBe(false)
    expect(ui.pagos[1].estado).toBe('Observado')
    expect(ui.contratos[0].fecha_estimada_termino).toBeNull()
  })

  it('adapta compromiso con clasificación y fecha visible', () => {
    const c: ProcesoFinalCompromisoApi = {
      etapa_tramite_id: 'e1',
      cliente_id: 'c1',
      cliente: { id: 'c1', nombre: 'Ana', apellido_paterno: 'Perez', apellido_materno: null },
      etapa: { numero_paso: 11, nombre: 'Solicitud de pensión' },
      estatus: { id: 3, nombre: 'En proceso', categoria: 'en_proceso' },
      accion_a_realizar: 'Llamar',
      fecha_compromiso: '2026-12-20T00:00:00.000Z',
      clasificacion: 'proximo',
    }
    const ui = adaptarCompromiso(c)
    expect(ui.clienteNombre).toBe('Ana Perez')
    expect(ui.fechaCompromisoVisible).toBe('20/12/2026')
    expect(ui.clasificacion).toBe('proximo')
  })
})
