import { describe, expect, test } from 'vitest'
import {
  avisoDeRedondeoDesactualizado,
  efectivoDeMueble,
  identificadorDeMueble,
  textoDeEditarMuebles,
  textoDeSugerencia,
} from './textos.ts'

describe('identificadorDeMueble', () => {
  test('nombre y medida, igual que la tarjeta de la pantalla 3', () => {
    expect(identificadorDeMueble({ nombre: 'Bajo mesada', alto: 74, profundidad: 56 })).toBe(
      'Bajo mesada · 74 × 56 cm',
    )
  })

  test('un nombre en blanco no deja el identificador vacio', () => {
    expect(identificadorDeMueble({ nombre: '   ', alto: 74, profundidad: 56 })).toBe(
      'Módulo · 74 × 56 cm',
    )
  })
})

describe('avisoDeRedondeoDesactualizado', () => {
  test('dice de cuanto a cuanto, mismo patron que "los precios cambiaron"', () => {
    expect(avisoDeRedondeoDesactualizado(500_000, 620_000)).toBe(
      'El redondeo quedó desactualizado · la cuenta pasó de $500.000 a $620.000',
    )
  })
})

describe('textoDeSugerencia', () => {
  test('el monto formateado con el signo de pesos', () => {
    expect(textoDeSugerencia(1_400_000)).toBe('$1.400.000')
  })
})

describe('efectivoDeMueble', () => {
  test('la frase completa, con el monto formateado', () => {
    expect(efectivoDeMueble(570_750)).toBe('Efectivo de este mueble: $570.750')
  })
})

describe('textoDeEditarMuebles', () => {
  test('con un solo mueble, dice "el mueble" a secas', () => {
    expect(textoDeEditarMuebles(1)).toBe('Editar el mueble')
  })

  test('con más de uno, aclara que es el primero: los demás se editan tocando su sección', () => {
    expect(textoDeEditarMuebles(2)).toBe('Editar el primer mueble')
    expect(textoDeEditarMuebles(3)).toBe('Editar el primer mueble')
  })
})
