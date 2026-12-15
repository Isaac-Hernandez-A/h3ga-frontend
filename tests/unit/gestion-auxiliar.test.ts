import { describe, expect, it } from 'vitest'
import type {
  AsignacionAuxiliarGestion,
  EnvioDocumentoClienteGestion,
  TareaAuxiliarGestion,
  UsuarioAuxiliarGestion,
} from '~/types/gestion-auxiliar-api'
import {
  accionesTarea,
  clientesDeAuxiliar,
  consolidarDocumentos,
  contarTareasPendientes,
  estadoDocumento,
  etiquetaEstadoDocumento,
  mensajeErrorOperacion,
  puedeRevisarDocumento,
  resumirAuxiliares,
} from '~/utils/gestion-auxiliar'
import { puedeVerGestionAuxiliar, rutaGestionPermitida } from '~/utils/permisos-gestion'
import { ApiError } from '~/utils/api-error'

const uuid = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`

function usuario(id: string, nombre: string): UsuarioAuxiliarGestion {
  return {
    id,
    nombre,
    apellido_paterno: 'Pérez',
    apellido_materno: null,
    correo_electronico: `${nombre.toLowerCase()}@h3ga.mx`,
  }
}

function asignacion(
  id: string,
  auxiliarId: string,
  clienteId: string,
  activo: boolean,
  clienteNombre = 'Cliente',
): AsignacionAuxiliarGestion {
  return {
    id,
    cliente_id: clienteId,
    auxiliar_id: auxiliarId,
    autorizado_por: uuid(900),
    fecha_autorizacion: '2026-01-05T10:00:00.000Z',
    activo,
    clientes: {
      id: clienteId,
      nombre: clienteNombre,
      apellido_paterno: 'Asignado',
      apellido_materno: null,
      asesor_id: uuid(901),
      asesor: null,
      fecha_ingreso: '2025-03-01',
      afore_id: 1,
      afore: { id: 1, nombre: 'XXI Banorte' },
    },
    usuario_auxiliar: {
      id: auxiliarId,
      nombre: 'Auxiliar',
      apellido_paterno: 'Histórico',
      correo_electronico: 'auxiliar@h3ga.mx',
    },
  }
}

function tarea(
  id: string,
  auxiliarId: string,
  clienteId: string,
  estatus: TareaAuxiliarGestion['estatus'],
  etapaId: string | null = null,
): TareaAuxiliarGestion {
  return {
    id,
    cliente_id: clienteId,
    titulo: 'Tarea de prueba',
    instrucciones: 'Instrucciones de la tarea',
    asignado_por: uuid(902),
    auxiliar_id: auxiliarId,
    estatus,
    creado_en: '2026-02-01T10:00:00.000Z',
    completado_en: null,
    validado_por: null,
    validado_en: null,
    etapa_tramite_id: etapaId,
    clientes: { id: clienteId, nombre: 'Cliente', apellido_paterno: 'Asignado', apellido_materno: null },
    usuarios_tareas_auxiliar_asignado_porTousuarios: { id: uuid(902), nombre: 'Asesor', apellido_paterno: 'Uno' },
    usuarios_tareas_auxiliar_auxiliar_idTousuarios: { id: auxiliarId, nombre: 'Auxiliar', apellido_paterno: 'Uno' },
  }
}

function envio(
  id: string,
  clienteId: string,
  creadoPor: string,
  opciones: {
    tareaId?: string | null
    resultado?: 'validado' | 'no_validado' | null
    comentario?: string | null
    esFinal?: boolean
    subidoPor?: string
    titulo?: string
  } = {},
): EnvioDocumentoClienteGestion {
  return {
    id,
    cliente_id: clienteId,
    tarea_id: opciones.tareaId ?? null,
    titulo: opciones.titulo ?? 'Documento de prueba',
    tipo_documento_id: 1,
    creado_por: creadoPor,
    creado_en: '2026-02-01T10:00:00.000Z',
    actualizado_en: '2026-02-02T10:00:00.000Z',
    cerrado_en: null,
    estatus_envio_documento: { id: 1, nombre: 'Pendiente', orden: 1, es_final: opciones.esFinal ?? false },
    tipo_documento: { id: 1, nombre: 'Identificación' },
    versiones_documento: [{
      id: uuid(700),
      numero_version: 1,
      nombre_archivo_original: 'ine.pdf',
      mime_type: 'application/pdf',
      fecha_carga: '2026-02-01T10:00:00.000Z',
      resultado: opciones.resultado ?? null,
      comentario: opciones.comentario ?? null,
      fecha_revision: null,
      subido_por: opciones.subidoPor ?? creadoPor,
      revisor_id: null,
    }],
  }
}

describe('gestión auxiliar: resumen de auxiliares', () => {
  it('separa el total asignado del conteo pendiente y mantiene las tareas por auxiliar', () => {
    const auxiliarA = uuid(1)
    const auxiliarB = uuid(2)
    const cliente = uuid(100)
    const tareas = [
      tarea(uuid(20), auxiliarA, cliente, 'pendiente'),
      tarea(uuid(21), auxiliarA, cliente, 'en_proceso'),
      tarea(uuid(22), auxiliarA, cliente, 'validada'),
      tarea(uuid(23), auxiliarA, cliente, 'cancelada'),
      tarea(uuid(24), auxiliarA, cliente, 'validada'),
      tarea(uuid(25), auxiliarA, cliente, 'cancelada'),
      tarea(uuid(26), auxiliarB, cliente, 'pendiente'),
    ]
    const asignadasA = tareas.filter(t => t.auxiliar_id === auxiliarA)

    expect(asignadasA).toHaveLength(6)
    expect(new Set(asignadasA.map(t => t.id)).size).toBe(6)
    expect(contarTareasPendientes(tareas, auxiliarA)).toBe(2)
    expect(contarTareasPendientes(tareas, auxiliarB)).toBe(1)
  })

  it('conserva auxiliares con asignaciones históricas y cuenta solo asignaciones activas y tareas abiertas', () => {
    const auxiliarA = uuid(1)
    const auxiliarB = uuid(2)
    const historico = uuid(3)
    const resumen = resumirAuxiliares(
      [usuario(auxiliarA, 'Daniela'), usuario(auxiliarB, 'Fernanda')],
      [
        asignacion(uuid(10), auxiliarA, uuid(100), true, 'Cliente Uno'),
        asignacion(uuid(11), auxiliarA, uuid(101), false, 'Cliente Dos'),
        asignacion(uuid(12), historico, uuid(102), false, 'Cliente Tres'),
      ],
      [
        tarea(uuid(20), auxiliarA, uuid(100), 'pendiente'),
        tarea(uuid(21), auxiliarA, uuid(100), 'en_proceso'),
        tarea(uuid(22), auxiliarA, uuid(100), 'validada'),
        tarea(uuid(23), historico, uuid(102), 'correcciones'),
      ],
    )

    const daniela = resumen.find(a => a.id === auxiliarA)!
    const fernanda = resumen.find(a => a.id === auxiliarB)!
    const auxiliarHistorico = resumen.find(a => a.id === historico)!

    expect(daniela.clientes).toBe(1)
    expect(daniela.tareasPendientes).toBe(2)
    expect(daniela.vinculado).toBe(true)
    expect(fernanda.clientes).toBe(0)
    expect(fernanda.vinculado).toBe(false)
    expect(auxiliarHistorico.nombre).toBe('Auxiliar Histórico')
    expect(auxiliarHistorico.vinculado).toBe(true)
    expect(auxiliarHistorico.activo).toBe(false)
  })

  it('deduplica clientes y respeta el filtro de activos', () => {
    const auxiliar = uuid(1)
    const clientes = clientesDeAuxiliar([
      asignacion(uuid(10), auxiliar, uuid(100), true, 'Cliente Uno'),
      asignacion(uuid(11), auxiliar, uuid(100), true, 'Cliente Uno'),
      asignacion(uuid(12), auxiliar, uuid(101), false, 'Cliente Dos'),
    ], auxiliar)

    expect(clientes).toHaveLength(2)
    expect(clientes.map(cliente => cliente.clienteId).sort()).toEqual([uuid(100), uuid(101)])
    expect(clientes.find(cliente => cliente.clienteId === uuid(100))!.afore).toBe('XXI Banorte')
    expect(clientesDeAuxiliar([
      asignacion(uuid(10), auxiliar, uuid(100), true),
      asignacion(uuid(12), auxiliar, uuid(101), false),
    ], auxiliar, false)).toHaveLength(1)
  })
})

describe('gestión auxiliar: transiciones de tarea', () => {
  it('el auxiliar solo inicia o envía a revisión', () => {
    expect(accionesTarea('auxiliar administrativo', 'pendiente').map(a => a.nuevoEstatus)).toEqual(['en_proceso'])
    expect(accionesTarea('auxiliar administrativo', 'correcciones').map(a => a.nuevoEstatus)).toEqual(['en_proceso'])
    expect(accionesTarea('auxiliar administrativo', 'en_proceso').map(a => a.nuevoEstatus)).toEqual(['en_revision'])
    expect(accionesTarea('auxiliar administrativo', 'en_revision')).toEqual([])
    expect(accionesTarea('auxiliar administrativo', 'validada')).toEqual([])
  })

  it('el asesor corrige, valida o cancela sin editar ni eliminar', () => {
    expect(accionesTarea('asesor', 'en_revision').map(a => a.nuevoEstatus)).toEqual(['correcciones', 'validada', 'cancelada'])
    expect(accionesTarea('asesor', 'pendiente').map(a => a.nuevoEstatus)).toEqual(['cancelada'])
    expect(accionesTarea('asesor', 'validada')).toEqual([])
    expect(accionesTarea('asesor', 'cancelada')).toEqual([])
    expect(accionesTarea('supervisor', 'en_revision')).toEqual([])
  })
})

describe('gestión auxiliar: documentos enviados', () => {
  it('no presenta como aprobado un documento pendiente, rechazado o finalizado sin validación', () => {
    expect(estadoDocumento(envio(uuid(1), uuid(100), uuid(1)))).toBe('pendiente')
    expect(estadoDocumento(envio(uuid(2), uuid(100), uuid(1), { resultado: 'no_validado' }))).toBe('no_validado')
    expect(estadoDocumento(envio(uuid(3), uuid(100), uuid(1), { esFinal: true }))).toBe('cerrado')
    expect(estadoDocumento(envio(uuid(4), uuid(100), uuid(1), { resultado: 'validado' }))).toBe('validado')
    expect(etiquetaEstadoDocumento('pendiente')).toBe('Pendiente')
    expect(puedeRevisarDocumento('asesor', 'pendiente')).toBe(true)
    expect(puedeRevisarDocumento('asesor', 'validado')).toBe(false)
    expect(puedeRevisarDocumento('auxiliar administrativo', 'pendiente')).toBe(false)
  })

  it('consolida envíos con y sin tarea, deduplica y filtra por auxiliar', () => {
    const auxiliar = uuid(1)
    const otroAuxiliar = uuid(2)
    const cliente = uuid(100)
    const etapa = uuid(300)
    const envios = [
      envio(uuid(10), cliente, auxiliar, { tareaId: uuid(20), comentario: 'Falta actualizar' }),
      envio(uuid(10), cliente, auxiliar, { tareaId: uuid(20) }),
      envio(uuid(11), cliente, auxiliar, { titulo: 'Sin tarea' }),
      envio(uuid(12), cliente, otroAuxiliar, { titulo: 'De otro auxiliar' }),
      envio(uuid(13), cliente, otroAuxiliar, { subidoPor: auxiliar, titulo: 'Subido por el auxiliar' }),
    ]
    const documentos = consolidarDocumentos(envios, {
      asignaciones: [asignacion(uuid(30), auxiliar, cliente, true, 'Cliente Uno')],
      tareas: [tarea(uuid(20), auxiliar, cliente, 'en_revision', etapa)],
      fasesPorCliente: { [cliente]: [{ id: etapa, nombre: 'Modalidad 40', numeroPaso: 1 }] },
      auxiliarId: auxiliar,
    })

    expect(documentos).toHaveLength(3)
    expect(documentos.map(documento => documento.id)).toEqual([uuid(10), uuid(11), uuid(13)])
    const conTarea = documentos.find(documento => documento.id === uuid(10))!
    expect(conTarea.clienteNombre).toBe('Cliente Uno Asignado')
    expect(conTarea.descripcion).toBe('Instrucciones de la tarea')
    expect(conTarea.fase).toBe('Modalidad 40')
    expect(conTarea.observaciones).toBe('Falta actualizar')
    expect(conTarea.estado).toBe('pendiente')
  })

  it('traduce errores reales sin ocultarlos ni convertirlos en éxito', () => {
    expect(mensajeErrorOperacion(new ApiError(403, 'No autorizado'))).toContain('permiso')
    expect(mensajeErrorOperacion(new ApiError(409, 'Transición inválida'))).toContain('estado actual')
    expect(mensajeErrorOperacion(new ApiError(429, 'Demasiadas solicitudes'))).toContain('límite')
    expect(mensajeErrorOperacion(new ApiError(0, ''))).toContain('conectar')
  })
})

describe('gestión auxiliar: permisos de ruta', () => {
  it('solo el asesor entra a Gestión auxiliar y solo el auxiliar a Gestión documental', () => {
    expect(puedeVerGestionAuxiliar('asesor')).toBe(true)
    expect(puedeVerGestionAuxiliar('auxiliar administrativo')).toBe(false)
    expect(puedeVerGestionAuxiliar('administrador')).toBe(false)
    expect(puedeVerGestionAuxiliar('supervisor')).toBe(false)

    expect(rutaGestionPermitida('asesor', '/gestion-auxiliar')).toBe(true)
    expect(rutaGestionPermitida('auxiliar administrativo', '/gestion-auxiliar')).toBe(false)
    expect(rutaGestionPermitida('administrador', '/gestion-auxiliar')).toBe(false)
    expect(rutaGestionPermitida('asesor', '/gestion-auxiliar/otra')).toBe(false)
    expect(rutaGestionPermitida('asesor', '/gestion-documental')).toBe(false)
    expect(rutaGestionPermitida('auxiliar administrativo', '/gestion-documental')).toBe(true)
  })
})
