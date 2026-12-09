import { describe, expect, it } from 'vitest'
import { CURP_FORMATO } from '~/utils/curp'

// CURP ficticias con el formato oficial; ninguna corresponde a una persona.
describe('CURP_FORMATO (igual que el backend)', () => {
  it.each([
    'AAAA650221HQRBCD01',
    'PEÑA010131MDFLRN09', // día 31 y Ñ en las 4 primeras letras
    'ABCD000101HQRXYZA5', // mes 01, día 01, homoclave letra
    'ABCD991201MQRXYZ05', // mes 12
  ])('acepta %s', (curp) => {
    expect(CURP_FORMATO.test(curp)).toBe(true)
  })

  it.each([
    ['mes 00', 'AAAA650021HQRBCD01'],
    ['mes 13', 'AAAA651321HQRBCD01'],
    ['mes 99', 'AAAA659921HQRBCD01'],
    ['día 00', 'AAAA650200HQRBCD01'],
    ['día 32', 'AAAA650232HQRBCD01'],
    ['día 99', 'AAAA650299HQRBCD01'],
    ['sexo X', 'AAAA650221XQRBCD01'],
    ['17 caracteres', 'AAAA650221HQRBCD0'],
    ['19 caracteres', 'AAAA650221HQRBCD011'],
    ['minúsculas', 'aaaa650221hqrbcd01'],
    ['último carácter no numérico', 'AAAA650221HQRBCD0A'],
  ])('rechaza %s', (_motivo, curp) => {
    expect(CURP_FORMATO.test(curp)).toBe(false)
  })
})
