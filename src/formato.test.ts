import { describe, expect, test } from 'vitest'
import {
  avisoDeFalla,
  contar,
  fechaMasDias,
  formatearPesos,
  interpretarMedida,
  interpretarPesos,
  textoDeMedida,
} from './formato.ts'

// Los tests se mudan con las funciones. Vivian en precios/logica.test.ts,
// precios/textos.test.ts y mueble/logica.test.ts, que era donde estaban las
// funciones antes de que las necesitara una segunda pantalla.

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

// Nacio en precios/logica.ts (pantalla 9) y se mudo aca cuando la pantalla de
// resumen necesito la misma lectura para el campo de redondeo.
describe('interpretar lo que se tipea en pesos', () => {
  test('lo que se tipea se interpreta bien', () => {
    expect(interpretarPesos('93000')).toBe(93000)
    expect(interpretarPesos('93.000')).toBe(93000)
    expect(interpretarPesos('1.234.567')).toBe(1234567)
    // Con espacios y con el signo de pesos, que alguien puede pegar.
    expect(interpretarPesos(' $ 93.000 ')).toBe(93000)
    // Coma decimal: los precios van enteros, asi que redondea.
    expect(interpretarPesos('93.000,60')).toBe(93001)
  })

  test('lo que no se entiende devuelve null, no cero', () => {
    // Devolver 0 seria peor que devolver null: 0 significa "sin cargar".
    expect(interpretarPesos('')).toBe(null)
    expect(interpretarPesos('   ')).toBe(null)
    expect(interpretarPesos('abc')).toBe(null)
  })

  test('formatear y volver da el mismo numero', () => {
    for (const n of [0, 999, 1000, 93000, 122200, 1234567]) {
      expect(interpretarPesos(formatearPesos(n))).toBe(n)
    }
  })
})

describe('contar', () => {
  test('concuerda en singular y en plural', () => {
    expect(contar(0, 'cambio', 'cambios')).toBe('0 cambios')
    expect(contar(1, 'cambio', 'cambios')).toBe('1 cambio')
    expect(contar(2, 'cambio', 'cambios')).toBe('2 cambios')
  })
})

describe('interpretarMedida', () => {
  test('lee un número entero', () => {
    expect(interpretarMedida('128')).toBe(128)
  })

  test('acepta la coma y el punto como decimal, y redondea', () => {
    expect(interpretarMedida('56,4')).toBe(56)
    expect(interpretarMedida('56.6')).toBe(57)
  })

  test('un campo vacío no es un cero', () => {
    expect(interpretarMedida('')).toBeNull()
    expect(interpretarMedida('   ')).toBeNull()
  })

  test('el signo menos no entra: un alto negativo no es un mueble', () => {
    expect(interpretarMedida('-74')).toBe(74)
  })

  test('textoDeMedida deja vacío el cero, que es la medida sin cargar', () => {
    expect(textoDeMedida(74)).toBe('74')
    expect(textoDeMedida(0)).toBe('')
    expect(textoDeMedida(null)).toBe('')
  })
})

describe('fechaMasDias', () => {
  test('suma dias dentro del mismo mes', () => {
    expect(fechaMasDias('2026-08-26', 5)).toBe('2026-08-31')
  })

  test('cruza el fin de mes', () => {
    expect(fechaMasDias('2026-08-28', 5)).toBe('2026-09-02')
  })

  test('con cero dias devuelve la misma fecha', () => {
    expect(fechaMasDias('2026-08-26', 0)).toBe('2026-08-26')
  })
})

describe('el aviso de que no se puede calcular', () => {
  const falla = (motivo: 'falta_precio' | 'otro') => ({
    motivo,
    detalle: 'lo que sea',
    ocurrioEn: '2026-08-26T10:00:00.000Z',
  })

  test('dice que el total no sirve, no cuál fue el error', () => {
    // Lo que Fernando necesita saber es que no puede confiar en ese número.
    expect(avisoDeFalla(falla('falta_precio'))).toStrictEqual({
      titulo: 'No se puede calcular.',
      accion: 'Falta cargar un precio en la lista',
    })
  })

  test('cuando no hay nada que arreglar, no promete una pantalla', () => {
    expect(avisoDeFalla(falla('otro'))).toStrictEqual({
      titulo: 'No se puede calcular.',
      accion: 'El total es el de la última vez que se pudo',
    })
  })

  test('sin falla no hay aviso', () => {
    expect(avisoDeFalla(undefined)).toBe(null)
  })
})
