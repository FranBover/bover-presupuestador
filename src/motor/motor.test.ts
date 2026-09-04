import { test, describe, expect } from 'vitest'
import {
  cotizarDesdeLineas,
  contarLaterales,
  anchoOcupado,
  anchoUtilDe,
  medidasDelRincon,
  rinconDe,
  interiorDe,
  piezasDeMueble,
  contarHerrajes,
  redondearMediaPlaca,
  sugerenciasRedondeo,
  validarMueble,
  consumoPlacas,
  cotizarMueble,
  descripcionMueble,
  entraEnLaPlaca,
  PiezaQueNoEntra,
  type LineaMateriales,
} from './motor.ts'
import { LISTA_CUADERNO } from './precios.ts'
import {
  cuerpoVacio,
  cuerpoPorDefecto,
  ALTURA_ZOCALO,
  ANCHO_PUERTA_RINCON_SUGERIDO,
  HOLGURA_FRENTE,
  ESPESOR,
  ALTO_FAJA_SUPERIOR,
  areaCorte,
  medidasCorte,
  type Cuerpo,
  type Pieza,
  type Mueble,
  type Tramo,
  type Union,
  type Extremo,
} from './dominio.ts'

function linea(codigo: string, subtotal: number): LineaMateriales {
  return { codigo, cantidad: 1, precioUnitario: subtotal, subtotal }
}

describe('cadena de precios contra el cuaderno', () => {
  test('bloque 1: materiales 208.300 + varios 20.000 => 570.750', () => {
    const c = cotizarDesdeLineas(
      [linea('placa_revestida_b', 138300), linea('corredera', 60000), linea('manija', 10000)],
      20000,
    )
    expect(c.totalMateriales).toBe(228300)
    expect(c.efectivo).toBe(570750)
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
    expect(c.totalMateriales).toBe(419000)
    expect(c.efectivo).toBe(1047500)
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
    expect(c.totalMateriales).toBe(591000)
    expect(c.efectivo).toBe(1477500)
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
    expect(c.totalMateriales).toBe(757600)
    expect(c.efectivo).toBe(1894000)
  })

  test('el varios automatico del 10% cae cerca del que anota a mano', () => {
    const auto = cotizarDesdeLineas([linea('x', 702600)])
    expect(Math.round(auto.varios)).toBe(70260)
    expect(Math.abs(auto.varios - 55000) / 702600 < 0.03).toBe(true)
  })

  test('escalera de pago del PDF de Daniela Jerez', () => {
    const c = cotizarDesdeLineas([linea('mueble', 800000)], 0)
    expect(c.efectivo).toBe(2000000)
    expect(c.bancarizado).toBe(2420000)
    expect(Math.round(c.tarjeta / 10000) * 10000).toBe(2900000)
  })

  test('sugiere redondeos hacia abajo como hace el a mano', () => {
    expect(sugerenciasRedondeo(1477500)).toStrictEqual([1470000, 1450000, 1400000])
    expect(sugerenciasRedondeo(1047500).includes(1000000)).toBe(true)
  })
})

describe('geometria del mueble', () => {
  test('el estante va entre laterales: ancho menos dos espesores', () => {
    const c = cuerpoVacio('a', 'puertas', 60)
    expect(interiorDe(c)).toBe(56.4)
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
      profundidad: 56,
    }
    expect(contarLaterales(tramo)).toBe(6)
    expect(anchoOcupado(tramo, 56)).toBe(270)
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
      profundidad: 56,
    }
    expect(contarLaterales(tramo)).toBe(4)
    expect(Math.round(anchoOcupado(tramo, 56) * 10) / 10).toBe(266.4)
  })

  test('un extremo contra pared sin lateral resta un panel', () => {
    const tramo: Tramo = {
      cuerpos: [cuerpoVacio('a', 'puertas', 120)],
      uniones: [],
      extremoIzq: 'sin_lateral',
      extremoDer: 'visible',
      profundidad: 56,
    }
    expect(contarLaterales(tramo)).toBe(1)
  })

  test('el mueble dibujado: puertas + cajonera con lateral compartido', () => {
    const puertas = { ...cuerpoVacio('a', 'puertas', 120), puertas: 2, estantes: 1 }
    const cajonera = { ...cuerpoVacio('b', 'cajones', 60), cajones: 4 }
    const mueble: Mueble = {
      nombre: 'Bajo mesada',
      alto: 74,
      profundidad: 56,
      exteriorRevestido: false,
      cierreSuavePuertas: false,
      cierreSuaveCajones: false,
      llevaManijas: true,
      tramos: [
        {
          cuerpos: [puertas, cajonera],
          uniones: ['compartida'],
          extremoIzq: 'visible',
          extremoDer: 'visible',
          profundidad: 56,
        },
      ],
    }

    const piezas = piezasDeMueble(mueble)
    const laterales = piezas.filter((p) => p.tipo === 'lateral')
    expect(laterales.length).toBe(3)

    const frentes = piezas.filter((p) => p.tipo.startsWith('frente'))
    expect(frentes.length).toBe(6)

    const estante = piezas.find((p) => p.tipo === 'estante')
    expect(estante?.caja.w).toBe(116.4)
    expect(estante?.caja.y).toBe(37)

    const compartido = laterales.filter((p) => Math.abs(p.caja.x - 118.2) < 0.01)
    expect(compartido.length).toBe(1)

    const hojas = piezas.filter((p) => p.tipo === 'frente_puerta')
    expect(hojas[0].caja.z).toBe(56)
    // 59,55 y no 60. El cuerpo mide 120, pero su union derecha es compartida,
    // asi que el frente llega hasta el eje del panel compartido: 120 - 0,9 =
    // 119,1, repartido entre dos hojas. El 60 de antes tenia adentro el solape
    // de DEUDA-MOTOR 5, donde esta hoja se pisaba 1,8 cm con el frente del
    // cajon de al lado. No volver a ponerlo en 60.
    expect(hojas[0].caja.w).toBe(59.55)

    const h = contarHerrajes(mueble)
    expect(h.bisagras).toBe(4)
    expect(h.correderas).toBe(4)
    expect(h.manijas).toBe(6)
  })

  test('mueble en L: los brazos se solapan en la esquina', () => {
    const brazoA = 128
    const brazoB = 84
    const profundidad = 56
    expect(brazoA + brazoB - profundidad).toBe(156)
  })

  test('las placas se redondean a la media placa como en el cuaderno', () => {
    expect(redondearMediaPlaca(2.1)).toBe(2.5)
    expect(redondearMediaPlaca(2.5)).toBe(2.5)
    expect(redondearMediaPlaca(1.2)).toBe(1.5)
    expect(redondearMediaPlaca(3.0)).toBe(3)
  })
})

describe('el bajo mesada no lleva techo: lleva dos fajas', () => {
  // Arriba de un bajo mesada va el marmol, apoyado en los laterales. No hay
  // techo de placa: hay dos fajas estructurales, una al frente y otra al
  // fondo, que le dan escuadra y tope a las puertas.
  const bajoMesada = (extra: Partial<Cuerpo> = {}): Mueble => ({
    nombre: 'Bajo mesada',
    arquetipo: 'bajo_mesada',
    alto: 74,
    profundidad: 56,
    exteriorRevestido: false,
    cierreSuavePuertas: false,
    cierreSuaveCajones: false,
    llevaManijas: false,
    tramos: [
      {
        cuerpos: [{ ...cuerpoVacio('a', 'puertas', 80), puertas: 2, ...extra }],
        uniones: [],
        extremoIzq: 'visible',
        extremoDer: 'visible',
        profundidad: 56,
      },
    ],
  })

  test('no emite techo: emite dos faja_superior en su lugar', () => {
    const piezas = piezasDeMueble(bajoMesada())
    expect(piezas.filter((p) => p.tipo === 'techo').length).toBe(0)
    expect(piezas.filter((p) => p.tipo === 'faja_superior').length).toBe(2)
  })

  test('cada faja va de canto: mide lo mismo de ancho que el techo, 10 de alto y el espesor de la placa de profundidad', () => {
    const fajas = piezasDeMueble(bajoMesada()).filter((p) => p.tipo === 'faja_superior')
    const anchoDelTecho = 80 - 2 * ESPESOR
    for (const f of fajas) {
      expect(f.caja.w).toBe(anchoDelTecho)
      expect(f.caja.h).toBe(ALTO_FAJA_SUPERIOR)
      expect(f.caja.d).toBe(ESPESOR)
      expect(f.espesorEje).toBe('z')
      expect(f.visible).toBe(false)
      expect(f.vetaVertical).toBe(false)
      expect(f.material).toBe('blanca')
    }
  })

  test('las dos fajas van arriba de todo, una pegada al fondo y la otra al frente, detrás de las puertas', () => {
    const fajas = piezasDeMueble(bajoMesada()).filter((p) => p.tipo === 'faja_superior')
    for (const f of fajas) {
      expect(f.caja.y).toBe(74 - ALTO_FAJA_SUPERIOR)
    }
    const zetas = fajas.map((p) => p.caja.z).sort((a, b) => a - b)
    expect(zetas).toStrictEqual([0, 56 - ESPESOR])
  })

  test('un cuerpo sin techo (llevaTecho: false) tampoco lleva faja', () => {
    const piezas = piezasDeMueble(bajoMesada({ llevaTecho: false }))
    expect(piezas.some((p) => p.tipo === 'techo' || p.tipo === 'faja_superior')).toBe(false)
  })

  test('sin arquetipo, sigue llevando el techo entero de siempre', () => {
    const sinArquetipo: Mueble = {
      nombre: 'Bajo mesada',
      alto: 74,
      profundidad: 56,
      exteriorRevestido: false,
      cierreSuavePuertas: false,
      cierreSuaveCajones: false,
      llevaManijas: false,
      tramos: [
        {
          cuerpos: [{ ...cuerpoVacio('a', 'puertas', 80), puertas: 2 }],
          uniones: [],
          extremoIzq: 'visible',
          extremoDer: 'visible',
          profundidad: 56,
        },
      ],
    }
    const piezas = piezasDeMueble(sinArquetipo)
    const techo = piezas.find((p) => p.tipo === 'techo')
    expect(techo?.caja.d).toBe(56)
    expect(piezas.filter((p) => p.tipo === 'faja_superior').length).toBe(0)
  })

  test('otro arquetipo (placard) tambien sigue llevando el techo entero', () => {
    const placard: Mueble = { ...bajoMesada(), arquetipo: 'placard' }
    const piezas = piezasDeMueble(placard)
    expect(piezas.filter((p) => p.tipo === 'techo').length).toBe(1)
    expect(piezas.filter((p) => p.tipo === 'faja_superior').length).toBe(0)
  })

  test('las dos fajas ocupan menos placa que el techo que reemplazan', () => {
    const fajas = piezasDeMueble(bajoMesada()).filter((p) => p.tipo === 'faja_superior')
    const areaFajas = fajas.reduce((a, p) => a + areaCorte(p), 0)
    const anchoDelTecho = 80 - 2 * ESPESOR
    const areaTechoQueReemplazan = anchoDelTecho * 56
    expect(areaFajas).toBeCloseTo(anchoDelTecho * ALTO_FAJA_SUPERIOR * 2, 10)
    expect(areaFajas).toBeLessThan(areaTechoQueReemplazan)
  })

  test('con dos cuerpos con techo en el mismo tramo, salen cuatro fajas', () => {
    const dosCuerpos: Mueble = {
      ...bajoMesada(),
      tramos: [
        {
          cuerpos: [
            { ...cuerpoVacio('a', 'puertas', 80), puertas: 2 },
            { ...cuerpoVacio('b', 'cajones', 60), cajones: 3 },
          ],
          uniones: ['doble'],
          extremoIzq: 'visible',
          extremoDer: 'visible',
          profundidad: 56,
        },
      ],
    }
    const piezas = piezasDeMueble(dosCuerpos)
    expect(piezas.filter((p) => p.tipo === 'faja_superior').length).toBe(4)
    expect(piezas.filter((p) => p.tipo === 'techo').length).toBe(0)
  })
})

describe('cuerpo esquinero: un solo modulo en L', () => {
  // El rincon real es el que arma Fernando en el taller: el rectangulo ciego
  // del vertice mas un brazo sobre cada pared, del ancho de la hoja de esa
  // pared. Las dos hojas se encuentran en el vertice de adentro de la L.
  //
  // extremoIzq va en 'oculto', como lo deja `extremosDe('esquina')` de verdad
  // (mueble/logica.ts). Con un solo tramo, la profundidad del brazo vecino
  // cae en la propia: 56 de los dos lados.
  const esquinero = (extra: Partial<Cuerpo> = {}): Mueble => ({
    nombre: 'Esquinero',
    alto: 200,
    profundidad: 56,
    exteriorRevestido: false,
    cierreSuavePuertas: false,
    cierreSuaveCajones: false,
    llevaManijas: false,
    tramos: [
      {
        cuerpos: [
          { ...cuerpoVacio('c', 'esquinero', 90), estantes: 2, anchoPuertaEsquinero: 45, ...extra },
        ],
        uniones: [],
        extremoIzq: 'oculto',
        extremoDer: 'visible',
        profundidad: 56,
      },
    ],
  })

  const de = (m: Mueble, tipo: Pieza['tipo']) => piezasDeMueble(m).filter((p) => p.tipo === tipo)

  test('ocupa sobre cada pared el rincon ciego mas su puerta', () => {
    const c = { ...cuerpoVacio('c', 'esquinero', 90), anchoPuertaEsquinero: 45 }
    // Pared 1 de 60 de profundidad, pared 2 de 57.
    const m = medidasDelRincon(c, 60, 57)
    expect(m.pared1).toBe(57 + 45)
    expect(m.pared2).toBe(60 + 45)
    expect(m.puerta2).toBe(45)

    const conSegunda = medidasDelRincon({ ...c, anchoPuertaEsquinero2: 30 }, 60, 57)
    expect(conSegunda.pared1).toBe(102)
    expect(conSegunda.pared2).toBe(90)

    // Sin puerta no hay brazos: queda el rectangulo ciego solo.
    const ciego = medidasDelRincon(cuerpoVacio('c', 'esquinero', 90), 60, 57)
    expect(ciego.pared1).toBe(57)
    expect(ciego.pared2).toBe(60)
  })

  test('anchoUtilDe y anchoOcupado usan lo que ocupa sobre la pared 1', () => {
    const c = { ...cuerpoVacio('c', 'esquinero', 90), anchoPuertaEsquinero: 45 }
    expect(anchoUtilDe(c, 57)).toBe(102)
    expect(anchoOcupado(esquinero().tramos[0], 56)).toBe(101)
  })

  test('dos laterales, uno en la punta de cada brazo, y ninguno en el vertice', () => {
    const laterales = de(esquinero(), 'lateral')
    expect(laterales).toHaveLength(2)
    const a = laterales.find((l) => l.espesorEje === 'x')!
    const b = laterales.find((l) => l.espesorEje === 'z')!
    // Punta del brazo de la pared 1: a 101 del vertice, con la profundidad de esa pared.
    expect(a.caja.x).toBeCloseTo(101 - ESPESOR, 10)
    expect(a.caja.d).toBe(56)
    expect(a.visible).toBe(true) // extremoDer 'visible' y es el ultimo cuerpo.
    // Punta del brazo de la pared 2: a 101 del vertice, con la profundidad de la otra.
    expect(b.caja.z).toBeCloseTo(101 - ESPESOR, 10)
    expect(b.caja.w).toBe(56)
    expect(b.caja.x).toBe(0)
    // Nada en x = 0: en el vertice la L sigue.
    expect(laterales.some((l) => l.espesorEje === 'x' && l.caja.x === 0)).toBe(false)
  })

  test('el piso sale en dos rectangulos que forman una L, no un cuadrado', () => {
    const piso = de(esquinero(), 'piso')
    expect(piso).toHaveLength(2)
    const [brazoA, brazoB] = piso
    // El brazo de la pared 1, del vertice al lateral, con la profundidad entera.
    expect(brazoA.caja).toMatchObject({ x: 0, z: 0, d: 56 })
    expect(brazoA.caja.w).toBeCloseTo(101 - ESPESOR, 10)
    // El de la pared 2 arranca donde termina el primero y llega hasta su lateral.
    expect(brazoB.caja).toMatchObject({ x: 0, z: 56, w: 56 })
    expect(brazoB.caja.z + brazoB.caja.d).toBeCloseTo(101 - ESPESOR, 10)
    const area = piso.reduce((a, p) => a + p.caja.w * p.caja.d, 0)
    expect(area).toBeLessThan(101 * 101)
  })

  test('con dos paredes de profundidad distinta, cada brazo usa la de su pared', () => {
    // Pared 1 de 60, pared 2 de 57. El rincon ciego mide 57 a lo largo de la
    // pared 1 —es lo que tapan los muebles de la pared 2— y 60 a lo largo de
    // la pared 2.
    const m: Mueble = {
      nombre: 'Esquinero en L',
      alto: 200,
      profundidad: 60,
      exteriorRevestido: false,
      cierreSuavePuertas: false,
      cierreSuaveCajones: false,
      llevaManijas: false,
      tramos: [
        {
          cuerpos: [{ ...cuerpoVacio('c', 'esquinero', 90), anchoPuertaEsquinero: 45 }],
          uniones: [],
          extremoIzq: 'oculto',
          extremoDer: 'visible',
          profundidad: 60,
        },
        {
          cuerpos: [cuerpoVacio('d', 'puertas', 72)],
          uniones: [],
          extremoIzq: 'oculto',
          extremoDer: 'visible',
          profundidad: 57,
        },
      ],
    }
    expect(rinconDe(m)?.medidas).toMatchObject({ pared1: 102, pared2: 105 })

    const piezas = piezasDeMueble(m).filter((p) => p.cuerpoId === 'c')
    const [brazoA, brazoB] = piezas.filter((p) => p.tipo === 'piso')
    expect(brazoA.caja.w).toBeCloseTo(102 - ESPESOR, 10)
    expect(brazoA.caja.d).toBe(60)
    expect(brazoB.caja).toMatchObject({ z: 60, w: 57 })
    expect(brazoB.caja.z + brazoB.caja.d).toBeCloseTo(105 - ESPESOR, 10)

    const lateralA = piezas.find((p) => p.tipo === 'lateral' && p.espesorEje === 'x')!
    const lateralB = piezas.find((p) => p.tipo === 'lateral' && p.espesorEje === 'z')!
    expect(lateralA.caja.d).toBe(60)
    expect(lateralB.caja.w).toBe(57)
    expect(lateralB.caja.z).toBeCloseTo(105 - ESPESOR, 10)
  })

  test('cada estante es una L retranqueada 2 cm de los dos frentes', () => {
    const estantes = de(esquinero(), 'estante')
    // 2 estantes x 2 rectangulos.
    expect(estantes).toHaveLength(4)
    const [brazoA, brazoB] = estantes
    expect(brazoA.caja.d).toBe(54)
    expect(brazoB.caja.z).toBe(54)
    expect(brazoB.caja.w).toBe(54)
    expect(brazoB.caja.z + brazoB.caja.d).toBeCloseTo(101 - ESPESOR, 10)
  })

  test('el techo de un placard tambien es una L', () => {
    const techo = de(esquinero(), 'techo')
    expect(techo).toHaveLength(2)
    for (const t of techo) expect(t.caja.y).toBeCloseTo(200 - ESPESOR, 10)
  })

  test('sin ancho de puerta queda una caja ciega: sin brazos y sin frente', () => {
    const m = esquinero({ anchoPuertaEsquinero: undefined })
    expect(anchoOcupado(m.tramos[0], 56)).toBe(56)
    expect(de(m, 'frente_puerta')).toHaveLength(0)
    // Un solo rectangulo de piso, cerrado por los dos laterales.
    const piso = de(m, 'piso')
    expect(piso).toHaveLength(1)
    expect(piso[0].caja.w).toBeCloseTo(56 - ESPESOR, 10)
    expect(piso[0].caja.d).toBeCloseTo(56 - ESPESOR, 10)
    expect(validarMueble(m).map((p) => p.codigo)).toContain('esquinero_sin_ancho_de_puerta')
  })

  test('el lateral que falta no depende de extremoIzq: el vertice nunca lo lleva', () => {
    const conExtremoVisible = esquinero()
    conExtremoVisible.tramos[0].extremoIzq = 'visible'
    expect(de(conExtremoVisible, 'lateral')).toHaveLength(2)
  })

  test('nunca lleva fondo, aunque el cuerpo tenga llevaFondo en true', () => {
    // Se amura directo a las dos paredes de la esquina: no hay pieza que lo
    // cierre por atras. Es un hecho de la L, no una eleccion de Fernando.
    expect(de(esquinero({ llevaFondo: true }), 'fondo')).toHaveLength(0)
  })

  test('el vecino de la pared 1 arranca donde termina el brazo, y con union compartida se apoya en su lateral', () => {
    const conVecino = (union: Union): Mueble => {
      const m = esquinero()
      m.tramos[0].cuerpos.push({ ...cuerpoVacio('d', 'puertas', 60), puertas: 1 })
      m.tramos[0].uniones = [union]
      return m
    }
    const doble = piezasDeMueble(conVecino('doble'))
    const inicioDoble = Math.min(...doble.filter((p) => p.cuerpoId === 'd').map((p) => p.caja.x))
    expect(inicioDoble).toBeCloseTo(101, 10)
    expect(doble.filter((p) => p.tipo === 'lateral')).toHaveLength(4)

    const compartida = piezasDeMueble(conVecino('compartida'))
    const inicio = Math.min(...compartida.filter((p) => p.cuerpoId === 'd').map((p) => p.caja.x))
    expect(inicio).toBeCloseTo(101 - ESPESOR, 10)
    expect(compartida.filter((p) => p.tipo === 'lateral')).toHaveLength(3)
  })
})

/** Si dos cajas comparten volumen de verdad, no solo una cara. */
function sePisan(a: Pieza, b: Pieza): boolean {
  const solape = (a0: number, a1: number, b0: number, b1: number) =>
    Math.min(a1, b1) - Math.max(a0, b0) > 1e-6
  return (
    solape(a.caja.x, a.caja.x + a.caja.w, b.caja.x, b.caja.x + b.caja.w) &&
    solape(a.caja.y, a.caja.y + a.caja.h, b.caja.y, b.caja.y + b.caja.h) &&
    solape(a.caja.z, a.caja.z + a.caja.d, b.caja.z, b.caja.z + b.caja.d)
  )
}

describe('esquinero de un bajo mesada: las fajas bordean la L', () => {
  const bajoMesadaEsquinero = (extra: Partial<Cuerpo> = {}): Mueble => ({
    nombre: 'Bajo mesada esquinero',
    arquetipo: 'bajo_mesada',
    alto: 74,
    profundidad: 56,
    exteriorRevestido: false,
    cierreSuavePuertas: false,
    cierreSuaveCajones: false,
    llevaManijas: false,
    llevaZocalo: true,
    tramos: [
      {
        cuerpos: [
          { ...cuerpoVacio('c', 'esquinero', 90), estantes: 1, anchoPuertaEsquinero: 45, ...extra },
          { ...cuerpoVacio('d', 'puertas', 60), puertas: 1 },
        ],
        uniones: ['doble'],
        extremoIzq: 'oculto',
        extremoDer: 'visible',
        profundidad: 56,
      },
    ],
  })

  const fajasDe = (m: Mueble) =>
    piezasDeMueble(m).filter((p) => p.tipo === 'faja_superior' && p.cuerpoId === 'c')

  test('emite cuatro fajas y ningun techo: fondo y frente de cada brazo', () => {
    const piezas = piezasDeMueble(bajoMesadaEsquinero()).filter((p) => p.cuerpoId === 'c')
    expect(piezas.filter((p) => p.tipo === 'techo')).toHaveLength(0)
    const fajas = fajasDe(bajoMesadaEsquinero())
    expect(fajas).toHaveLength(4)
    expect(fajas.filter((f) => f.espesorEje === 'z')).toHaveLength(2)
    expect(fajas.filter((f) => f.espesorEje === 'x')).toHaveLength(2)
    for (const f of fajas) {
      expect(f.caja.y).toBe(74 - ALTO_FAJA_SUPERIOR)
      expect(f.caja.h).toBe(ALTO_FAJA_SUPERIOR)
      expect(f.visible).toBe(false)
    }
  })

  test('las dos de fondo van contra las paredes, y la de la pared 2 arranca un espesor despues para no pisar a la otra', () => {
    const fajas = fajasDe(bajoMesadaEsquinero())
    const fondoA = fajas.find((f) => f.espesorEje === 'z' && f.caja.z === 0)!
    const fondoB = fajas.find((f) => f.espesorEje === 'x' && f.caja.x === 0)!
    expect(fondoA.caja.w).toBeCloseTo(101 - ESPESOR, 10)
    expect(fondoB.caja.z).toBe(ESPESOR)
    expect(fondoB.caja.z + fondoB.caja.d).toBeCloseTo(101 - ESPESOR, 10)
  })

  test('las dos de frente se encuentran en el vertice de adentro, detras de las hojas', () => {
    const fajas = fajasDe(bajoMesadaEsquinero())
    const frenteA = fajas.find((f) => f.espesorEje === 'z' && f.caja.z !== 0)!
    const frenteB = fajas.find((f) => f.espesorEje === 'x' && f.caja.x !== 0)!
    // La de la pared 1 va del vertice de adentro (x = 56) hasta el lateral.
    expect(frenteA.caja.x).toBe(56)
    expect(frenteA.caja.z).toBeCloseTo(56 - ESPESOR, 10)
    expect(frenteA.caja.x + frenteA.caja.w).toBeCloseTo(101 - ESPESOR, 10)
    // La de la pared 2 va pegada a la anterior, cerrando la esquina.
    expect(frenteB.caja.x).toBeCloseTo(56 - ESPESOR, 10)
    expect(frenteB.caja.z).toBeCloseTo(56 - ESPESOR, 10)
    expect(frenteB.caja.z + frenteB.caja.d).toBeCloseTo(101 - ESPESOR, 10)
  })

  test('ninguna pieza del rincon se pisa con otra, ni con las del vecino', () => {
    // Laterales, piso, estante, fajas y hojas: todas cajas distintas que a lo
    // sumo se tocan por una cara. Es la verificacion de que la L esta bien
    // recortada, y es lo que la vista 3D despues dibuja.
    //
    // El zocalo queda afuera a proposito: se pisa con las puertas en TODO
    // mueble, no solo en el rincon, y eso es DEUDA-MOTOR 19, que espera una
    // respuesta de Fernando. Y se miran solo los pares donde entra el rincon:
    // el fondo de un cuerpo comun pisa 4 mm de sus propios laterales desde
    // el hito 1, y eso no es de esta prueba.
    const piezas = piezasDeMueble(bajoMesadaEsquinero()).filter((p) => p.tipo !== 'zocalo')
    for (const a of piezas.filter((p) => p.cuerpoId === 'c')) {
      for (const b of piezas) {
        if (a === b) continue
        expect(sePisan(a, b), `${a.tipo} de ${a.cuerpoId} contra ${b.tipo} de ${b.cuerpoId}`).toBe(
          false,
        )
      }
    }
  })

  test('un cuerpo esquinero sin techo tampoco lleva faja', () => {
    expect(fajasDe(bajoMesadaEsquinero({ llevaTecho: false }))).toHaveLength(0)
  })
})

describe('puertas del esquinero: dos hojas que se encuentran en el vertice de adentro', () => {
  const conEsquinero = (
    extra: Partial<Cuerpo> = {},
    extraMueble: Partial<Mueble> = {},
  ): Mueble => ({
    nombre: 'Esquinero',
    alto: 74,
    profundidad: 56,
    exteriorRevestido: false,
    cierreSuavePuertas: false,
    cierreSuaveCajones: false,
    llevaManijas: true,
    tramos: [
      {
        cuerpos: [{ ...cuerpoVacio('c', 'esquinero', 90), anchoPuertaEsquinero: 45, ...extra }],
        uniones: [],
        extremoIzq: 'visible',
        extremoDer: 'visible',
        profundidad: 56,
      },
    ],
    ...extraMueble,
  })

  const hojas = (m: Mueble) => piezasDeMueble(m).filter((p) => p.tipo === 'frente_puerta')

  test('emite dos frente_puerta, una en el frente de cada pared', () => {
    const [hoja1, hoja2] = hojas(conEsquinero())
    expect(hojas(conEsquinero())).toHaveLength(2)
    // La de la pared 1: superpuesta en z = profundidad, del vertice de adentro a la punta.
    expect(hoja1.espesorEje).toBe('z')
    expect(hoja1.caja).toMatchObject({ x: 56, z: 56, w: 45, d: ESPESOR, h: 74 })
    // La de la pared 2: superpuesta en x = profundidad de la otra pared, detras
    // del canto de la primera, hasta la punta de su brazo.
    expect(hoja2.espesorEje).toBe('x')
    expect(hoja2.caja).toMatchObject({ x: 56, w: ESPESOR, h: 74 })
    expect(hoja2.caja.z).toBeCloseTo(56 + ESPESOR, 10)
    expect(hoja2.caja.z + hoja2.caja.d).toBeCloseTo(101, 10)
    for (const h of [hoja1, hoja2]) expect(h.visible).toBe(true)
  })

  test('la segunda hoja se corta un espesor mas angosta: arranca detras del canto de la primera', () => {
    const [hoja1, hoja2] = hojas(conEsquinero())
    expect(medidasCorte(hoja1)).toStrictEqual([45, 74])
    const [ancho2, alto2] = medidasCorte(hoja2)
    expect(ancho2).toBeCloseTo(45 - ESPESOR, 10)
    expect(alto2).toBe(74)
  })

  test('sin anchoPuertaEsquinero2, el brazo de la pared 2 mide lo mismo que el de la 1', () => {
    expect(rinconDe(conEsquinero())?.medidas).toMatchObject({ pared1: 101, pared2: 101 })
  })

  test('con anchoPuertaEsquinero2 cargado, cada brazo usa su propio ancho', () => {
    const m = conEsquinero({ anchoPuertaEsquinero2: 30 })
    expect(rinconDe(m)?.medidas).toMatchObject({ pared1: 101, pared2: 86 })
    const [, hoja2] = hojas(m)
    expect(hoja2.caja.z + hoja2.caja.d).toBeCloseTo(86, 10)
  })

  // Regresion de DEUDA-MOTOR 4: el atajo de bisagrasPorPuerta multiplicaba
  // por cuerpo.puertas, que en un esquinero llegó a ser 0, y devolvía 0
  // bisagras. Ahora, sin override, el esquinero fija 4 en total: es el
  // herraje de plegado del rincón, no 2 por hoja según el alto.
  test('sin override, siempre 4 bisagras en total, sin importar el alto', () => {
    expect(contarHerrajes(conEsquinero({})).bisagras).toBe(4)
    const alto = conEsquinero({}, { alto: 150 })
    expect(contarHerrajes(alto).bisagras).toBe(4)
  })

  test('con bisagrasPorPuerta en 3 da 6 (2 hojas), no 0', () => {
    expect(contarHerrajes(conEsquinero({ bisagrasPorPuerta: 3 })).bisagras).toBe(6)
  })

  test('las dos hojas del esquinero cuentan dos manijas', () => {
    expect(contarHerrajes(conEsquinero({ bisagrasPorPuerta: 3 })).manijas).toBe(2)
  })
})

describe('frentes vecinos', () => {
  // Regresion de DEUDA-MOTOR 5. Antes, en una union compartida, la segunda
  // puerta iba de 60 a 120 y el primer frente de cajon de 118,2 a 178,2: se
  // pisaban los 1,8 cm del panel compartido.
  const dosCuerpos = (union: 'compartida' | 'doble'): Mueble => ({
    nombre: 'Bajo mesada',
    alto: 74,
    profundidad: 56,
    exteriorRevestido: false,
    cierreSuavePuertas: false,
    cierreSuaveCajones: false,
    llevaManijas: true,
    tramos: [
      {
        cuerpos: [
          { ...cuerpoVacio('a', 'puertas', 120), puertas: 2 },
          { ...cuerpoVacio('b', 'cajones', 60), cajones: 4 },
        ],
        uniones: [union],
        extremoIzq: 'visible',
        extremoDer: 'visible',
        profundidad: 56,
      },
    ],
  })

  const rangos = (m: Mueble) =>
    piezasDeMueble(m)
      .filter((p) => p.tipo.startsWith('frente'))
      .map((p) => [p.cuerpoId, p.caja.x, p.caja.x + p.caja.w] as const)

  test('con union compartida los frentes no comparten ni un milimetro', () => {
    const r = rangos(dosCuerpos('compartida'))
    const deA = r.filter(([id]) => id === 'a')
    const deB = r.filter(([id]) => id === 'b')
    const finA = Math.max(...deA.map(([, , fin]) => fin))
    const inicioB = Math.min(...deB.map(([, ini]) => ini))
    expect(finA).toBeLessThanOrEqual(inicioB + 1e-9)
    expect(finA).toBeCloseTo(119.1, 10)
    expect(inicioB).toBeCloseTo(119.1, 10)
  })

  test('ningun par de frentes se solapa, ni con union doble', () => {
    for (const union of ['compartida', 'doble'] as const) {
      const r = rangos(dosCuerpos(union))
      for (const [ida, ia, fa] of r) {
        for (const [idb, ib, fb] of r) {
          if (ida === idb) continue
          const solape = Math.min(fa, fb) - Math.max(ia, ib)
          expect(solape).toBeLessThanOrEqual(1e-9)
        }
      }
    }
  })

  test('con union doble los frentes se tocan en el borde, como antes', () => {
    const r = rangos(dosCuerpos('doble'))
    const finA = Math.max(...r.filter(([id]) => id === 'a').map(([, , f]) => f))
    const inicioB = Math.min(...r.filter(([id]) => id === 'b').map(([, i]) => i))
    expect(finA).toBeCloseTo(120, 10)
    expect(inicioB).toBeCloseTo(120, 10)
  })

  test('HOLGURA_FRENTE en cero no mueve ningun numero', () => {
    expect(HOLGURA_FRENTE).toBe(0)
  })
})

describe('la caja interior del cajon', () => {
  // Fernando arma la caja del cajon con cuatro placas de blanca de 18 mm y un
  // fondo de 3 mm: dos laterales, un contrafrente, un contrafondo y un fondo.
  // Antes el motor solo emitia el frente_cajon; ahora cada cajon sale con esas
  // cinco piezas mas, ocultas, ademas del frente de siempre.
  const conCajones = (cajones: number, extra: Partial<Mueble> = {}): Mueble => ({
    nombre: 'Cajonera',
    alto: 74,
    profundidad: 56,
    exteriorRevestido: true,
    cierreSuavePuertas: false,
    cierreSuaveCajones: false,
    llevaManijas: false,
    tramos: [
      {
        cuerpos: [{ ...cuerpoVacio('a', 'cajones', 60), cajones }],
        uniones: [],
        extremoIzq: 'visible',
        extremoDer: 'visible',
        profundidad: 56,
      },
    ],
    ...extra,
  })

  test('cada cajon genera 6 piezas: el frente y una caja de cinco', () => {
    const tiposDeCajon = [
      'frente_cajon',
      'lateral_cajon',
      'contrafrente_cajon',
      'contrafondo_cajon',
      'fondo_cajon',
    ]
    const deA = piezasDeMueble(conCajones(2)).filter((p) => p.cuerpoId === 'a')
    const delCajon = deA.filter((p) => tiposDeCajon.includes(p.tipo))
    // 2 cajones x 6 piezas cada uno.
    expect(delCajon.length).toBe(12)
    expect(delCajon.filter((p) => p.tipo === 'frente_cajon').length).toBe(2)
    expect(delCajon.filter((p) => p.tipo === 'lateral_cajon').length).toBe(4)
    expect(delCajon.filter((p) => p.tipo === 'contrafrente_cajon').length).toBe(2)
    expect(delCajon.filter((p) => p.tipo === 'contrafondo_cajon').length).toBe(2)
    expect(delCajon.filter((p) => p.tipo === 'fondo_cajon').length).toBe(2)
  })

  test('sin cajones, ninguna pieza de la caja', () => {
    const tiposDeCaja = [
      'frente_cajon',
      'lateral_cajon',
      'contrafrente_cajon',
      'contrafondo_cajon',
      'fondo_cajon',
    ]
    const piezas = piezasDeMueble(conCajones(0))
    expect(piezas.filter((p) => tiposDeCaja.includes(p.tipo)).length).toBe(0)
  })

  test('la caja va oculta: se cobra como blanca, y el fondo como fondo', () => {
    const piezas = piezasDeMueble(conCajones(1))
    const caja = piezas.filter((p) =>
      ['lateral_cajon', 'contrafrente_cajon', 'contrafondo_cajon', 'fondo_cajon'].includes(p.tipo),
    )
    expect(caja.length).toBe(5)
    for (const p of caja) expect(p.visible).toBe(false)
    for (const p of caja.filter((p) => p.tipo !== 'fondo_cajon')) expect(p.material).toBe('blanca')
    for (const p of caja.filter((p) => p.tipo === 'fondo_cajon')) expect(p.material).toBe('fondo')

    // El frente si sigue el acabado exterior: con exteriorRevestido, revestida.
    const frente = piezas.find((p) => p.tipo === 'frente_cajon')
    expect(frente?.material).toBe('revestida')
  })

  test('las medidas de la caja salen de las formulas del cuaderno', () => {
    // ancho 60: anchoInterno = 60 - 3,6 = 56,4; anchoCaja = 56,4 - 2,6 = 53,8.
    // profundidad 56: profundidadCaja = 56 - 5 = 51.
    // dos cajones en 74 de alto: altoFrente = 37; altoCaja = 37 - 5 = 32.
    const piezas = piezasDeMueble(conCajones(2))
    const delPrimero = (tipo: string) => piezas.filter((p) => p.tipo === tipo && p.caja.y === 0)

    const laterales = delPrimero('lateral_cajon')
    expect(laterales.length).toBe(2)
    for (const l of laterales) {
      expect(l.caja.w).toBe(1.8)
      expect(l.caja.h).toBe(32)
      expect(l.caja.d).toBe(51)
    }

    const [contrafrente] = delPrimero('contrafrente_cajon')
    const [contrafondo] = delPrimero('contrafondo_cajon')
    expect(contrafrente.caja.w).toBeCloseTo(50.2, 10)
    expect(contrafondo.caja.w).toBeCloseTo(50.2, 10)
    expect(contrafrente.caja.h).toBe(32)
    expect(contrafrente.caja.d).toBe(1.8)
    expect(contrafondo.caja.d).toBe(1.8)

    const [fondo] = delPrimero('fondo_cajon')
    expect(fondo.caja.w).toBeCloseTo(53.8, 10)
    expect(fondo.caja.h).toBe(0.4)
    expect(fondo.caja.d).toBe(51)
  })

  test('el contrafrente va al frente de la caja y el contrafondo al fondo', () => {
    const piezas = piezasDeMueble(conCajones(1))
    const contrafrente = piezas.find((p) => p.tipo === 'contrafrente_cajon')!
    const contrafondo = piezas.find((p) => p.tipo === 'contrafondo_cajon')!
    expect(contrafondo.caja.z).toBe(0)
    expect(contrafrente.caja.z).toBeCloseTo(51 - 1.8, 10)
    expect(contrafrente.caja.z).toBeGreaterThan(contrafondo.caja.z)

    const [izq, der] = piezas
      .filter((p) => p.tipo === 'lateral_cajon')
      .sort((a, b) => a.caja.x - b.caja.x)
    expect(contrafrente.caja.x).toBeCloseTo(izq.caja.x + izq.caja.w, 10)
    expect(contrafrente.caja.x + contrafrente.caja.w).toBeCloseTo(der.caja.x, 10)
  })

  test('con varios cajones, la caja de cada uno se apila segun su indice', () => {
    const fondos = piezasDeMueble(conCajones(2))
      .filter((p) => p.tipo === 'fondo_cajon')
      .sort((a, b) => a.caja.y - b.caja.y)
    // altoFrente = 74 / 2 = 37: el segundo cajon arranca donde termina el slot del primero.
    expect(fondos.map((p) => p.caja.y)).toStrictEqual([0, 37])
  })
})

describe('validarMueble', () => {
  const base = (tramos: Tramo[], extra: Partial<Mueble> = {}): Mueble => ({
    nombre: 'Prueba',
    alto: 200,
    profundidad: 56,
    exteriorRevestido: false,
    cierreSuavePuertas: false,
    cierreSuaveCajones: false,
    llevaManijas: false,
    tramos,
    ...extra,
  })

  const unTramo = (cuerpos: Cuerpo[], uniones: Union[] = []): Tramo => ({
    cuerpos,
    uniones,
    extremoIzq: 'visible',
    extremoDer: 'visible',
    profundidad: 56,
  })

  const codigos = (m: Mueble) => validarMueble(m).map((p) => p.codigo)

  test('un mueble sano no devuelve ningun problema', () => {
    const m = base([
      unTramo(
        [
          { ...cuerpoVacio('a', 'puertas', 120), puertas: 2, estantes: 1 },
          { ...cuerpoVacio('b', 'cajones', 60), cajones: 4 },
        ],
        ['compartida'],
      ),
    ])
    expect(validarMueble(m)).toStrictEqual([])
  })

  test('error: un cuerpo con cajones y puertas a la vez', () => {
    const m = base([unTramo([{ ...cuerpoVacio('a', 'puertas', 120), puertas: 2, cajones: 3 }])])
    const p = validarMueble(m)
    expect(p.map((x) => x.codigo)).toContain('cajones_y_puertas')
    expect(p[0].gravedad).toBe('error')
    expect(p[0].cuerpoId).toBe('a')
  })

  test('error: uniones que no son cuerpos menos uno', () => {
    const m = base([unTramo([cuerpoVacio('a', 'hueco', 60), cuerpoVacio('b', 'hueco', 60)], [])])
    const p = validarMueble(m)
    expect(p.map((x) => x.codigo)).toContain('uniones_descuadradas')
    expect(p[0].tramo).toBe(0)
  })

  test('error: un tramo sin cuerpos', () => {
    expect(codigos(base([unTramo([])]))).toContain('tramo_sin_cuerpos')
  })

  test('error: un ancho que no deja interior', () => {
    expect(codigos(base([unTramo([cuerpoVacio('a', 'hueco', 3.6)])]))).toContain(
      'ancho_insuficiente',
    )
  })

  test('error: alto o profundidad en cero', () => {
    const m = base([unTramo([cuerpoVacio('a', 'hueco', 60)])], { alto: 0, profundidad: 0 })
    const c = codigos(m)
    expect(c).toContain('alto_invalido')
    expect(c).toContain('profundidad_invalida')
  })

  test('aviso: un esquinero sin ancho de puerta', () => {
    const m = base([unTramo([cuerpoVacio('c', 'esquinero', 56)])])
    const p = validarMueble(m)
    const aviso = p.find((x) => x.codigo === 'esquinero_sin_ancho_de_puerta')
    expect(aviso?.gravedad).toBe('aviso')
  })

  test('con ancho de puerta, el esquinero no avisa nada, mida lo que mida la hoja', () => {
    // Antes avisaba si la hoja pasaba de la profundidad. Ya no tiene sentido:
    // la hoja es el brazo del rincon, y cuanto mide lo decide la pared, que es
    // lo que muestra el contador de la pantalla 4.
    const m = base([unTramo([{ ...cuerpoVacio('c', 'esquinero', 56), anchoPuertaEsquinero: 80 }])])
    expect(codigos(m)).toStrictEqual([])
  })

  test('el motor informa y no bloquea: devuelve la lista y sigue calculando', () => {
    const m = base([unTramo([{ ...cuerpoVacio('a', 'puertas', 120), puertas: 2, cajones: 3 }])])
    expect(validarMueble(m).length).toBeGreaterThan(0)
    expect(() => piezasDeMueble(m)).not.toThrow()
    expect(piezasDeMueble(m).length).toBeGreaterThan(0)
  })
})

describe('casos borde del despiece', () => {
  const mueble = (tramo: Tramo, extra: Partial<Cuerpo> = {}): Mueble => ({
    nombre: 'Prueba',
    alto: 200,
    profundidad: 56,
    exteriorRevestido: false,
    cierreSuavePuertas: false,
    cierreSuaveCajones: false,
    llevaManijas: false,
    tramos: [{ ...tramo, cuerpos: tramo.cuerpos.map((c) => ({ ...c, ...extra })) }],
  })

  const soloUno = (extremoIzq: Extremo = 'visible'): Tramo => ({
    cuerpos: [{ ...cuerpoVacio('a', 'puertas', 90), puertas: 2, estantes: 1 }],
    uniones: [],
    extremoIzq,
    extremoDer: 'visible',
    profundidad: 56,
  })

  test('tramo de un solo cuerpo: dos laterales, sin uniones, y el frente entero', () => {
    const t = soloUno()
    expect(contarLaterales(t)).toBe(2)
    expect(anchoOcupado(t, 56)).toBe(90)

    const piezas = piezasDeMueble(mueble(t))
    expect(piezas.filter((p) => p.tipo === 'lateral').length).toBe(2)

    // Sin vecinos a ningun lado, el frente va de borde exterior a borde
    // exterior: las dos hojas suman el ancho completo del cuerpo.
    const hojas = piezas.filter((p) => p.tipo === 'frente_puerta')
    expect(hojas.length).toBe(2)
    expect(hojas.reduce((a, p) => a + p.caja.w, 0)).toBeCloseTo(90, 10)
    expect(hojas[0].caja.x).toBe(0)
  })

  test('extremo sin lateral: no se genera la pieza, no solo baja el contador', () => {
    const conLateral = piezasDeMueble(mueble(soloUno('visible')))
    const sinLateral = piezasDeMueble(mueble(soloUno('sin_lateral')))

    const lat = (ps: typeof conLateral) => ps.filter((p) => p.tipo === 'lateral')
    expect(lat(conLateral).length).toBe(2)
    expect(lat(sinLateral).length).toBe(1)
    expect(contarLaterales(soloUno('sin_lateral'))).toBe(1)

    // El que falta es el de la izquierda, el que iba pegado a la pared.
    expect(lat(conLateral).some((p) => p.caja.x === 0)).toBe(true)
    expect(lat(sinLateral).some((p) => p.caja.x === 0)).toBe(false)

    // El resto del cuerpo no se mueve: el interior sigue arrancando en 1,8.
    const piso = sinLateral.find((p) => p.tipo === 'piso')
    expect(piso?.caja.x).toBe(1.8)
    expect(piso?.caja.w).toBe(86.4)
  })

  test('mueble sin fondo: ni piezas de fondo ni material fondo en el corte', () => {
    const con = piezasDeMueble(mueble(soloUno(), { llevaFondo: true }))
    const sin = piezasDeMueble(mueble(soloUno(), { llevaFondo: false }))

    expect(con.filter((p) => p.tipo === 'fondo').length).toBe(1)
    expect(sin.filter((p) => p.tipo === 'fondo').length).toBe(0)

    expect(consumoPlacas(con).map((c) => c.material)).toContain('fondo')
    expect(consumoPlacas(sin).map((c) => c.material)).not.toContain('fondo')

    // Lo demas queda igual: sacar el fondo no toca ninguna otra pieza.
    expect(sin.length).toBe(con.length - 1)
  })
})

// ─────────────────────────────────────────────────────────────────────────────
// Las piezas que no salen de una placa · DEUDA-MOTOR 18
//
// Antes de esto, `planificarCorte` mandaba esas piezas a `sinUbicar` y
// `consumoPlacas` no leia ese campo. La pieza desaparecia del presupuesto y el
// mueble salia MAS BARATO cuanto mas grande era: un cuerpo de 300 cotizaba
// 513.425 y uno de 274, 865.425.
// ─────────────────────────────────────────────────────────────────────────────

describe('una pieza que no entra en la placa', () => {
  const deAncho = (ancho: number, exteriorRevestido = true): Mueble => ({
    nombre: 'Prueba',
    alto: 74,
    profundidad: 56,
    exteriorRevestido,
    cierreSuavePuertas: false,
    cierreSuaveCajones: false,
    llevaManijas: true,
    tramos: [
      {
        cuerpos: [cuerpoPorDefecto('a', 'puertas', ancho)],
        uniones: [],
        extremoIzq: 'oculto',
        extremoDer: 'visible',
        profundidad: 56,
      },
    ],
  })

  const errores = (m: Mueble) =>
    validarMueble(m).filter((p) => p.codigo === 'pieza_no_entra_en_la_placa')

  test('hasta 274 cm el mueble entra y cotiza como siempre', () => {
    for (const ancho of [90, 200, 260, 274]) {
      expect(errores(deAncho(ancho))).toStrictEqual([])
      expect(cotizarMueble(deAncho(ancho), LISTA_CUADERNO).efectivo).toBeGreaterThan(0)
    }
  })

  test('el primero que no entra es el fondo, a partir de 274,6', () => {
    // 274,6 + 0,4 de kerf = 275, el lado largo de la placa. Un milimetro mas y
    // el fondo, que mide el ancho util entero, ya no sale.
    expect(errores(deAncho(274.6))).toStrictEqual([])
    const problemas = errores(deAncho(276))
    expect(problemas).toHaveLength(1)
    expect(problemas[0].mensaje).toContain('El fondo')
    expect(problemas[0].mensaje).toContain('276 × 74 cm')
    expect(problemas[0].mensaje).toContain('183 × 275 cm')
    expect(problemas[0].cuerpoId).toBe('a')
  })

  test('a partir de 278,6 tampoco entran el piso, el techo ni el estante', () => {
    // El interior es `ancho − 3,6`, asi que a 278,6 el piso llega a 275 justo.
    const problemas = errores(deAncho(278.6))
    expect(problemas.map((p) => p.mensaje.split(' de la')[0]).sort()).toStrictEqual([
      'El fondo',
      'El piso',
      'El techo',
      'Un estante',
    ])
  })

  test('en el borde exacto el mensaje dice que lo que sobra es el corte', () => {
    // El piso mide 275,0 y la placa 275: sin decir que el corte se lleva 4 mm,
    // el mensaje se lee como un error de la app.
    const piso = errores(deAncho(278.6)).find((p) => p.mensaje.startsWith('El piso'))
    expect(piso?.mensaje).toContain('4 mm que se lleva el corte')
  })

  test('es un error, no un aviso, y dice que hacer', () => {
    const problema = errores(deAncho(300))[0]
    expect(problema.gravedad).toBe('error')
    expect(problema.mensaje).toContain('Partí la sección en dos')
  })

  test('cuatro estantes iguales son un problema, no cuatro', () => {
    const m = deAncho(300)
    m.tramos[0].cuerpos[0].estantes = 4
    const deEstantes = errores(m).filter((p) => p.mensaje.startsWith('Un estante'))
    expect(deEstantes).toHaveLength(1)
    expect(deEstantes[0].mensaje).toContain('3 piezas más que tampoco entran')
  })

  test('cotizar tira PiezaQueNoEntra en vez de devolver un precio de menos', () => {
    expect(() => cotizarMueble(deAncho(300), LISTA_CUADERNO)).toThrow(PiezaQueNoEntra)
    expect(() => consumoPlacas(piezasDeMueble(deAncho(300)))).toThrow(PiezaQueNoEntra)
  })

  test('el error llega con las piezas adentro, no solo con el texto', () => {
    try {
      cotizarMueble(deAncho(300), LISTA_CUADERNO)
      throw new Error('tenia que tirar')
    } catch (e) {
      expect(e).toBeInstanceOf(PiezaQueNoEntra)
      if (e instanceof PiezaQueNoEntra) {
        expect(e.piezas.length).toBeGreaterThan(0)
        expect(e.piezas.every((p) => !entraEnLaPlaca(p))).toBe(true)
      }
    }
  })

  test('ya no hay acantilado: mas grande nunca es mas barato', () => {
    // La regresion que motivo la tarea. Antes: 274 daba 865.425 y 280 daba
    // 513.425, o sea que agrandar el mueble lo abarataba.
    const cotizar = (ancho: number) => {
      try {
        return cotizarMueble(deAncho(ancho), LISTA_CUADERNO).efectivo
      } catch {
        return null
      }
    }

    let anterior = 0
    for (const ancho of [90, 200, 260, 274]) {
      const actual = cotizar(ancho)
      expect(actual).not.toBeNull()
      expect(actual!).toBeGreaterThanOrEqual(anterior)
      anterior = actual!
    }
    for (const ancho of [276, 280, 300, 500, 99999]) {
      expect(cotizar(ancho)).toBeNull()
    }
  })

  test('la veta importa: una puerta ancha entra en blanca y no en revestida', () => {
    // La placa mide 183 de ancho y la veta corre a lo largo de los 275. Una
    // puerta revestida no puede girar, asi que su ancho no puede pasar de 183.
    const revestido = deAncho(190, true)
    const blanco = deAncho(190, false)

    const puertaDe = (m: Mueble) => piezasDeMueble(m).filter((p) => p.tipo === 'frente_puerta')[0]

    // Con dos puertas de 95 las dos entran; el caso se fuerza con una sola.
    revestido.tramos[0].cuerpos[0].puertas = 1
    blanco.tramos[0].cuerpos[0].puertas = 1

    expect(entraEnLaPlaca(puertaDe(revestido))).toBe(false)
    expect(entraEnLaPlaca(puertaDe(blanco))).toBe(true)
  })
})

// ─────────────────────────────────────────────────────────────────────────────
// El zocalo · DEUDA-MOTOR 16
//
// Fernando contesto las dos preguntas: lo corta de la misma placa y corre solo
// por el frente. Con eso deja de ser una linea de precio que no existia y pasa
// a ser una pieza del despiece.
// ─────────────────────────────────────────────────────────────────────────────

describe('el zocalo', () => {
  const conZocalo = (extra: Partial<Mueble> = {}): Mueble => ({
    nombre: 'Prueba',
    alto: 74,
    profundidad: 56,
    exteriorRevestido: true,
    cierreSuavePuertas: false,
    cierreSuaveCajones: false,
    llevaManijas: true,
    llevaZocalo: true,
    tramos: [
      {
        cuerpos: [cuerpoPorDefecto('a', 'puertas', 120), cuerpoPorDefecto('b', 'cajones', 60)],
        uniones: ['doble'],
        extremoIzq: 'oculto',
        extremoDer: 'visible',
        profundidad: 56,
      },
    ],
    ...extra,
  })

  const zocalosDe = (m: Mueble) => piezasDeMueble(m).filter((p) => p.tipo === 'zocalo')

  test('sin zocalo no hay pieza', () => {
    expect(zocalosDe(conZocalo({ llevaZocalo: false }))).toStrictEqual([])
    expect(zocalosDe(conZocalo({ llevaZocalo: undefined }))).toStrictEqual([])
  })

  test('una por tramo, de anchoOcupado x alturaZocalo', () => {
    const m = conZocalo({ alturaZocalo: 10 })
    const zocalos = zocalosDe(m)

    expect(zocalos).toHaveLength(1)
    expect(zocalos[0].caja.w).toBe(anchoOcupado(m.tramos[0], 56))
    expect(zocalos[0].caja.w).toBe(180)
    expect(zocalos[0].caja.h).toBe(10)
  })

  test('corre solo por el frente: el largo es el ancho ocupado, no el perimetro', () => {
    // Si contara los costados a la vista, el largo seria 180 + 56 + 56.
    const m = conZocalo({ alturaZocalo: 10 })
    expect(zocalosDe(m)[0].caja.w).toBe(180)
  })

  test('una union compartida le descuenta el espesor, igual que al tramo', () => {
    const m = conZocalo({ alturaZocalo: 10 })
    m.tramos[0].uniones = ['compartida']
    expect(zocalosDe(m)[0].caja.w).toBeCloseTo(178.2, 10)
    expect(zocalosDe(m)[0].caja.w).toBeCloseTo(anchoOcupado(m.tramos[0], 56), 10)
  })

  test('sin altura cargada manda ALTURA_ZOCALO, que es una suposicion nuestra', () => {
    expect(zocalosDe(conZocalo())[0].caja.h).toBe(ALTURA_ZOCALO)
    expect(ALTURA_ZOCALO).toBe(10)
  })

  test('es visible, asi que va en revestida cuando el exterior es revestido', () => {
    expect(zocalosDe(conZocalo({ exteriorRevestido: true }))[0].visible).toBe(true)
    expect(zocalosDe(conZocalo({ exteriorRevestido: true }))[0].material).toBe('revestida')
    expect(zocalosDe(conZocalo({ exteriorRevestido: false }))[0].material).toBe('blanca')
  })

  test('la veta corre a lo largo de la tira', () => {
    // Suposicion nuestra, no esta en ningun documento: una tira de 10 cm de
    // alto con la veta vertical es rara y ademas desperdicia placa.
    const zocalo = zocalosDe(conZocalo())[0]
    expect(zocalo.vetaVertical).toBe(false)
  })

  test('en la esquina sigue el frente: arranca en el vertice de adentro y dobla con el rincon', () => {
    const m = conZocalo({ alturaZocalo: 10 })
    m.tramos = [
      {
        cuerpos: [
          { ...cuerpoVacio('e', 'esquinero', 56), anchoPuertaEsquinero: 45 },
          cuerpoPorDefecto('f', 'puertas', 72),
        ],
        uniones: ['doble'],
        extremoIzq: 'oculto',
        extremoDer: 'visible',
        profundidad: 56,
      },
      {
        cuerpos: [cuerpoPorDefecto('g', 'puertas', 28)],
        uniones: [],
        extremoIzq: 'oculto',
        extremoDer: 'visible',
        profundidad: 56,
      },
    ]
    const zocalos = zocalosDe(m)
    expect(zocalos).toHaveLength(3)
    // Pared 1: del vertice de adentro (x = 56) hasta el final, 45 + 72.
    const pared1 = zocalos.find((z) => z.cuerpoId === 'e' && z.espesorEje === 'z')!
    expect(pared1.caja.x).toBe(56)
    expect(pared1.caja.w).toBe(117)
    // El brazo del rincon sobre la pared 2, de canto, debajo de la segunda hoja.
    const brazo = zocalos.find((z) => z.cuerpoId === 'e' && z.espesorEje === 'x')!
    expect(brazo.caja.x).toBe(56)
    expect(brazo.caja.d).toBeCloseTo(45 - ESPESOR, 10)
    expect(medidasCorte(brazo)[0]).toBeCloseTo(45 - ESPESOR, 10)
    // Y lo que queda de la pared 2, con el segundo tramo, como siempre.
    expect(zocalos.find((z) => z.cuerpoId === 'g')?.caja.w).toBe(28)
  })

  test('una pared larga sale en varias tiras, no deja de cotizar', () => {
    // Una tira de 300 cm no sale de una placa de 275, pero un zocalo se hace
    // con dos tramos de tira y nadie lo discute. Es distinto de un estante de
    // 300: ahi hay que partir la seccion, porque partirla cambia el mueble.
    const m = conZocalo({ alturaZocalo: 10 })
    m.tramos[0].cuerpos = [
      cuerpoPorDefecto('a', 'puertas', 150),
      cuerpoPorDefecto('b', 'puertas', 150),
    ]

    const zocalos = zocalosDe(m)
    expect(zocalos).toHaveLength(2)
    expect(zocalos.reduce((a, z) => a + z.caja.w, 0)).toBe(300)
    expect(zocalos.every((z) => entraEnLaPlaca(z))).toBe(true)
    // Y el mueble cotiza: no lo frena el zocalo.
    expect(cotizarMueble(m, LISTA_CUADERNO).efectivo).toBeGreaterThan(0)
  })

  test('el zocalo entra al plan de corte y puede subir de placas', () => {
    const sin = conZocalo({ llevaZocalo: false, exteriorRevestido: true })
    const con = conZocalo({ alturaZocalo: 10, exteriorRevestido: true })

    const revestidaDe = (m: Mueble) =>
      consumoPlacas(piezasDeMueble(m)).find((c) => c.material === 'revestida')

    expect(revestidaDe(con)!.areaCm2).toBeGreaterThan(revestidaDe(sin)!.areaCm2)
    expect(revestidaDe(con)!.placas).toBeGreaterThanOrEqual(revestidaDe(sin)!.placas)
    expect(cotizarMueble(con, LISTA_CUADERNO).efectivo).toBeGreaterThanOrEqual(
      cotizarMueble(sin, LISTA_CUADERNO).efectivo,
    )
  })

  test('un zocalo alto cambia el precio: ya no es un dato decorativo', () => {
    const bajo = conZocalo({ alturaZocalo: 5, exteriorRevestido: true })
    const alto = conZocalo({ alturaZocalo: 60, exteriorRevestido: true })
    expect(cotizarMueble(alto, LISTA_CUADERNO).efectivo).toBeGreaterThan(
      cotizarMueble(bajo, LISTA_CUADERNO).efectivo,
    )
  })

  test('el item de precio del zocalo ya no existe: no se compra, se corta', () => {
    expect(LISTA_CUADERNO.items.zocalo).toBeUndefined()
    expect(Object.keys(LISTA_CUADERNO.items)).toHaveLength(12)
  })
})

describe('anchoOcupado con esquinero', () => {
  // El contador de la pantalla 4 sumaba cuerpo.ancho, mientras el despiece usa
  // el ancho util. Con un esquinero de por medio los dos numeros no coincidian:
  // 238,2 contra los 204,2 que ocupan las piezas.
  const tramo: Tramo = {
    cuerpos: [
      { ...cuerpoVacio('c', 'esquinero', 90), anchoPuertaEsquinero: 45 },
      cuerpoVacio('d', 'estanteria', 80),
      cuerpoVacio('e', 'bajo_pileta', 70),
    ],
    uniones: ['doble', 'compartida'],
    extremoIzq: 'sin_lateral',
    extremoDer: 'oculto',
    profundidad: 56,
  }

  test('descuenta el ancho cargado del esquinero y usa el rincon ciego mas la puerta', () => {
    // (56 + 45) + 80 + 70 - 1,8 de la union compartida
    expect(anchoOcupado(tramo, 56)).toBeCloseTo(249.2, 10)
    // Con el ancho cargado daba 90 + 80 + 70 - 1,8
    expect(anchoOcupado(tramo, 56)).not.toBeCloseTo(238.2, 10)
    // El rincon ciego mide lo que la OTRA pared tiene de profundidad.
    expect(anchoOcupado(tramo, 60)).toBeCloseTo(253.2, 10)
  })

  test('coincide con lo que ocupan las piezas del mismo tramo', () => {
    const mueble: Mueble = {
      nombre: 'En L',
      alto: 74,
      profundidad: 56,
      exteriorRevestido: false,
      cierreSuavePuertas: false,
      cierreSuaveCajones: false,
      llevaManijas: false,
      tramos: [tramo],
    }
    const piezas = piezasDeMueble(mueble)
    const derecha = Math.max(...piezas.map((p) => p.caja.x + p.caja.w))
    expect(derecha).toBeCloseTo(anchoOcupado(tramo, mueble.profundidad), 10)
  })

  test('sin esquinero sigue dando lo mismo que antes', () => {
    const sinEsquinero: Tramo = {
      cuerpos: [cuerpoVacio('a', 'puertas', 120), cuerpoVacio('b', 'cajones', 60)],
      uniones: ['compartida'],
      extremoIzq: 'visible',
      extremoDer: 'visible',
      profundidad: 56,
    }
    expect(anchoOcupado(sinEsquinero, 56)).toBeCloseTo(178.2, 10)
  })
})

describe('multiplicador de mano de obra y escalon del 50 y 50', () => {
  const lineas = [linea('mueble', 800000)]

  test('sin multiplicador propio usa la constante 2,5', () => {
    expect(cotizarDesdeLineas(lineas, 0).efectivo).toBe(2000000)
  })

  test('el multiplicador se puede pasar por parametro', () => {
    expect(cotizarDesdeLineas(lineas, 0, 3).efectivo).toBe(2400000)
    expect(cotizarDesdeLineas(lineas, 0, 2).efectivo).toBe(1600000)
  })

  test('multiplicadorManoObra del mueble manda sobre la constante', () => {
    const base: Mueble = {
      nombre: 'Prueba',
      alto: 200,
      profundidad: 56,
      exteriorRevestido: false,
      cierreSuavePuertas: false,
      cierreSuaveCajones: false,
      llevaManijas: false,
      tramos: [
        {
          cuerpos: [{ ...cuerpoVacio('a', 'puertas', 120), puertas: 2 }],
          uniones: [],
          extremoIzq: 'visible',
          extremoDer: 'visible',
          profundidad: 56,
        },
      ],
    }
    const conDefecto = cotizarMueble(base, LISTA_CUADERNO)
    const conPropio = cotizarMueble({ ...base, multiplicadorManoObra: 3 }, LISTA_CUADERNO)
    expect(conPropio.totalMateriales).toBe(conDefecto.totalMateriales)
    expect(conPropio.efectivo / conDefecto.efectivo).toBeCloseTo(3 / 2.5, 10)
  })

  test('el 50 y 50 sale de efectivo por 1,05, como en el PDF de Daniela Jerez', () => {
    const c = cotizarDesdeLineas(lineas, 0)
    expect(c.efectivo).toBe(2000000)
    expect(c.mitadYMitad).toBe(2100000)
  })

  test('el 50 y 50 NO se acumula: es una rama aparte, no un escalon', () => {
    const c = cotizarDesdeLineas(lineas, 0)
    // bancarizado y tarjeta salen de efectivo, no de mitadYMitad.
    expect(c.bancarizado).toBe(2420000)
    expect(c.bancarizado).toBe(c.efectivo * 1.21)
    // Si alguien lo encadenara, bancarizado daria esto otro. No es el numero
    // del PDF. Verificado en ANALISIS-CUADERNO 7.
    expect(c.mitadYMitad * 1.21).not.toBe(2420000)
    expect(c.tarjeta).toBeCloseTo(c.bancarizado * 1.2, 6)
  })
})

describe('valores por defecto por tipo de cuerpo', () => {
  test('los cuatro que documenta la especificacion 6.5', () => {
    const p = cuerpoPorDefecto('a', 'puertas', 90)
    expect([p.puertas, p.estantes]).toStrictEqual([2, 1])

    const c = cuerpoPorDefecto('b', 'cajones', 60)
    expect([c.cajones, c.puertas]).toStrictEqual([3, 0])

    const bp = cuerpoPorDefecto('c', 'bajo_pileta', 80)
    expect(bp.llevaFondo).toBe(false)
    expect(bp.estantes).toBe(0)

    const h = cuerpoPorDefecto('d', 'hueco', 60)
    expect(h.llevaPiso).toBe(false)
    expect(h.estantes).toBe(0)
  })

  test('los dos que no salen de ningun documento (el rincon nace con un estante y la puerta sugerida)', () => {
    const e = cuerpoPorDefecto('e', 'estanteria', 80)
    expect([e.estantes, e.puertas]).toStrictEqual([3, 0])

    const q = cuerpoPorDefecto('f', 'esquinero', 56)
    expect([q.estantes, q.puertas]).toStrictEqual([1, 0])
    expect(q.anchoPuertaEsquinero).toBe(ANCHO_PUERTA_RINCON_SUGERIDO)
  })

  test('el esquinero nace con la puerta sugerida, y si se la borran avisa solo', () => {
    const q = cuerpoPorDefecto('f', 'esquinero', 56)
    expect(q.anchoPuertaEsquinero).toBe(ANCHO_PUERTA_RINCON_SUGERIDO)
    expect(q.anchoPuertaEsquinero2).toBe(undefined)
    expect(q.llevaFondo).toBe(false)

    const mueble: Mueble = {
      nombre: 'Prueba',
      alto: 200,
      profundidad: 56,
      exteriorRevestido: false,
      cierreSuavePuertas: false,
      cierreSuaveCajones: false,
      llevaManijas: false,
      tramos: [
        {
          cuerpos: [q],
          uniones: [],
          extremoIzq: 'visible',
          extremoDer: 'visible',
          profundidad: 56,
        },
      ],
    }
    expect(validarMueble(mueble).map((x) => x.codigo)).not.toContain(
      'esquinero_sin_ancho_de_puerta',
    )
    mueble.tramos[0].cuerpos[0] = { ...q, anchoPuertaEsquinero: undefined }
    expect(validarMueble(mueble).map((x) => x.codigo)).toContain('esquinero_sin_ancho_de_puerta')
  })

  test('cuerpoVacio sigue devolviendo todo en cero', () => {
    const v = cuerpoVacio('a', 'puertas', 90)
    expect([v.puertas, v.cajones, v.estantes]).toStrictEqual([0, 0, 0])
    expect([v.llevaFondo, v.llevaPiso, v.llevaTecho]).toStrictEqual([true, true, true])
  })

  test('ningun cuerpo por defecto nace invalido', () => {
    const tipos = ['puertas', 'cajones', 'bajo_pileta', 'hueco', 'estanteria', 'esquinero'] as const
    for (const tipo of tipos) {
      const mueble: Mueble = {
        nombre: 'Prueba',
        alto: 200,
        profundidad: 56,
        exteriorRevestido: false,
        cierreSuavePuertas: false,
        cierreSuaveCajones: false,
        llevaManijas: false,
        tramos: [
          {
            cuerpos: [cuerpoPorDefecto('a', tipo, 56)],
            uniones: [],
            extremoIzq: 'visible',
            extremoDer: 'visible',
            profundidad: 56,
          },
        ],
      }
      const errores = validarMueble(mueble).filter((x) => x.gravedad === 'error')
      expect(errores).toStrictEqual([])
    }
  })
})

describe('descripcionMueble', () => {
  const armar = (
    nombre: string,
    alto: number,
    prof: number,
    tramos: Tramo[],
    extra: Partial<Mueble> = {},
  ): Mueble => ({
    nombre,
    alto,
    profundidad: prof,
    exteriorRevestido: false,
    cierreSuavePuertas: false,
    cierreSuaveCajones: false,
    llevaManijas: false,
    tramos,
    ...extra,
  })

  const tramo = (cuerpos: Cuerpo[], uniones: Union[] = [], profundidad = 56): Tramo => ({
    cuerpos,
    uniones,
    extremoIzq: 'visible',
    extremoDer: 'visible',
    profundidad,
  })

  // El modulo del PDF de QTH, 09/06/2025: "un modulo de 120x74x56 con tres
  // cajones y dos puertas". ANALISIS-CUADERNO 8.
  const qth = () =>
    armar(
      'Módulo',
      74,
      56,
      [
        tramo(
          [
            { ...cuerpoVacio('a', 'cajones', 60), cajones: 3 },
            { ...cuerpoVacio('b', 'puertas', 60), puertas: 2 },
          ],
          ['doble'],
        ),
      ],
      { llevaManijas: true },
    )

  test('reproduce el modulo del PDF de QTH', () => {
    const t = descripcionMueble(qth())
    expect(t).toContain('120×74×56')
    expect(t).toContain('tres cajones')
    expect(t).toContain('dos puertas')
  })

  test('no usa ni una palabra del vocabulario interno', () => {
    const t = descripcionMueble(qth()).toLowerCase()
    for (const palabra of ['cuerpo', 'tramo', 'unión', 'union', 'extremo', 'pieza']) {
      expect(t).not.toContain(palabra)
    }
  })

  test('el mueble en L lleva cuatro numeros, como el segundo modulo de QTH', () => {
    // Brazos medidos desde el vertice. El tramo del esquinero ya cuenta el
    // rincon entero —el rectangulo ciego mas el brazo de su puerta—: 56 + 28
    // = 84, la pared entera. Al otro, que ocupa 44, le falta para llegar al
    // vertice lo que el rincon ocupa sobre SU pared: 44 + 56 + 28 = 128.
    const enL = armar('Módulo', 74, 56, [
      tramo([{ ...cuerpoVacio('a', 'puertas', 44), puertas: 1 }]),
      tramo([{ ...cuerpoVacio('b', 'esquinero', 56), anchoPuertaEsquinero: 28 }]),
    ])
    expect(descripcionMueble(enL)).toContain('en L de 128×84×74×56')
  })

  test('los brazos de la L se solapan en la esquina y la cuenta cierra', () => {
    const m = armar('Bajo mesada', 74, 56, [
      tramo(
        [
          { ...cuerpoVacio('a', 'puertas', 120), puertas: 2, estantes: 1 },
          { ...cuerpoVacio('b', 'cajones', 60), cajones: 4 },
        ],
        ['compartida'],
      ),
      tramo(
        [
          { ...cuerpoVacio('c', 'esquinero', 90), anchoPuertaEsquinero: 45, estantes: 2 },
          { ...cuerpoVacio('d', 'estanteria', 80), estantes: 3 },
          { ...cuerpoVacio('e', 'bajo_pileta', 70), puertas: 2 },
        ],
        ['doble', 'compartida'],
      ),
    ])
    expect(descripcionMueble(m)).toContain('en L de 279×249×74×56')

    // La verificacion de ESPECIFICACION 5.2: brazoA + brazoB menos lo que el
    // rincon ocupa sobre la pared sin esquinero (56 + 45) tiene que dar la
    // suma de los dos anchos ocupados.
    const ocupadoA = anchoOcupado(m.tramos[0], 56)
    const ocupadoB = anchoOcupado(m.tramos[1], 56)
    const rincon = rinconDe(m)!.medidas
    expect(rincon.pared2).toBe(101)
    const brazoA = ocupadoA + rincon.pared2
    const brazoB = ocupadoB
    expect(brazoA).toBeCloseTo(279.2, 10)
    expect(brazoB).toBeCloseTo(249.2, 10)
    expect(brazoA + brazoB - rincon.pared2).toBeCloseTo(ocupadoA + ocupadoB, 10)
  })

  test('dos tramos sin ningun esquinero: ni conversion ni "en L"', () => {
    const m = armar('Módulo', 74, 56, [
      tramo([{ ...cuerpoVacio('a', 'puertas', 120), puertas: 2 }]),
      tramo([{ ...cuerpoVacio('b', 'puertas', 80), puertas: 2 }]),
    ])
    const t = descripcionMueble(m)
    expect(t).not.toContain('en L')
    expect(t).toContain('120×80×74×56')
  })

  test('dos tramos con un esquinero cada uno: ni conversion ni "en L"', () => {
    const m = armar('Módulo', 74, 56, [
      tramo([{ ...cuerpoVacio('a', 'esquinero', 56), anchoPuertaEsquinero: 45 }]),
      tramo([{ ...cuerpoVacio('b', 'esquinero', 56), anchoPuertaEsquinero: 45 }]),
    ])
    const t = descripcionMueble(m)
    expect(t).not.toContain('en L')
    // Cada uno ocupa su rincon ciego mas su puerta: 56 + 45.
    expect(t).toContain('101×101×74×56')
  })

  test('el placard de Daniela Jerez sale con su nombre y sus tres medidas', () => {
    const placard = armar('Placard', 236, 60, [
      tramo([{ ...cuerpoVacio('a', 'puertas', 180), puertas: 3, estantes: 4 }], [], 60),
    ])
    expect(descripcionMueble(placard)).toContain('Placard de 180×236×60')
  })

  test('concordancia de singular y plural', () => {
    const uno = armar('Módulo', 74, 56, [
      tramo([{ ...cuerpoVacio('a', 'puertas', 60), puertas: 1, estantes: 1 }]),
    ])
    const t = descripcionMueble(uno)
    expect(t).toContain('una puerta')
    expect(t).toContain('un estante')
    expect(t).not.toContain('puertas')
    expect(t).not.toContain('estantes')
  })

  test('las cantidades van en palabras, no en digitos', () => {
    const m = armar('Módulo', 74, 56, [tramo([{ ...cuerpoVacio('a', 'cajones', 60), cajones: 4 }])])
    const t = descripcionMueble(m)
    expect(t).toContain('cuatro cajones')
    expect(t).not.toContain('4 cajones')
  })

  test('el ancho es el ocupado, no la suma de los anchos cargados', () => {
    // Union compartida: 120 + 60 - 1,8 = 178,2, que redondea a 178.
    const m = armar('Módulo', 74, 56, [
      tramo(
        [
          { ...cuerpoVacio('a', 'puertas', 120), puertas: 2 },
          { ...cuerpoVacio('b', 'cajones', 60), cajones: 3 },
        ],
        ['compartida'],
      ),
    ])
    expect(descripcionMueble(m)).toContain('178×74×56')
  })

  test('las dos hojas del esquinero se cuentan como dos puertas', () => {
    const m = armar('Módulo', 74, 56, [
      tramo([{ ...cuerpoVacio('c', 'esquinero', 56), anchoPuertaEsquinero: 45 }]),
    ])
    expect(descripcionMueble(m)).toContain('dos puertas')
  })

  test('las terminaciones que el motor conoce van al final', () => {
    const base = armar('Módulo', 74, 56, [
      tramo([{ ...cuerpoVacio('a', 'puertas', 60), puertas: 2 }]),
    ])
    expect(descripcionMueble(base)).not.toContain('Lleva')
    expect(
      descripcionMueble({ ...base, cierreSuavePuertas: true, cierreSuaveCajones: true }),
    ).toContain('Lleva cierre suave en puertas y cajones.')
    expect(descripcionMueble({ ...base, llevaManijas: true })).toContain('Lleva manijas.')
    // Las manijas van primero. Al reves se lee como si el cierre suave fuera
    // tambien de las manijas, y esto lo lee el cliente.
    expect(descripcionMueble({ ...base, cierreSuavePuertas: true, llevaManijas: true })).toContain(
      'Lleva manijas y cierre suave en las puertas.',
    )
    expect(descripcionMueble({ ...base, cierreSuaveCajones: true, llevaManijas: true })).toContain(
      'Lleva manijas y cierre suave en los cajones.',
    )
    expect(
      descripcionMueble({
        ...base,
        cierreSuavePuertas: true,
        cierreSuaveCajones: true,
        llevaManijas: true,
      }),
    ).toContain('Lleva manijas y cierre suave en puertas y cajones.')

    // Ninguna variante puede terminar en "y manijas", que es la lectura doble.
    for (const p of [true, false]) {
      for (const c of [true, false]) {
        const t = descripcionMueble({
          ...base,
          cierreSuavePuertas: p,
          cierreSuaveCajones: c,
          llevaManijas: true,
        })
        expect(t).not.toContain('y manijas')
      }
    }
  })
})
