import { describe, expect, it } from 'vitest'
import { estadoGeneral } from '../../app/components/modalidades/estado'
import type { EstadoModalidad } from '../../app/types/modalidades'

describe('estado general de Modalidades', () => {
  it.each<[EstadoModalidad[], string]>([
    [['En análisis'], 'PENDIENTE'],
    [['Concluido'], 'FINALIZADO'],
    [['Prospecto'], 'EN PROCESO'],
    [['En análisis', 'En análisis'], 'PENDIENTE'],
    [['Concluido', 'En análisis'], 'EN PROCESO'],
    [['Concluido', 'Concluido'], 'FINALIZADO'],
    [['Prospecto', 'En análisis'], 'EN PROCESO'],
    [['Documentación'], 'EN PROCESO'],
    [['Cotización', 'Autorizado'], 'EN PROCESO'],
    [['No procede'], 'CANCELADO'],
    [['No interesado'], 'CANCELADO'],
    [['No procede', 'Concluido'], 'CANCELADO'],
    [['No interesado', 'Prospecto'], 'CANCELADO'],
  ])('%j produce %s', (estados, esperado) => {
    expect(estadoGeneral(estados)).toBe(esperado)
  })
})
