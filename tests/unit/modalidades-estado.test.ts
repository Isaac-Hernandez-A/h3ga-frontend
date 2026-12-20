import { describe, expect, it } from 'vitest'
import { estadoGeneralAplicacion } from '../../app/utils/modalidades-api'
import type { EstadoGeneral, EstadoModalidad } from '../../app/types/modalidades'
import type { AplicacionBackend, SeguimientoBackend } from '../../app/types/modalidades-api'

function aplicacion(estados: EstadoModalidad[], estado_general: EstadoGeneral | null): AplicacionBackend {
  const modalidades: SeguimientoBackend[] = estados.map((nombre, indice) => ({
    modalidad: indice === 0 ? 'modalidad_10' : 'modalidad_40_retroactiva',
    etapa_tramite_id: null,
    estatus: { id: indice + 1, nombre },
    avance_porcentaje: null,
    fecha_compromiso: null,
    fecha_completada: null,
    accion_a_realizar: null,
    fecha_cita_imss: null,
    ultimo_salario_diario_registrado: null,
    motivo_cierre: null,
    creado_el: null,
    actualizado_el: null,
  }))
  return { id: 'aplicacion-prueba', cliente_id: 'cliente-prueba', tipo_modalidad: modalidades.length === 2 ? 'mixto' : 'modalidad_10', estado_general, modalidades }
}

describe('estado general de Modalidades', () => {
  it.each<[EstadoModalidad[], EstadoGeneral]>([
    [['Por iniciar'], 'PENDIENTE'],
    [['Finalizado'], 'FINALIZADO'],
    [['En proceso cliente'], 'EN PROCESO'],
    [['Por iniciar', 'Por iniciar'], 'PENDIENTE'],
    [['Finalizado', 'En proceso asesor'], 'EN PROCESO'],
    [['Finalizado', 'Finalizado'], 'FINALIZADO'],
    [['Por iniciar', 'En proceso Instituto'], 'EN PROCESO'],
    [['En proceso cliente'], 'EN PROCESO'],
    [['En proceso asesor', 'En proceso Instituto'], 'EN PROCESO'],
    [['Cancelado'], 'CANCELADO'],
    [['Bloqueado'], 'EN PROCESO'],
    [['Detenido'], 'EN PROCESO'],
    [['Cancelado', 'Finalizado'], 'FINALIZADO'],
    [['Cancelado', 'Cancelado'], 'CANCELADO'],
  ])('conserva el estado general del backend para %j (%s)', (estados, esperado) => {
    expect(estadoGeneralAplicacion(aplicacion(estados, esperado))).toBe(esperado)
  })

  it.each<[EstadoModalidad[], EstadoGeneral | null]>([
    [['Finalizado'], 'PENDIENTE'],
    [['Cancelado', 'Cancelado'], 'EN PROCESO'],
    [['Por iniciar'], 'FINALIZADO'],
    [['En proceso asesor'], 'CANCELADO'],
    [['Finalizado'], null],
  ])('respeta %j con estado general recibido %s aunque los seguimientos difieran', (estados, recibido) => {
    expect(estadoGeneralAplicacion(aplicacion(estados, recibido))).toBe(recibido)
  })

  it('conserva la ausencia de una aplicación', () => {
    expect(estadoGeneralAplicacion(null)).toBeNull()
  })
})
