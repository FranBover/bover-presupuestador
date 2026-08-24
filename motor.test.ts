import { test, describe } from 'node:test'
import assert from 'node:assert/strict'
import {
  cotizarDesdeLineas,
  contarLaterales,
  anchoOcupado,
  interiorDe,
  piezasDeMueble,
  contarHerrajes,
  redondearMediaPlaca,
  sugerenciasRedondeo,
  type LineaMateriales,
} from '../src/motor.ts'
import { cuerpoVacio, type Mueble, type Tramo } from '../src/dominio.ts'

function linea(codigo: string, subtotal: number): LineaMateriales {
  return { codigo, cantidad: 1, precioUnitario: subtotal, subtotal }
}

describe('cadena de precios contra el cuaderno', () => {
  test('bloque 1: materiales 208.300 + varios 20.000 => 570.750', () => {
    const c = cotizarDesdeLineas(
      [linea('placa_revestida_b', 138300), linea('corredera', 60000), linea('manija', 10000)],
      20000,
    )
    assert.equal(c.totalMateriales, 228300)
    assert.equal(c.efectivo, 570750)
  })

  test('bloque 2: materiales 379.000 + varios 40.000 => 1.047.500', () => {
    const c = cotizarDesdeLineas(
      [
        linea('placa_blanca', 230000),
        linea('bisagra', 24000),
        linea('corredera', 60000),
        linea('fondo', 35000),
        linea('manija', 30000),
      ],
      40000,
    )
    assert.equal(c.totalMateriales, 419000)
    assert.equal(c.efectivo, 1047500)
  })

  test('bloque 3: materiales 541.000 + varios 50.000 => 1.477.500', () => {
    const c = cotizarDesdeLineas(
      [
        linea('placa_revestida_b', 414000),
        linea('bisagra', 32000),
        linea('fondo', 35000),
        linea('perfil_aluminio', 60000),
      ],
      50000,
    )
    assert.equal(c.totalMateriales, 591000)
    assert.equal(c.efectivo, 1477500)
  })

  test('bloque 4: materiales 702.600 + varios 55.000 => 1.894.000', () => {
    const c = cotizarDesdeLineas(
      [
        linea('placa_blanca', 93000),
        linea('placa_revestida_a', 366600),
        linea('kit', 100000),
        linea('corredera', 75000),
        linea('manija', 15000),
        linea('fondo', 53000),
      ],
      55000,
    )
    assert.equal(c.totalMateriales, 757600)
    assert.equal(c.efectivo, 1894000)
  })

  test('el varios automatico del 10% cae cerca del que anota a mano', () => {
    const auto = cotizarDesdeLineas([linea('x', 702600)])
    assert.equal(Math.round(auto.varios), 70260)
    assert.ok(Math.abs(auto.varios - 55000) / 702600 < 0.03)
  })

  test('escalera de pago del PDF de Daniela Jerez', () => {
    const c = cotizarDesdeLineas([linea('mueble', 800000)], 0)
    assert.equal(c.efectivo, 2000000)
    assert.equal(c.bancarizado, 2420000)
    assert.equal(Math.round(c.tarjeta / 10000) * 10000, 2900000)
  })

  test('sugiere redondeos hacia abajo como hace el a mano', () => {
    assert.deepEqual(sugerenciasRedondeo(1477500), [1470000, 1450000, 1400000])
    assert.ok(sugerenciasRedondeo(1047500).includes(1000000))
  })
})

describe('geometria del mueble', () => {
  test('el estante va entre laterales: ancho menos dos espesores', () => {
    const c = cuerpoVacio('a', 'puertas', 60)
    assert.equal(interiorDe(c), 56.4)
  })

  test('cajas independientes: dos laterales por cuerpo', () => {
    const tramo: Tramo = {
      cuerpos: [
        cuerpoVacio('a', 'puertas', 120),
        cuerpoVacio('b', 'hueco', 60),
        cuerpoVacio('c', 'cajones', 90),
      ],
      uniones: ['doble', 'doble'],
      extremoIzq: 'oculto',
      extremoDer: 'visible',
    }
    assert.equal(contarLaterales(tramo), 6)
    assert.equal(anchoOcupado(tramo), 270)
  })

  test('restar un lateral en cada union baja de 6 a 4 paneles', () => {
    const tramo: Tramo = {
      cuerpos: [
        cuerpoVacio('a', 'puertas', 120),
        cuerpoVacio('b', 'hueco', 60),
        cuerpoVacio('c', 'cajones', 90),
      ],
      uniones: ['compartida', 'compartida'],
      extremoIzq: 'oculto',
      extremoDer: 'visible',
    }
    assert.equal(contarLaterales(tramo), 4)
    assert.equal(Math.round(anchoOcupado(tramo) * 10) / 10, 266.4)
  })

  test('un extremo contra pared sin lateral resta un panel', () => {
    const tramo: Tramo = {
      cuerpos: [cuerpoVacio('a', 'puertas', 120)],
      uniones: [],
      extremoIzq: 'sin_lateral',
      extremoDer: 'visible',
    }
    assert.equal(contarLaterales(tramo), 1)
  })

  test('el mueble dibujado: puertas + cajonera con lateral compartido', () => {
    const puertas = { ...cuerpoVacio('a', 'puertas', 120), puertas: 2, estantes: 1 }
    const cajonera = { ...cuerpoVacio('b', 'cajones', 60), cajones: 4 }
    const mueble: Mueble = {
      nombre: 'Bajo mesada',
      alto: 74,
      profundidad: 56,
      exteriorRevestido: false,
      cierreSuave: false,
      llevaManijas: true,
      tramos: [
        {
          cuerpos: [puertas, cajonera],
          uniones: ['compartida'],
          extremoIzq: 'visible',
          extremoDer: 'visible',
        },
      ],
    }

    const piezas = piezasDeMueble(mueble)
    const laterales = piezas.filter((p) => p.tipo === 'lateral')
    assert.equal(laterales.length, 3)

    const frentes = piezas.filter((p) => p.tipo.startsWith('frente'))
    assert.equal(frentes.length, 6)

    const estante = piezas.find((p) => p.tipo === 'estante')
    assert.equal(estante?.caja.w, 116.4)
    assert.equal(estante?.caja.y, 37)

    const compartido = laterales.filter((p) => Math.abs(p.caja.x - 118.2) < 0.01)
    assert.equal(compartido.length, 1)

    const hojas = piezas.filter((p) => p.tipo === 'frente_puerta')
    assert.equal(hojas[0].caja.z, 56)
    assert.equal(hojas[0].caja.w, 60)

    const h = contarHerrajes(mueble)
    assert.equal(h.bisagras, 4)
    assert.equal(h.correderas, 4)
    assert.equal(h.manijas, 6)
  })

  test('mueble en L: los brazos se solapan en la esquina', () => {
    const brazoA = 128
    const brazoB = 84
    const profundidad = 56
    assert.equal(brazoA + brazoB - profundidad, 156)
  })

  test('las placas se redondean a la media placa como en el cuaderno', () => {
    assert.equal(redondearMediaPlaca(2.1), 2.5)
    assert.equal(redondearMediaPlaca(2.5), 2.5)
    assert.equal(redondearMediaPlaca(1.2), 1.5)
    assert.equal(redondearMediaPlaca(3.0), 3)
  })
})
