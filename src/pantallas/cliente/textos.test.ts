import { describe, expect, test } from 'vitest'
import { avisoDeCuit, avisoDeVinculado, SIN_NOMBRE, tituloDeSugerencias } from './textos.ts'

describe('el aviso del CUIT', () => {
  test('vacio no avisa nada: todavia no escribio', () => {
    expect(avisoDeCuit('')).toBeNull()
    expect(avisoDeCuit('   ')).toBeNull()
  })

  test('completo no avisa', () => {
    expect(avisoDeCuit('20123456789')).toBeNull()
    expect(avisoDeCuit('20-12345678-9')).toBeNull()
  })

  test('incompleto dice cuantos digitos hay y cuantos van', () => {
    expect(avisoDeCuit('2012345678')).toBe('El CUIT tiene 10 dígitos y tiene que tener 11.')
  })

  test('con uno solo va en singular', () => {
    expect(avisoDeCuit('2')).toBe('El CUIT tiene 1 dígito y tiene que tener 11.')
  })

  test('de mas tambien avisa', () => {
    expect(avisoDeCuit('201234567890')).toBe('El CUIT tiene 12 dígitos y tiene que tener 11.')
  })
})

describe('el titulo de las sugerencias', () => {
  test('uno solo va en singular', () => {
    expect(tituloDeSugerencias(1)).toBe('1 cliente ya cargado con ese nombre')
  })

  test('varios van en plural', () => {
    expect(tituloDeSugerencias(3)).toBe('3 clientes ya cargados con ese nombre')
  })
})

describe('lo que se dice del guardado', () => {
  test('nombra la ficha, porque editar ahi le cambia el dato en todos lados', () => {
    expect(avisoDeVinculado('José Peña')).toBe('Se guarda en la ficha de José Peña.')
  })

  test('sin nombre se avisa que queda sin cliente, y no que no se puede seguir', () => {
    // La regla de CLAUDE.md: nunca se lo bloquea. El boton funciona igual.
    expect(SIN_NOMBRE).toContain('Podés volver')
    expect(SIN_NOMBRE).not.toMatch(/no pod|obligatorio|falta/i)
  })
})
