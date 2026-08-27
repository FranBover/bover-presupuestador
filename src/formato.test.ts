import { describe, expect, test } from 'vitest'
import { contar, formatearPesos } from './formato.ts'

// Los tests se mudan con las funciones. Vivian en precios/logica.test.ts y
// precios/textos.test.ts, que era donde estaban las funciones.

describe('pesos a la argentina', () => {
  test('se formatea con punto de miles y sin decimales', () => {
    expect(formatearPesos(93000)).toBe('93.000')
    expect(formatearPesos(0)).toBe('0')
    expect(formatearPesos(999)).toBe('999')
    expect(formatearPesos(1000)).toBe('1.000')
    expect(formatearPesos(1234567)).toBe('1.234.567')
    expect(formatearPesos(122200)).toBe('122.200')
  })

  test('redondea, no trunca', () => {
    expect(formatearPesos(1000.6)).toBe('1.001')
    expect(formatearPesos(1000.4)).toBe('1.000')
  })
})

describe('contar', () => {
  test('concuerda en singular y en plural', () => {
    expect(contar(0, 'cambio', 'cambios')).toBe('0 cambios')
    expect(contar(1, 'cambio', 'cambios')).toBe('1 cambio')
    expect(contar(2, 'cambio', 'cambios')).toBe('2 cambios')
  })
})
