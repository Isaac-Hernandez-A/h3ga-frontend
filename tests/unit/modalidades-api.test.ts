import { describe, expect, it } from 'vitest'
import { estadoGeneralAplicacion, estadoVisual, fechaCivil, primeraCitaAplicacion } from '../../app/utils/modalidades-api'
import type { AplicacionBackend, SeguimientoBackend } from '../../app/types/modalidades-api'

const seguimiento = (modalidad: SeguimientoBackend['modalidad'], fase: string | null, estatus: string, cita: string | null = null): SeguimientoBackend => ({
  modalidad, fase: fase ? { id: 2, nombre: fase, orden: 2 } : null,
  estatus: { id: 9, nombre: estatus, etiqueta: estatus === 'Finalizado' ? 'Concluido' : estatus, categoria: estatus === 'Cancelado' ? 'excepcion' : 'en_proceso', descripcion: null, terminal: false, avance_porcentaje_fijo: null, avance_editable: false, avance_min: null, avance_max: null },
  fecha_cita_imss: cita, ultimo_salario_diario_registrado: null, motivo_cierre: null, creado_el: null, actualizado_el: null,
})
const aplicacion = (...modalidades: SeguimientoBackend[]): AplicacionBackend => ({ id: 'app', cliente_id: 'cliente', tipo_modalidad: 'mixta', modalidades })

describe('adaptación de lectura de Modalidades', () => {
  it('respeta fase y estatus independientes sin confundir sus identificadores', () => {
    expect(estadoVisual(seguimiento('modalidad_10', 'En análisis', 'En proceso asesor'))).toBe('En análisis')
    expect(estadoVisual(seguimiento('modalidad_40', 'Autorizado', 'Finalizado'))).toBe('Concluido')
  })
  it('no inventa finales alternativos a partir de excepciones', () => {
    const una = seguimiento('modalidad_10', 'Prospecto', 'Cancelado')
    expect(estadoVisual(una)).toBeNull()
    expect(estadoGeneralAplicacion(aplicacion(una))).toBeNull()
  })
  it('conserva la regla general aprobada y las citas por modalidad', () => {
    const a = seguimiento('modalidad_10', 'Prospecto', 'Por iniciar', '2026-12-20T00:00:00.000Z')
    const b = seguimiento('modalidad_40_retroactiva', 'En análisis', 'En proceso cliente', '2026-12-19T00:00:00.000Z')
    expect(estadoGeneralAplicacion(aplicacion(a, b))).toBe('EN PROCESO')
    expect(primeraCitaAplicacion(aplicacion(a, b))).toBe('2026-12-19')
    expect(fechaCivil(a.fecha_cita_imss)).toBe('2026-12-20')
  })
})
