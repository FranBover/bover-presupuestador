import { describe, expect, test } from 'vitest'
import { cuerpoPorDefecto, LISTA_CUADERNO, MULTIPLICADOR_MANO_OBRA } from '../../motor/motor.ts'
import type { Acabado, ListaPreciosGuardada, MuebleGuardado } from '../../datos/tipos.ts'
import {
  alEscribirMultiplicador,
  cadenaDesde,
  conDescripcion,
  cotizarCadaMueble,
  datosMuebleParaPdf,
  efectivoSinRedondear,
  interpretarMultiplicador,
  primeraFalla,
  redondeoDesactualizado,
  textoDeMultiplicador,
  valorElegido,
} from './logica.ts'

function unMueble(extra: Partial<MuebleGuardado> = {}): MuebleGuardado {
  return {
    id: 'm1',
    nombre: 'Bajo mesada',
    arquetipo: 'bajo_mesada',
    alto: 74,
    profundidad: 56,
    tramos: [
      {
        anchoEspacio: 90,
        cuerpos: [cuerpoPorDefecto('c1', 'puertas', 90)],
        uniones: [],
        extremoIzq: 'oculto',
        extremoDer: 'oculto',
      },
    ],
    acabadoInterior: 'blanco',
    acabadoExterior: 'blanco',
    cierreSuavePuertas: false,
    cierreSuaveCajones: false,
    llevaManijas: true,
    llevaZocalo: false,
    multiplicadorManoObra: MULTIPLICADOR_MANO_OBRA,
    ...extra,
  }
}

const lista: ListaPreciosGuardada = {
  id: 'l1',
  version: 1,
  vigenteDesde: LISTA_CUADERNO.vigenteDesde,
  nota: 'test',
  items: LISTA_CUADERNO.items,
}
const acabados: Acabado[] = []

// ─────────────────────────────────────────────────────────────────────────────
// Cotizar cada mueble por separado
// ─────────────────────────────────────────────────────────────────────────────

describe('cotizarCadaMueble', () => {
  test('devuelve una cotizacion por mueble, con sus propias lineas', () => {
    const [c1] = cotizarCadaMueble([unMueble()], lista, acabados)
    expect(c1.muebleId).toBe('m1')
    expect(c1.intento.ok).toBe(true)
    if (c1.intento.ok) {
      expect(c1.intento.cotizacion.lineas.length).toBeGreaterThan(0)
      expect(c1.intento.cotizacion.efectivo).toBeGreaterThan(0)
    }
  })

  test('un mueble roto no tira abajo a los demas', () => {
    // Un ancho de seccion de mas de 275 hace que el fondo no entre en ninguna
    // placa: DEUDA-MOTOR 18. Es el mismo limite que usa validarMueble.
    const roto = unMueble({
      id: 'm-roto',
      tramos: [
        {
          anchoEspacio: 300,
          cuerpos: [cuerpoPorDefecto('c1', 'puertas', 300)],
          uniones: [],
          extremoIzq: 'oculto',
          extremoDer: 'oculto',
        },
      ],
    })
    const cotizaciones = cotizarCadaMueble([unMueble(), roto], lista, acabados)
    expect(cotizaciones[0].intento.ok).toBe(true)
    expect(cotizaciones[1].intento.ok).toBe(false)
  })
})

describe('efectivoSinRedondear', () => {
  test('suma el efectivo de todos los muebles', () => {
    const cotizaciones = cotizarCadaMueble([unMueble({ id: 'a' }), unMueble({ id: 'b' })], lista, acabados)
    const suma = efectivoSinRedondear(cotizaciones)
    const [{ intento: i1 }, { intento: i2 }] = cotizaciones
    expect(i1.ok && i2.ok).toBe(true)
    if (i1.ok && i2.ok) {
      expect(suma).toBe(Math.round(i1.cotizacion.efectivo + i2.cotizacion.efectivo))
    }
  })

  test('null si algun mueble no se pudo cotizar: una suma parcial mentiria', () => {
    const roto = unMueble({
      id: 'm-roto',
      tramos: [
        {
          anchoEspacio: 300,
          cuerpos: [cuerpoPorDefecto('c1', 'puertas', 300)],
          uniones: [],
          extremoIzq: 'oculto',
          extremoDer: 'oculto',
        },
      ],
    })
    const cotizaciones = cotizarCadaMueble([unMueble(), roto], lista, acabados)
    expect(efectivoSinRedondear(cotizaciones)).toBe(null)
  })
})

describe('primeraFalla', () => {
  test('undefined cuando todos los muebles se pudieron cotizar', () => {
    const cotizaciones = cotizarCadaMueble([unMueble()], lista, acabados)
    expect(primeraFalla(cotizaciones)).toBeUndefined()
  })

  test('el motivo del primero que fallo', () => {
    const roto = unMueble({
      id: 'm-roto',
      tramos: [
        {
          anchoEspacio: 300,
          cuerpos: [cuerpoPorDefecto('c1', 'puertas', 300)],
          uniones: [],
          extremoIzq: 'oculto',
          extremoDer: 'oculto',
        },
      ],
    })
    const cotizaciones = cotizarCadaMueble([unMueble(), roto], lista, acabados)
    expect(primeraFalla(cotizaciones)?.motivo).toBe('otro')
  })
})

// ─────────────────────────────────────────────────────────────────────────────
// La cadena de porcentajes, a partir de un monto elegido
// ─────────────────────────────────────────────────────────────────────────────

describe('cadenaDesde', () => {
  test('reproduce la escalera de pagos de Daniela Jerez: 2.000.000 → 2.420.000 → 2.904.000', () => {
    const { bancarizado, tarjeta } = cadenaDesde(2_000_000)
    expect(bancarizado).toBe(2_420_000)
    expect(tarjeta).toBe(2_904_000)
  })
})

describe('valorElegido', () => {
  test('sin redondeo elegido, es el efectivo en vivo', () => {
    expect(valorElegido(undefined, 500_000)).toBe(500_000)
  })

  test('con un redondeo elegido, gana ese', () => {
    expect(valorElegido(400_000, 500_000)).toBe(400_000)
  })

  test('sin poder calcular el efectivo, null', () => {
    expect(valorElegido(undefined, null)).toBe(null)
  })
})

describe('redondeoDesactualizado', () => {
  test('sin totalCobrado nunca esta desactualizado: no hay nada que proteger', () => {
    expect(
      redondeoDesactualizado({ totalCobrado: undefined, totalCobradoBasadoEn: undefined }, 500_000),
    ).toBe(false)
  })

  test('con totalCobrado y el mismo efectivo de base, no esta desactualizado', () => {
    expect(
      redondeoDesactualizado({ totalCobrado: 400_000, totalCobradoBasadoEn: 500_000 }, 500_000),
    ).toBe(false)
  })

  test('con totalCobrado y el efectivo movido, esta desactualizado', () => {
    expect(
      redondeoDesactualizado({ totalCobrado: 400_000, totalCobradoBasadoEn: 500_000 }, 600_000),
    ).toBe(true)
  })

  test('sin poder calcular el efectivo en vivo no se avisa de mas', () => {
    expect(
      redondeoDesactualizado({ totalCobrado: 400_000, totalCobradoBasadoEn: 500_000 }, null),
    ).toBe(false)
  })
})

// ─────────────────────────────────────────────────────────────────────────────
// Editar un mueble
// ─────────────────────────────────────────────────────────────────────────────

describe('conDescripcion', () => {
  test('cambia solo la descripcion del mueble pedido', () => {
    const muebles = [unMueble({ id: 'a' }), unMueble({ id: 'b' })]
    const editados = conDescripcion(muebles, 'a', 'Texto a mano')
    expect(editados.find((m) => m.id === 'a')?.descripcion).toBe('Texto a mano')
    expect(editados.find((m) => m.id === 'b')?.descripcion).toBeUndefined()
  })
})

describe('interpretarMultiplicador', () => {
  test('acepta decimales, sin redondear a entero', () => {
    expect(interpretarMultiplicador('2.5')).toBe(2.5)
    expect(interpretarMultiplicador('2,5')).toBe(2.5)
  })

  test('rechaza cero y negativos: cotizarian el mueble gratis o al reves', () => {
    expect(interpretarMultiplicador('0')).toBe(null)
    expect(interpretarMultiplicador('-1')).toBe(null)
  })

  test('un campo vacio no es un numero', () => {
    expect(interpretarMultiplicador('')).toBe(null)
  })
})

describe('alEscribirMultiplicador y textoDeMultiplicador', () => {
  test('un numero valido se aplica al mueble correcto, y solo a ese', () => {
    const muebles = [unMueble({ id: 'a' }), unMueble({ id: 'b' })]
    const { muebles: editados, escrito } = alEscribirMultiplicador(muebles, 'a', '3')
    expect(editados.find((m) => m.id === 'a')?.multiplicadorManoObra).toBe(3)
    expect(editados.find((m) => m.id === 'b')?.multiplicadorManoObra).toBe(MULTIPLICADOR_MANO_OBRA)
    expect(escrito).toStrictEqual({ muebleId: 'a', texto: '3' })
  })

  test('un campo a medio borrar no toca el multiplicador guardado', () => {
    const muebles = [unMueble({ id: 'a', multiplicadorManoObra: 2.5 })]
    const { muebles: editados, escrito } = alEscribirMultiplicador(muebles, 'a', '')
    expect(editados[0].multiplicadorManoObra).toBe(2.5)
    expect(escrito.texto).toBe('')
  })

  test('textoDeMultiplicador prioriza lo tipeado del mueble que corresponde', () => {
    const muebles = [unMueble({ id: 'a', multiplicadorManoObra: 2.5 }), unMueble({ id: 'b' })]
    expect(textoDeMultiplicador(muebles, 'a', { muebleId: 'a', texto: '3' })).toBe('3')
    // Lo tipeado en OTRO mueble no se cuela en este campo.
    expect(textoDeMultiplicador(muebles, 'b', { muebleId: 'a', texto: '3' })).toBe(
      String(MULTIPLICADOR_MANO_OBRA),
    )
    expect(textoDeMultiplicador(muebles, 'a', null)).toBe('2.5')
  })
})

// ─────────────────────────────────────────────────────────────────────────────
// Los datos de cada mueble para el PDF (tarea 4.3)
// ─────────────────────────────────────────────────────────────────────────────

describe('datosMuebleParaPdf', () => {
  const acabadosDePrueba: Acabado[] = [
    {
      id: 'blanco',
      nombre: 'Blanco',
      colorHex: '#FFFFFF',
      codigoPrecio: 'melamina_blanca',
      esBlanco: true,
      confianzaPrecio: 'inferido',
      origen: 'test',
    },
  ]

  test('usa la descripcion generada cuando el mueble no tiene una editada', () => {
    const datos = datosMuebleParaPdf(unMueble(), acabadosDePrueba)
    expect(datos.identificador).toBe('Bajo mesada · 74 × 56 cm')
    expect(datos.descripcion.length).toBeGreaterThan(0)
    expect(datos.acabadoInterior).toBe('Blanco')
    expect(datos.acabadoExterior).toBe('Blanco')
  })

  test('prioriza la descripcion editada a mano sobre la generada', () => {
    const datos = datosMuebleParaPdf(
      unMueble({ descripcion: 'Descripción escrita a mano' }),
      acabadosDePrueba,
    )
    expect(datos.descripcion).toBe('Descripción escrita a mano')
  })

  test('un acabado que no esta en el catalogo se muestra con un guion, no rompe', () => {
    const datos = datosMuebleParaPdf(unMueble(), [])
    expect(datos.acabadoInterior).toBe('—')
    expect(datos.acabadoExterior).toBe('—')
  })
})
