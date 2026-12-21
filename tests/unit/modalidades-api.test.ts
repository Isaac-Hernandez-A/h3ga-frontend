import { describe, expect, expectTypeOf, it } from 'vitest'
import { estadoGeneralAplicacion, estadoVisual, estatusSeleccionables, etiquetaSeguimiento, fechaCivil, primeraCitaAplicacion } from '../../app/utils/modalidades-api'
import type { AplicacionBackend, CatalogoEstatus, EstatusSeguimiento, SeguimientoBackend } from '../../app/types/modalidades-api'

const seguimiento = (modalidad: SeguimientoBackend['modalidad'], nombre: string, cita: string | null = null): SeguimientoBackend => ({
  modalidad,
  etapa_tramite_id: 'etapa-1',
  estatus: { id: 2, nombre },
  avance_porcentaje: null, fecha_compromiso: null, fecha_completada: null, accion_a_realizar: null,
  fecha_cita_imss: cita, ultimo_salario_diario_registrado: null, motivo_cierre: null, creado_el: null, actualizado_el: null,
})
const aplicacion = (estado_general: AplicacionBackend['estado_general'], ...modalidades: SeguimientoBackend[]): AplicacionBackend => ({ id: 'app', cliente_id: 'cliente', tipo_modalidad: 'mixto', estado_general, modalidades })

describe('contrato definitivo de Modalidades 4.0.5', () => {
  it('distingue el estatus de lectura del catálogo y excluye No aplica de las selecciones', () => {
    expectTypeOf<SeguimientoBackend['estatus']>().toEqualTypeOf<EstatusSeguimiento | null>()
    const catalogo: CatalogoEstatus[] = [
      { id: 1, nombre: 'No aplica', categoria: 'no_aplica', terminal: true, alternativo: false },
      { id: 7, nombre: 'Bloqueado', categoria: 'excepcion', terminal: false, alternativo: true },
    ]
    const item = seguimiento('modalidad_10', 'No aplica')
    expect(etiquetaSeguimiento(item)).toBe('No aplica')
    expect(estadoVisual(item)).toBeNull()
    expect(estatusSeleccionables({ estatus: catalogo })).toEqual([catalogo[1]])
  })
  it('muestra el estatus compartido como etiqueta y solo pasos principales en el stepper', () => {
    const item = seguimiento('modalidad_10', 'Bloqueado')
    expect(estadoVisual(item)).toBe(null)
    expect(etiquetaSeguimiento(item)).toBe('Bloqueado')
    const principal = seguimiento('modalidad_10', 'En proceso asesor')
    expect(estadoVisual(principal)).toBe('En proceso asesor')
  })
  it('utiliza el estado general calculado por el backend', () => {
    const a = seguimiento('modalidad_10', 'Cancelado')
    expect(estadoGeneralAplicacion(aplicacion('CANCELADO', a))).toBe('CANCELADO')
    expect(estadoGeneralAplicacion(aplicacion('EN PROCESO', a))).toBe('EN PROCESO')
  })
  it('conserva las citas independientes y su dia civil', () => {
    const a = seguimiento('modalidad_10', 'Por iniciar', '2026-12-20T00:00:00.000Z')
    const b = seguimiento('modalidad_40_retroactiva', 'En proceso cliente', '2026-12-19T00:00:00.000Z')
    expect(primeraCitaAplicacion(aplicacion('EN PROCESO', a, b))).toBe('2026-12-19')
    expect(fechaCivil(a.fecha_cita_imss)).toBe('2026-12-20')
  })
})
