import { describe, expect, it } from 'vitest'
import { estadoGeneral } from '../../app/components/modalidades/estado'
import type { EstadoModalidad } from '../../app/types/modalidades'

describe('estado general de Modalidades', () => {
  it.each<[EstadoModalidad[], string]>([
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
  ])('%j produce %s', (estados, esperado) => {
    expect(estadoGeneral(estados)).toBe(esperado)
  })
})
