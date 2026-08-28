import { describe, expect, test } from 'vitest'
import type { EstadoDelTramo } from './logica.ts'
import {
  agregarEnLaPared,
  anchoDelRincon,
  avisoDelAncho,
  contadorDeTramo,
  enCentimetros,
  etiquetaDeBloque,
  NOMBRE_DE_TIPO,
  tituloDeLaHoja,
  tituloDeTramo,
} from './textos.ts'

// La regla de DECISIONES-TECNICAS 0: los textos con una cantidad adentro se
// prueban enteros, no por partes.

const estado = (pared: number, ocupado: number): EstadoDelTramo => ({
  pared,
  ocupado,
  libre: pared - ocupado,
  sinPared: pared <= 0,
})

// ─────────────────────────────────────────────────────────────────────────────
// El contador
// ─────────────────────────────────────────────────────────────────────────────

describe('el contador de ancho', () => {
  test('con espacio de sobra dice cuánto ocupó y cuánto queda', () => {
    expect(contadorDeTramo(estado(300, 90))).toStrictEqual({
      texto: 'Ocupaste 90 de 300 cm. Quedan 210.',
      esAviso: false,
    })
  })

  test('justo: la pared llena no es un aviso', () => {
    expect(contadorDeTramo(estado(300, 300))).toStrictEqual({
      texto: 'Ocupaste 300 de 300 cm. No queda lugar.',
      esAviso: false,
    })
  })

  test('pasado: dice por cuántos centímetros, y sí es un aviso', () => {
    expect(contadorDeTramo(estado(300, 320))).toStrictEqual({
      texto: 'Ocupaste 320 de 300 cm. Te pasaste 20.',
      esAviso: true,
    })
  })

  test('sin nada cargado dice cuánto entra', () => {
    expect(contadorDeTramo(estado(300, 0))).toStrictEqual({
      texto: 'Todavía no cargaste nada. Entran 300 cm.',
      esAviso: false,
    })
  })

  test('una pared sin ancho lo dice, en vez de mostrar "90 de 0 cm"', () => {
    expect(contadorDeTramo(estado(0, 90))).toStrictEqual({
      texto: 'Ocupaste 90 cm y esta pared no tiene ancho cargado. Cargalo en la pantalla anterior.',
      esAviso: true,
    })
    expect(contadorDeTramo(estado(0, 0)).texto).toBe(
      'Esta pared no tiene ancho cargado. Cargalo en la pantalla anterior.',
    )
  })

  test('el decimal de una unión compartida se lee con coma', () => {
    expect(contadorDeTramo(estado(300, 178.2)).texto).toBe(
      'Ocupaste 178,2 de 300 cm. Quedan 121,8.',
    )
  })
})

describe('las medidas para leer', () => {
  test('un entero se escribe entero', () => {
    expect(enCentimetros(300)).toBe('300')
    expect(enCentimetros(0)).toBe('0')
  })

  test('un decimal va con coma y con una sola cifra', () => {
    expect(enCentimetros(178.2)).toBe('178,2')
    expect(enCentimetros(89.1)).toBe('89,1')
    expect(enCentimetros(89.14)).toBe('89,1')
  })
})

// ─────────────────────────────────────────────────────────────────────────────
// Los títulos de las barras
// ─────────────────────────────────────────────────────────────────────────────

describe('el título de cada barra', () => {
  test('con una sola pared no hace falta aclarar cuál es', () => {
    expect(tituloDeTramo(0, 1, 300)).toStrictEqual({
      titulo: 'La pared · 300 cm de pared',
      aclaracion: null,
    })
  })

  test('con dos paredes, cada una dice cuál es respecto del rincón', () => {
    expect(tituloDeTramo(0, 2, 128)).toStrictEqual({
      titulo: 'Pared 1 · 128 cm de pared',
      aclaracion: 'Arranca en el rincón, con la sección del rincón puesta.',
    })
    expect(tituloDeTramo(1, 2, 28)).toStrictEqual({
      titulo: 'Pared 2 · 28 cm de pared',
      aclaracion: 'Sigue por la otra pared, del otro lado del rincón.',
    })
  })

  test('sin ancho cargado el título lo dice y no muestra un cero', () => {
    expect(tituloDeTramo(0, 1, 0).titulo).toBe('La pared · sin ancho de pared')
  })
})

describe('el botón de agregar', () => {
  test('con dos paredes dice a cuál va', () => {
    expect(agregarEnLaPared(0)).toBe('Agregar en la pared 1')
    expect(agregarEnLaPared(1)).toBe('Agregar en la pared 2')
  })
})

// ─────────────────────────────────────────────────────────────────────────────
// Los bloques y la hoja
// ─────────────────────────────────────────────────────────────────────────────

describe('lo que se lee de un cuerpo', () => {
  test('el bloque dice qué es y cuánto mide', () => {
    expect(etiquetaDeBloque('puertas', 90)).toBe('Puertas, 90 cm')
    expect(etiquetaDeBloque('esquinero', 56)).toBe('Rincón, 56 cm')
  })

  test('los seis tipos tienen nombre y ninguno dice "cuerpo"', () => {
    const nombres = Object.values(NOMBRE_DE_TIPO)
    expect(nombres).toHaveLength(6)
    expect(nombres.some((n) => /cuerpo/i.test(n))).toBe(false)
  })

  test('el título de la hoja nombra la pared solo cuando hay dos', () => {
    expect(tituloDeLaHoja('puertas', 0, 1)).toBe('Puertas')
    expect(tituloDeLaHoja('puertas', 1, 2)).toBe('Puertas · pared 2')
  })

  test('el rincón explica de dónde sale su ancho', () => {
    expect(anchoDelRincon(56)).toContain('56 cm')
    expect(anchoDelRincon(56)).toContain('no se edita')
  })
})

describe('el aviso del ancho que se está escribiendo', () => {
  test('un ancho bueno no tiene nada que aclarar', () => {
    expect(avisoDelAncho('90')).toBe(null)
  })

  test('vacío: dice que queda el último, no que se borró', () => {
    expect(avisoDelAncho('')).toBe('Sin un número, el ancho queda en el último que escribiste.')
  })

  test('cero: es distinto de vacío y se dice distinto', () => {
    expect(avisoDelAncho('0')).toBe(
      'Un ancho de 0 no es una sección. Queda el último que escribiste.',
    )
  })

  test('un ancho sin interior avisa con los dos números', () => {
    expect(avisoDelAncho('2')).toBe(
      'Con 2 cm no queda nada adentro: los dos laterales se comen 3,6 cm.',
    )
  })

  test('el límite exacto de los dos espesores todavía avisa', () => {
    // validarMueble rechaza `<= 3,6`, así que 4 ya está bien y 3 no.
    expect(avisoDelAncho('4')).toBe(null)
    expect(avisoDelAncho('3')).not.toBe(null)
  })
})
