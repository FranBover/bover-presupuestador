import { describe, expect, test } from 'vitest'
import {
  anchoOcupado,
  consumoPlacas,
  contarLaterales,
  cotizarMueble,
  piezasDeMueble,
  cuerpoPorDefecto,
  LISTA_CUADERNO,
  type Cuerpo,
  type Union,
} from '../../motor/motor.ts'
import type { Acabado, MuebleGuardado, TramoGuardado } from '../../datos/tipos.ts'
import {
  alEscribirMedida,
  ANCHO_HABITUAL,
  avisosDelCuerpo,
  AVISOS_DE_LA_PUERTA,
  bisagrasCorregidas,
  bisagrasPuestas,
  BISAGRAS_POSIBLES,
  camposDeContenido,
  conAnchoDePuertaEsquinero,
  conBisagras,
  conCantidad,
  conContenidoElegido,
  conFondo,
  muestraTodosLosCampos,
  PERSONALIZADO,
  PICTOGRAMAS,
  preguntaDe,
  ANCHO_MINIMO,
  anchoSugerido,
  barraDeTramo,
  centimetrosDeCadaCuerpo,
  claveDeExtremo,
  claveDeUnion,
  conAnchoDeCuerpo,
  conCuerpoAgregado,
  conCuerpoBorrado,
  conExtremo,
  conUnion,
  esEsquinero,
  estadoDelTramo,
  excesoDelRincon,
  EXTREMOS,
  filasDeTramo,
  profundidadVecina,
  yaOcupadoPorElRincon,
  GASTO_DE_EXTREMO,
  GASTO_DE_UNION,
  leerExtremo,
  leerUnion,
  opcionesConPrecio,
  TIPO_POR_DEFECTO,
  ubicarCuerpo,
  UNIONES,
} from './logica.ts'

// ─────────────────────────────────────────────────────────────────────────────
// Andamios
// ─────────────────────────────────────────────────────────────────────────────

const PROFUNDIDAD = 56

function cuerpo(id: string, ancho: number, tipo: Cuerpo['tipo'] = 'puertas'): Cuerpo {
  return cuerpoPorDefecto(id, tipo, ancho)
}

function tramo(
  anchoEspacio: number,
  cuerpos: Cuerpo[] = [],
  uniones: Union[] = Array<Union>(Math.max(0, cuerpos.length - 1)).fill('doble'),
): TramoGuardado {
  return {
    anchoEspacio,
    cuerpos,
    uniones,
    extremoIzq: 'oculto',
    extremoDer: 'visible',
    profundidad: PROFUNDIDAD,
  }
}

function mueble(tramos: TramoGuardado[], profundidad = PROFUNDIDAD): MuebleGuardado {
  return {
    id: 'm1',
    nombre: 'Bajo mesada',
    arquetipo: 'bajo_mesada',
    alto: 74,
    profundidad,
    tramos,
    acabadoInterior: 'blanco',
    acabadoExterior: 'blanco',
    cierreSuavePuertas: false,
    cierreSuaveCajones: false,
    llevaManijas: true,
    llevaZocalo: false,
    multiplicadorManoObra: 2.5,
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// La barra proporcional
//
// Lo que se prueba de verdad es contra QUE se dibuja: contra el ancho de la
// pared y no contra la suma de los cuerpos.
// ─────────────────────────────────────────────────────────────────────────────

describe('la barra proporcional', () => {
  test('un cuerpo de 90 en una pared de 300 ocupa el 30 %, no el 100 %', () => {
    const barra = barraDeTramo(tramo(300, [cuerpo('c1', 90)]), PROFUNDIDAD)

    expect(barra.bloques).toHaveLength(1)
    expect(barra.bloques[0].porcentaje).toBeCloseTo(30)
    // Y lo que queda libre es la pared que falta llenar.
    expect(barra.libre).toBeCloseTo(70)
    expect(barra.pared).toBe(100)
  })

  test('tres cuerpos reparten la barra en proporción a sus anchos', () => {
    const barra = barraDeTramo(
      tramo(300, [cuerpo('c1', 120), cuerpo('c2', 60), cuerpo('c3', 90)]),
      PROFUNDIDAD,
    )

    expect(barra.bloques.map((b) => b.porcentaje)).toEqual([40, 20, 30])
    expect(barra.libre).toBeCloseTo(10)
  })

  test('con la pared llena no queda nada libre y la marca sigue en el borde', () => {
    const barra = barraDeTramo(tramo(180, [cuerpo('c1', 90), cuerpo('c2', 90)]), PROFUNDIDAD)

    expect(barra.libre).toBe(0)
    expect(barra.pared).toBe(100)
  })

  test('cuando se pasan, la escala pasa a ser el ocupado y la pared queda adentro', () => {
    // 320 de cuerpos en 300 de pared: la barra se dibuja contra 320 para que lo
    // que sobra se vea, y la marca de la pared cae en 300/320 = 93,75 %.
    const barra = barraDeTramo(tramo(300, [cuerpo('c1', 300), cuerpo('c2', 20)]), PROFUNDIDAD)

    expect(barra.escala).toBe(320)
    expect(barra.pared).toBeCloseTo(93.75)
    expect(barra.libre).toBe(0)
    // Los bloques suman el 100 % de la escala: el segundo cruza la marca.
    expect(barra.bloques.reduce((a, b) => a + b.porcentaje, 0)).toBeCloseTo(100)
  })

  test('sin ancho de pared y sin cuerpos no hay barra que dibujar', () => {
    const barra = barraDeTramo(tramo(0), PROFUNDIDAD)

    expect(barra.escala).toBe(0)
    expect(barra.bloques).toStrictEqual([])
  })

  test('sin ancho de pared pero con cuerpos, la escala es lo cargado', () => {
    const barra = barraDeTramo(tramo(0, [cuerpo('c1', 90)]), PROFUNDIDAD)

    expect(barra.escala).toBe(90)
    expect(barra.pared).toBe(0)
    expect(barra.bloques[0].porcentaje).toBe(100)
  })

  test('el esquinero ocupa el rincón ciego más su puerta, no el ancho que tenga cargado', () => {
    const esquinero = { ...cuerpo('e1', 999, 'esquinero'), ancho: 999 }
    const barra = barraDeTramo(tramo(128, [esquinero]), PROFUNDIDAD)

    // 56 del rincón ciego —la profundidad de la otra pared— más los 45 de la
    // puerta sugerida con la que nace.
    expect(barra.bloques[0].cm).toBe(PROFUNDIDAD + 45)
    expect(barra.bloques[0].porcentaje).toBeCloseTo((101 / 128) * 100)
  })
})

describe('lo que el rincón se lleva de cada pared', () => {
  const enL = (extra: Partial<Cuerpo> = {}) =>
    mueble([tramo(128, [{ ...cuerpo('e1', PROFUNDIDAD, 'esquinero'), ...extra }]), tramo(28)])

  test('la profundidad vecina es la de la otra pared, y sin otra pared es la propia', () => {
    const m = { ...enL(), profundidadBrazo2: 60 }
    expect(profundidadVecina(m, 0)).toBe(60)
    expect(profundidadVecina(m, 1)).toBe(56)
    expect(profundidadVecina(mueble([tramo(300, [cuerpo('a', 90)])]), 0)).toBe(56)
  })

  test('sobre la pared 2 ya se llevó su puerta; sobre la 1 nada, porque ahí es un cuerpo más', () => {
    expect(yaOcupadoPorElRincon(enL(), 0)).toBe(0)
    expect(yaOcupadoPorElRincon(enL(), 1)).toBe(45)
    expect(yaOcupadoPorElRincon(enL({ anchoPuertaEsquinero2: 20 }), 1)).toBe(20)
  })

  test('la pared 2 descuenta la puerta del rincón antes de contar lo libre', () => {
    const m = enL({ anchoPuertaEsquinero2: 20 })
    const estado = estadoDelTramo(m.tramos[1], profundidadVecina(m, 1), yaOcupadoPorElRincon(m, 1))
    expect(estado.pared).toBe(8)
    expect(estado.libre).toBe(8)
    expect(estado.sinPared).toBe(false)
  })

  test('agregar en la pared 2 nace con lo que queda después de la puerta del rincón', () => {
    const m = conCuerpoAgregado(enL({ anchoPuertaEsquinero2: 8 }), 1, 'nuevo')
    expect(m.tramos[1].cuerpos[0].ancho).toBe(20)
  })

  test('el exceso dice cuánto se pasa el rincón de cada pared, y nada si entra', () => {
    // 56 + 45 = 101 en una pared de 128; y 45 en los 28 que quedan de la pared 2.
    expect(excesoDelRincon(enL())).toStrictEqual({ pared1: 0, pared2: 17 })
    expect(excesoDelRincon(enL({ anchoPuertaEsquinero: 90 }))).toStrictEqual({
      pared1: 18,
      pared2: 62,
    })
    expect(excesoDelRincon(enL({ anchoPuertaEsquinero2: 28 }))).toStrictEqual({
      pared1: 0,
      pared2: 0,
    })
    expect(excesoDelRincon(mueble([tramo(300, [cuerpo('a', 90)])]))).toBeNull()
  })
})

describe('el reparto de las uniones compartidas', () => {
  test('con uniones dobles cada cuerpo ocupa su ancho entero', () => {
    const t = tramo(300, [cuerpo('c1', 90), cuerpo('c2', 90)], ['doble'])
    expect(centimetrosDeCadaCuerpo(t, PROFUNDIDAD)).toStrictEqual([90, 90])
  })

  test('una unión compartida se descuenta medio espesor de cada vecino', () => {
    const t = tramo(300, [cuerpo('c1', 90), cuerpo('c2', 90)], ['compartida'])
    expect(centimetrosDeCadaCuerpo(t, PROFUNDIDAD)).toStrictEqual([89.1, 89.1])
  })

  test('el rincón no pone su mitad: lo que ocupa no se negocia', () => {
    // Apareció usando la pantalla despacio. Descontarle 0,9 al rincón dejaba la
    // lista diciendo un número distinto del que dice su hoja. El vecino se
    // lleva el espesor entero.
    const t = tramo(128, [cuerpo('e', PROFUNDIDAD, 'esquinero'), cuerpo('f', 72)], ['compartida'])
    const cms = centimetrosDeCadaCuerpo(t, PROFUNDIDAD)

    expect(cms[0]).toBe(PROFUNDIDAD + 45)
    expect(cms[1]).toBeCloseTo(70.2, 10)
    // Y la suma sigue siendo la del motor: nadie miente.
    expect(cms[0] + cms[1]).toBeCloseTo(anchoOcupado(t, PROFUNDIDAD), 10)
  })

  test('la suma de los bloques da exactamente el ancho ocupado del motor', () => {
    // Esta es la que impide que la barra y el contador se contradigan.
    const t = tramo(
      300,
      [cuerpo('c1', 90), cuerpo('c2', 60), cuerpo('c3', 90)],
      ['compartida', 'doble'],
    )
    const suma = centimetrosDeCadaCuerpo(t, PROFUNDIDAD).reduce((a, b) => a + b, 0)

    expect(suma).toBeCloseTo(anchoOcupado(t, PROFUNDIDAD))
  })
})

// ─────────────────────────────────────────────────────────────────────────────
// El estado del tramo, que es de donde sale el contador
// ─────────────────────────────────────────────────────────────────────────────

describe('el estado de un tramo', () => {
  test('lo ocupado sale del motor y lo libre es la resta', () => {
    const estado = estadoDelTramo(tramo(300, [cuerpo('c1', 90), cuerpo('c2', 60)]), PROFUNDIDAD)

    expect(estado.pared).toBe(300)
    expect(estado.ocupado).toBe(150)
    expect(estado.libre).toBe(150)
    expect(estado.sinPared).toBe(false)
  })

  test('lo libre es negativo cuando se pasaron', () => {
    const estado = estadoDelTramo(tramo(100, [cuerpo('c1', 120)]), PROFUNDIDAD)
    expect(estado.libre).toBe(-20)
  })

  test('una pared sin ancho se distingue de una pared llena', () => {
    expect(estadoDelTramo(tramo(0), PROFUNDIDAD).sinPared).toBe(true)
    expect(estadoDelTramo(tramo(90, [cuerpo('c1', 90)]), PROFUNDIDAD).sinPared).toBe(false)
  })
})

// ─────────────────────────────────────────────────────────────────────────────
// El ancho de un cuerpo nuevo
//
// El punto 0 de la 3.4: el tramo de 28 cm de la esquina no necesitaba ningun
// caso especial. Necesitaba que el valor por defecto mirara la pared.
// ─────────────────────────────────────────────────────────────────────────────

describe('el ancho sugerido para un cuerpo nuevo', () => {
  test('con mucho espacio nace del ancho habitual y deja lugar para el siguiente', () => {
    expect(anchoSugerido(300)).toBe(ANCHO_HABITUAL)
    expect(anchoSugerido(300)).toBe(90)
    expect(300 - anchoSugerido(300)).toBe(210)
  })

  test('con exactamente el ancho habitual, lo toma entero', () => {
    expect(anchoSugerido(90)).toBe(90)
  })

  test('con poco espacio nace de lo que queda: los 28 cm del tramo corto', () => {
    expect(anchoSugerido(28)).toBe(28)
    expect(anchoSugerido(72)).toBe(72)
  })

  test('lo que queda se redondea para abajo, que es lo que entra', () => {
    expect(anchoSugerido(28.7)).toBe(28)
  })

  test('sin lugar nace del mínimo, y el contador dirá que se pasó', () => {
    expect(anchoSugerido(0)).toBe(ANCHO_MINIMO)
    expect(anchoSugerido(-40)).toBe(ANCHO_MINIMO)
  })

  test('con menos lugar que el mínimo también nace del mínimo', () => {
    expect(anchoSugerido(5)).toBe(ANCHO_MINIMO)
  })
})

describe('agregar un cuerpo', () => {
  test('nace con el ancho que queda libre y con los defaults del motor', () => {
    const m = conCuerpoAgregado(mueble([tramo(300)]), 0, 'nuevo')
    const agregado = m.tramos[0].cuerpos[0]

    expect(agregado.ancho).toBe(90)
    expect(agregado.tipo).toBe(TIPO_POR_DEFECTO)
    expect(agregado).toStrictEqual(cuerpoPorDefecto('nuevo', TIPO_POR_DEFECTO, 90))
  })

  test('el segundo nace de lo que dejó el primero', () => {
    const uno = conCuerpoAgregado(mueble([tramo(300)]), 0, 'a')
    const dos = conCuerpoAgregado(uno, 0, 'b')

    expect(dos.tramos[0].cuerpos.map((c) => c.ancho)).toStrictEqual([90, 90])
    expect(conCuerpoAgregado(dos, 0, 'c').tramos[0].cuerpos[2].ancho).toBe(90)
    // Con tres de 90 en 300 quedan 30, y el cuarto nace de 30.
    const cuatro = conCuerpoAgregado(conCuerpoAgregado(dos, 0, 'c'), 0, 'd')
    expect(cuatro.tramos[0].cuerpos[3].ancho).toBe(30)
  })

  test('agrega una unión doble por cada cuerpo después del primero', () => {
    const uno = conCuerpoAgregado(mueble([tramo(300)]), 0, 'a')
    expect(uno.tramos[0].uniones).toStrictEqual([])

    const dos = conCuerpoAgregado(uno, 0, 'b')
    expect(dos.tramos[0].uniones).toStrictEqual(['doble'])
    expect(dos.tramos[0].uniones).toHaveLength(dos.tramos[0].cuerpos.length - 1)
  })

  test('en la esquina, lo que queda de la pared 2 después de la puerta del rincón admite un cuerpo justo', () => {
    // El punto 0: no hace falta ningún caso especial para el tramo corto. La
    // pared 2 tiene 56 después del rincón ciego; la puerta del rincón se
    // lleva 28 y quedan 28.
    const rincon = { ...cuerpo('e1', PROFUNDIDAD, 'esquinero'), anchoPuertaEsquinero2: 28 }
    const enL = mueble([tramo(128, [rincon]), tramo(56)])
    const conCuerpo = conCuerpoAgregado(enL, 1, 'nuevo')

    expect(conCuerpo.tramos[1].cuerpos[0].ancho).toBe(28)
    expect(estadoDelTramo(conCuerpo.tramos[1], PROFUNDIDAD, 28).libre).toBe(0)
  })

  test('agregar al tramo que no existe deja el mueble como estaba', () => {
    const m = mueble([tramo(300)])
    expect(conCuerpoAgregado(m, 7, 'nuevo')).toBe(m)
  })
})

// ─────────────────────────────────────────────────────────────────────────────
// La hoja de un cuerpo
// ─────────────────────────────────────────────────────────────────────────────

describe('ubicar un cuerpo', () => {
  test('lo encuentra en el tramo que sea', () => {
    const m = mueble([tramo(128, [cuerpo('a', 90)]), tramo(28, [cuerpo('b', 28)])])

    expect(ubicarCuerpo(m, 'b')).toStrictEqual({
      cuerpo: m.tramos[1].cuerpos[0],
      indiceTramo: 1,
      indiceCuerpo: 0,
    })
  })

  test('devuelve null si el cuerpo ya no está', () => {
    expect(ubicarCuerpo(mueble([tramo(300)]), 'fantasma')).toBe(null)
  })
})

describe('cambiar el ancho de un cuerpo', () => {
  test('cambia el suyo y no toca los otros', () => {
    const m = mueble([tramo(300, [cuerpo('a', 90), cuerpo('b', 60)])])
    const despues = conAnchoDeCuerpo(m, 'a', 120)

    expect(despues.tramos[0].cuerpos.map((c) => c.ancho)).toStrictEqual([120, 60])
  })

  test('el esquinero no se toca: su ancho lo manda la profundidad', () => {
    const m = mueble([tramo(128, [cuerpo('e1', PROFUNDIDAD, 'esquinero')])])
    const despues = conAnchoDeCuerpo(m, 'e1', 200)

    expect(despues.tramos[0].cuerpos[0].ancho).toBe(PROFUNDIDAD)
  })
})

describe('escribir un ancho', () => {
  const m = mueble([tramo(300, [cuerpo('a', 90)])])
  const anchoDe = (x: MuebleGuardado) => x.tramos[0].cuerpos[0].ancho

  test('un número se aplica', () => {
    const { mueble: despues, escrito } = alEscribirMedida(m, 'a', 'ancho', '120')

    expect(anchoDe(despues)).toBe(120)
    expect(escrito).toStrictEqual({ cuerpoId: 'a', campo: 'ancho', texto: '120' })
  })

  test('un campo vacío no es un cero: el ancho queda como estaba', () => {
    // La regla que salió del defecto de la 3.3. Sin ella, borrar el último
    // dígito sería imposible: el campo se volvería a llenar solo.
    const { mueble: despues, escrito } = alEscribirMedida(m, 'a', 'ancho', '')

    expect(anchoDe(despues)).toBe(90)
    expect(escrito.texto).toBe('')
  })

  test('un cero tampoco: una sección de 0 no es una sección', () => {
    expect(anchoDe(alEscribirMedida(m, 'a', 'ancho', '0').mueble)).toBe(90)
  })

  test('un ancho sin interior SÍ se aplica: la app no lo frena', () => {
    expect(anchoDe(alEscribirMedida(m, 'a', 'ancho', '2').mueble)).toBe(2)
  })
})

describe('borrar un cuerpo', () => {
  test('lo saca y se lleva una unión con él', () => {
    const m = mueble([tramo(300, [cuerpo('a', 90), cuerpo('b', 60), cuerpo('c', 90)])])
    const despues = conCuerpoBorrado(m, 'b')

    expect(despues.tramos[0].cuerpos.map((c) => c.id)).toStrictEqual(['a', 'c'])
    expect(despues.tramos[0].uniones).toHaveLength(1)
  })

  test('borrar el primero también deja las uniones cuadradas', () => {
    const m = mueble([tramo(300, [cuerpo('a', 90), cuerpo('b', 60)])])
    const despues = conCuerpoBorrado(m, 'a')

    expect(despues.tramos[0].cuerpos.map((c) => c.id)).toStrictEqual(['b'])
    expect(despues.tramos[0].uniones).toStrictEqual([])
  })

  test('borrar el único deja el tramo vacío y sin uniones', () => {
    const despues = conCuerpoBorrado(mueble([tramo(300, [cuerpo('a', 90)])]), 'a')

    expect(despues.tramos[0].cuerpos).toStrictEqual([])
    expect(despues.tramos[0].uniones).toStrictEqual([])
  })

  test('el esquinero no se borra: la esquina se deshace donde se hizo', () => {
    const m = mueble([tramo(128, [cuerpo('e1', PROFUNDIDAD, 'esquinero')]), tramo(28)])

    expect(conCuerpoBorrado(m, 'e1')).toBe(m)
  })

  test('borrar uno que no está deja el mueble como estaba', () => {
    const m = mueble([tramo(300, [cuerpo('a', 90)])])
    expect(conCuerpoBorrado(m, 'fantasma')).toBe(m)
  })

  test('borra solo del tramo donde está', () => {
    const m = mueble([tramo(128, [cuerpo('a', 90)]), tramo(28, [cuerpo('b', 28)])])
    const despues = conCuerpoBorrado(m, 'b')

    expect(despues.tramos[0].cuerpos.map((c) => c.id)).toStrictEqual(['a'])
    expect(despues.tramos[1].cuerpos).toStrictEqual([])
  })
})

describe('el rincón', () => {
  test('se reconoce por el tipo, no por la posición', () => {
    expect(esEsquinero(cuerpo('e1', 56, 'esquinero'))).toBe(true)
    expect(esEsquinero(cuerpo('c1', 56))).toBe(false)
  })
})

// ─────────────────────────────────────────────────────────────────────────────
// La lista de la pared
// ─────────────────────────────────────────────────────────────────────────────

describe('la lista de la pared', () => {
  test('leída de arriba abajo es la pared: extremo, sección, unión, sección, extremo', () => {
    const t = tramo(300, [cuerpo('a', 90), cuerpo('b', 60)], ['doble'])
    const filas = filasDeTramo(t, PROFUNDIDAD)

    expect(filas.map((f) => f.clase)).toStrictEqual([
      'extremo',
      'cuerpo',
      'union',
      'cuerpo',
      'extremo',
    ])
  })

  test('cada fila trae lo suyo, y los extremos en el orden que van', () => {
    const t = tramo(300, [cuerpo('a', 90), cuerpo('b', 60)], ['compartida'])
    const filas = filasDeTramo(t, PROFUNDIDAD)

    expect(filas[0]).toStrictEqual({ clase: 'extremo', lado: 'izq', estado: 'oculto' })
    expect(filas[4]).toStrictEqual({ clase: 'extremo', lado: 'der', estado: 'visible' })
    expect(filas[2]).toStrictEqual({ clase: 'union', indice: 0, union: 'compartida' })
  })

  test('los centímetros de la lista son los mismos que los de la barra', () => {
    // La unión compartida descuenta medio espesor de cada vecino, y la lista
    // tiene que decir lo mismo que el bloque: si no, dos números para lo mismo.
    const t = tramo(300, [cuerpo('a', 90), cuerpo('b', 90)], ['compartida'])
    const filas = filasDeTramo(t, PROFUNDIDAD)
    const barra = barraDeTramo(t, PROFUNDIDAD)

    const cms = filas.flatMap((f) => (f.clase === 'cuerpo' ? [f.cm] : []))
    expect(cms).toStrictEqual(barra.bloques.map((b) => b.cm))
    expect(cms).toStrictEqual([89.1, 89.1])
  })

  test('un tramo vacío son las dos puntas y nada en el medio', () => {
    expect(filasDeTramo(tramo(300), PROFUNDIDAD).map((f) => f.clase)).toStrictEqual([
      'extremo',
      'extremo',
    ])
  })
})

// ─────────────────────────────────────────────────────────────────────────────
// Las uniones y los extremos
// ─────────────────────────────────────────────────────────────────────────────

describe('cambiar una unión', () => {
  const m = () => mueble([tramo(300, [cuerpo('a', 90), cuerpo('b', 90)], ['doble'])])

  test('compartir un panel hace que el tramo ocupe 1,8 cm menos de pared', () => {
    // ESPECIFICACION 5.2, y es la mitad de lo que Fernando gana al compartir.
    const antes = m()
    const despues = conUnion(antes, 0, 0, 'compartida')

    expect(anchoOcupado(antes.tramos[0], PROFUNDIDAD)).toBe(180)
    expect(anchoOcupado(despues.tramos[0], PROFUNDIDAD)).toBeCloseTo(178.2, 10)
  })

  test('compartir un panel baja el conteo de laterales', () => {
    // La otra mitad: los laterales pertenecen a la unión, no al cuerpo.
    const antes = m()
    const despues = conUnion(antes, 0, 0, 'compartida')

    expect(contarLaterales(antes.tramos[0])).toBe(4)
    expect(contarLaterales(despues.tramos[0])).toBe(3)
  })

  test('solo cambia la unión que se toca', () => {
    const tres = mueble([
      tramo(300, [cuerpo('a', 90), cuerpo('b', 90), cuerpo('c', 90)], ['doble', 'doble']),
    ])
    expect(conUnion(tres, 0, 1, 'compartida').tramos[0].uniones).toStrictEqual([
      'doble',
      'compartida',
    ])
  })

  test('un tramo que no existe deja el mueble como estaba', () => {
    const antes = m()
    expect(conUnion(antes, 7, 0, 'compartida')).toBe(antes)
  })
})

describe('cambiar un extremo', () => {
  const m = () => mueble([tramo(300, [cuerpo('a', 90)])])

  test('cada lado cambia el suyo', () => {
    expect(conExtremo(m(), 0, 'izq', 'visible').tramos[0].extremoIzq).toBe('visible')
    expect(conExtremo(m(), 0, 'izq', 'visible').tramos[0].extremoDer).toBe('visible')
    expect(conExtremo(m(), 0, 'der', 'sin_lateral').tramos[0].extremoDer).toBe('sin_lateral')
    expect(conExtremo(m(), 0, 'der', 'sin_lateral').tramos[0].extremoIzq).toBe('oculto')
  })

  test('sin lateral no genera pieza: es el único de los tres que no se corta', () => {
    const conPanel = conExtremo(m(), 0, 'izq', 'visible')
    const sinPanel = conExtremo(m(), 0, 'izq', 'sin_lateral')

    expect(contarLaterales(conPanel.tramos[0])).toBe(2)
    expect(contarLaterales(sinPanel.tramos[0])).toBe(1)
  })
})

// ─────────────────────────────────────────────────────────────────────────────
// El precio de cada opción
// ─────────────────────────────────────────────────────────────────────────────

describe('las opciones con su precio', () => {
  const m = mueble([tramo(300, [cuerpo('a', 90), cuerpo('b', 90)], ['doble'])])

  /** Un cotizador de mentira: cada unión compartida sale 100 menos y media placa. */
  const cotizarFalso = (x: MuebleGuardado) => {
    const compartidas = x.tramos[0].uniones.filter((u) => u === 'compartida').length
    return {
      total: 1000 - compartidas * 100,
      placas: [{ material: 'blanca' as const, placas: 2 - compartidas * 0.5 }],
    }
  }

  test('la que está puesta se marca, y no lleva diferencia contra sí misma', () => {
    const opciones = opcionesConPrecio(
      UNIONES,
      'doble',
      (u) => conUnion(m, 0, 0, u),
      cotizarFalso,
      GASTO_DE_UNION,
    )

    const actual = opciones.find((o) => o.esActual)
    expect(actual?.valor).toBe('doble')
    expect(actual?.diferencia).toBe(0)
    expect(actual?.total).toBe(1000)
  })

  test('la otra trae su total y la diferencia, con signo', () => {
    const opciones = opcionesConPrecio(
      UNIONES,
      'doble',
      (u) => conUnion(m, 0, 0, u),
      cotizarFalso,
      GASTO_DE_UNION,
    )

    const compartida = opciones.find((o) => o.valor === 'compartida')
    expect(compartida?.total).toBe(900)
    expect(compartida?.diferencia).toBe(-100)
    expect(compartida?.esActual).toBe(false)
  })

  test('la diferencia sale al revés cuando la puesta es la barata', () => {
    const opciones = opcionesConPrecio(
      UNIONES,
      'compartida',
      (u) => conUnion(m, 0, 0, u),
      cotizarFalso,
      GASTO_DE_UNION,
    )
    expect(opciones.find((o) => o.valor === 'doble')?.diferencia).toBe(100)
  })

  test('si dos opciones cuestan lo mismo, la diferencia es cero y no null', () => {
    // Pasa seguido: las placas se cobran de a media y un panel solo no la mueve.
    const opciones = opcionesConPrecio(
      UNIONES,
      'doble',
      () => m,
      () => ({ total: 1000, placas: [] }),
      GASTO_DE_UNION,
    )
    expect(opciones.map((o) => o.diferencia)).toStrictEqual([0, 0])
  })

  test('sin precio no se inventa una diferencia', () => {
    const opciones = opcionesConPrecio(
      UNIONES,
      'doble',
      () => m,
      () => null,
      GASTO_DE_UNION,
    )
    expect(opciones.every((o) => o.total === null && o.diferencia === null)).toBe(true)
  })

  test('los tres estados del extremo salen los tres, con el suyo marcado', () => {
    const opciones = opcionesConPrecio(
      EXTREMOS,
      'oculto',
      (e) => conExtremo(m, 0, 'izq', e),
      () => ({ total: 1000, placas: [] }),
      GASTO_DE_EXTREMO,
    )
    expect(opciones.map((o) => o.valor)).toStrictEqual(['visible', 'oculto', 'sin_lateral'])
    expect(opciones.filter((o) => o.esActual).map((o) => o.valor)).toStrictEqual(['oculto'])
  })

  test('con el motor de verdad, compartir un panel nunca sale más caro', () => {
    // No siempre baja —el redondeo a media placa se lo come— pero subir no puede.
    const conMotor = (x: MuebleGuardado) => {
      const delMotor = {
        nombre: x.nombre,
        alto: x.alto,
        profundidad: x.profundidad,
        tramos: x.tramos,
        exteriorRevestido: true,
        cierreSuavePuertas: false,
        cierreSuaveCajones: false,
        llevaManijas: true,
      }
      return {
        total: Math.round(
          cotizarMueble(delMotor, LISTA_CUADERNO, { codigoRevestida: 'placa_revestida_a' })
            .efectivo,
        ),
        placas: consumoPlacas(piezasDeMueble(delMotor)).map((c) => ({
          material: c.material,
          placas: c.placas,
        })),
      }
    }

    const opciones = opcionesConPrecio(
      UNIONES,
      'doble',
      (u) => conUnion(m, 0, 0, u),
      conMotor,
      GASTO_DE_UNION,
    )
    const compartida = opciones.find((o) => o.valor === 'compartida')
    expect(compartida?.diferencia).not.toBeNull()
    expect(compartida!.diferencia!).toBeLessThanOrEqual(0)
  })
})

// ─────────────────────────────────────────────────────────────────────────────
// Qué hoja está abierta
// ─────────────────────────────────────────────────────────────────────────────

describe('leer el parámetro de la hoja', () => {
  const enL = mueble([
    tramo(128, [cuerpo('e', PROFUNDIDAD, 'esquinero'), cuerpo('f', 72)], ['doble']),
    tramo(28, [cuerpo('g', 28)]),
  ])

  test('la clave lleva el tramo adentro, porque con la L hay dos', () => {
    expect(claveDeUnion(0, 0)).toBe('0-0')
    expect(claveDeExtremo(1, 'der')).toBe('1-der')
  })

  test('lee la unión de cada tramo', () => {
    expect(leerUnion('0-0', enL)).toStrictEqual({ indiceTramo: 0, indiceUnion: 0 })
  })

  test('una unión que no existe no abre nada', () => {
    // Llega por una URL vieja o escrita a mano: no puede romper la pantalla.
    expect(leerUnion('1-0', enL)).toBe(null)
    expect(leerUnion('9-0', enL)).toBe(null)
    expect(leerUnion('0-9', enL)).toBe(null)
    expect(leerUnion('cualquiera', enL)).toBe(null)
    expect(leerUnion(null, enL)).toBe(null)
  })

  test('lee el extremo de cada tramo, de los dos lados', () => {
    expect(leerExtremo('1-izq', enL)).toStrictEqual({ indiceTramo: 1, lado: 'izq' })
    expect(leerExtremo('0-der', enL)).toStrictEqual({ indiceTramo: 0, lado: 'der' })
  })

  test('un extremo que no existe no abre nada', () => {
    expect(leerExtremo('9-izq', enL)).toBe(null)
    expect(leerExtremo('0-arriba', enL)).toBe(null)
    expect(leerExtremo(null, enL)).toBe(null)
  })
})

// ─────────────────────────────────────────────────────────────────────────────
// La grilla de contenido
//
// Lo que se prueba no son los valores por defecto —esos son del motor y ya
// tienen sus tests— sino que la grilla los aplique enteros y no a medias.
// ─────────────────────────────────────────────────────────────────────────────

describe('elegir un pictograma', () => {
  const conUno = (tipo: Cuerpo['tipo']) =>
    conContenidoElegido(mueble([tramo(300, [cuerpo('a', 90, tipo)])]), 'a', tipo).tramos[0]
      .cuerpos[0]

  test('puertas deja 2 puertas y 1 estante', () => {
    const c = conUno('puertas')
    expect([c.puertas, c.estantes, c.cajones]).toStrictEqual([2, 1, 0])
  })

  test('cajonera deja 3 cajones y ninguna puerta', () => {
    const c = conUno('cajones')
    expect([c.cajones, c.puertas, c.estantes]).toStrictEqual([3, 0, 0])
  })

  test('bajo pileta queda sin fondo y sin estante', () => {
    const c = conUno('bajo_pileta')
    expect(c.llevaFondo).toBe(false)
    expect(c.estantes).toBe(0)
  })

  test('hueco queda sin piso y sin estante', () => {
    const c = conUno('hueco')
    expect(c.llevaPiso).toBe(false)
    expect(c.estantes).toBe(0)
  })

  test('estantería deja 3 estantes y ninguna puerta', () => {
    const c = conUno('estanteria')
    expect([c.estantes, c.puertas]).toStrictEqual([3, 0])
  })

  test('cambiar de puertas a cajones deja las puertas en cero', () => {
    // La regla de ESPECIFICACION 5.2, respetada por el pictograma solo: este es
    // el camino que NO puede romperla.
    const m = mueble([tramo(300, [cuerpo('a', 90, 'puertas')])])
    const despues = conContenidoElegido(m, 'a', 'cajones')

    expect(despues.tramos[0].cuerpos[0].puertas).toBe(0)
    expect(despues.tramos[0].cuerpos[0].cajones).toBe(3)
  })

  test('conserva el ancho, que es medida de la pared y no del contenido', () => {
    const m = mueble([tramo(300, [cuerpo('a', 137, 'puertas')])])
    expect(conContenidoElegido(m, 'a', 'cajones').tramos[0].cuerpos[0].ancho).toBe(137)
  })

  test('pierde la corrección de bisagras: es empezar la sección de nuevo', () => {
    const m = conBisagras(mueble([tramo(300, [cuerpo('a', 90)])]), 'a', 3)
    const despues = conContenidoElegido(m, 'a', 'puertas')

    expect(despues.tramos[0].cuerpos[0].bisagrasPorPuerta).toBeUndefined()
  })

  test('personalizado deja todo en cero y NO cambia el tipo', () => {
    // ESPECIFICACION 6.5: personalizado no es un tipo. El cuerpo sigue siendo
    // de puertas, con todo en cero.
    const m = mueble([tramo(300, [cuerpo('a', 90, 'puertas')])])
    const c = conContenidoElegido(m, 'a', PERSONALIZADO).tramos[0].cuerpos[0]

    expect(c.tipo).toBe('puertas')
    expect([c.puertas, c.cajones, c.estantes]).toStrictEqual([0, 0, 0])
  })

  test('el esquinero no se cambia por ninguna otra cosa', () => {
    const m = mueble([tramo(128, [cuerpo('e1', PROFUNDIDAD, 'esquinero')])])
    expect(conContenidoElegido(m, 'e1', 'cajones').tramos[0].cuerpos[0].tipo).toBe('esquinero')
  })

  test('el esquinero no está en la grilla', () => {
    // Convertir una sección en esquinero obligaría a crear un segundo tramo,
    // que es una decisión del mueble y vive en la pantalla 3.
    expect(PICTOGRAMAS).not.toContain('esquinero')
    expect(PICTOGRAMAS).toHaveLength(5)
  })
})

// ─────────────────────────────────────────────────────────────────────────────
// Una sola pregunta
// ─────────────────────────────────────────────────────────────────────────────

describe('la pregunta de seguimiento', () => {
  test('cada tipo pregunta por lo suyo', () => {
    expect(preguntaDe('puertas')).toBe('puertas')
    expect(preguntaDe('cajones')).toBe('cajones')
    expect(preguntaDe('estanteria')).toBe('estantes')
    expect(preguntaDe('bajo_pileta')).toBe('puertas')
    expect(preguntaDe('esquinero')).toBe('estantes')
  })

  test('el hueco no tiene ninguna: lo que va adentro es el artefacto', () => {
    expect(preguntaDe('hueco')).toBe(null)
  })

  test('un cuerpo de puertas deja el estante abajo, sin discutirlo', () => {
    expect(camposDeContenido('puertas', false)).toStrictEqual({
      pregunta: 'puertas',
      secundarios: ['estantes'],
    })
  })

  test('una cajonera no ofrece puertas: el pictograma no puede romper la regla', () => {
    expect(camposDeContenido('cajones', false).secundarios).toStrictEqual([])
  })

  test('personalizado abre los tres, sin repetir la pregunta abajo', () => {
    expect(camposDeContenido('puertas', true)).toStrictEqual({
      pregunta: 'puertas',
      secundarios: ['cajones', 'estantes'],
    })
  })

  test('un cuerpo con cajones Y puertas abre los tres campos solo', () => {
    // Sin esto la hoja mostraría una sola pregunta y le escondería justo la
    // mitad que tiene que corregir.
    const roto = { ...cuerpo('a', 90), puertas: 2, cajones: 3 }
    expect(muestraTodosLosCampos(roto, false)).toBe(true)
  })

  test('un cuerpo normal muestra una sola', () => {
    expect(muestraTodosLosCampos(cuerpo('a', 90), false)).toBe(false)
  })
})

describe('contestar la pregunta', () => {
  const m = mueble([tramo(300, [cuerpo('a', 90)])])
  const cuerpoDe = (x: MuebleGuardado) => x.tramos[0].cuerpos[0]

  test('sube y baja la cantidad', () => {
    expect(cuerpoDe(conCantidad(m, 'a', 'puertas', 3)).puertas).toBe(3)
  })

  test('nunca queda negativa', () => {
    expect(cuerpoDe(conCantidad(m, 'a', 'estantes', -1)).estantes).toBe(0)
  })

  test('el fondo se saca y se pone', () => {
    expect(cuerpoDe(conFondo(m, 'a', false)).llevaFondo).toBe(false)
    expect(cuerpoDe(conFondo(conFondo(m, 'a', false), 'a', true)).llevaFondo).toBe(true)
  })
})

// ─────────────────────────────────────────────────────────────────────────────
// Las bisagras
// ─────────────────────────────────────────────────────────────────────────────

describe('las bisagras', () => {
  const c = cuerpo('a', 90)

  test('a los dos lados del umbral, la sugerencia cambia', () => {
    // ALTO_PUERTA_TRES_BISAGRAS son 100 cm y es PROVISIONAL: Fernando dijo
    // "generalmente cuando es grande" y nunca dio el número.
    expect(bisagrasPuestas(c, 74)).toBe(2)
    expect(bisagrasPuestas(c, 100)).toBe(2)
    expect(bisagrasPuestas(c, 101)).toBe(3)
    expect(bisagrasPuestas(c, 220)).toBe(3)
  })

  test('la corrección de Fernando le gana a la sugerencia', () => {
    const m = conBisagras(mueble([tramo(300, [c])]), 'a', 3)

    expect(bisagrasPuestas(m.tramos[0].cuerpos[0], 74)).toBe(3)
    expect(bisagrasCorregidas(m.tramos[0].cuerpos[0])).toBe(true)
  })

  test('volver a la sugerencia borra la clave, no escribe el número de hoy', () => {
    // Si escribiera el número, cambiar el alto del mueble ya no movería las
    // bisagras solo. Sin corrección, sí.
    const m = conBisagras(conBisagras(mueble([tramo(300, [c])]), 'a', 3), 'a', undefined)
    const puesto = m.tramos[0].cuerpos[0]

    expect(puesto.bisagrasPorPuerta).toBeUndefined()
    expect(bisagrasPuestas(puesto, 220)).toBe(3)
    expect(bisagrasCorregidas(puesto)).toBe(false)
  })

  test('se ofrecen dos y tres, nada más', () => {
    expect(BISAGRAS_POSIBLES).toStrictEqual([2, 3])
  })
})

// ─────────────────────────────────────────────────────────────────────────────
// El ancho de la puerta del rincón
// ─────────────────────────────────────────────────────────────────────────────

describe('el ancho de la puerta del rincón', () => {
  const enL = () => mueble([tramo(128, [cuerpo('e1', PROFUNDIDAD, 'esquinero')])])
  const puerta = (m: MuebleGuardado) => m.tramos[0].cuerpos[0].anchoPuertaEsquinero

  test('nace con la sugerencia del motor, que Fernando corrige', () => {
    expect(puerta(enL())).toBe(45)
  })

  test('se escribe a mano', () => {
    expect(puerta(alEscribirMedida(enL(), 'e1', 'puertaEsquinero', '40').mueble)).toBe(40)
  })

  test('borrarlo lo devuelve a no tener valor, al revés que el ancho', () => {
    // El ancho de una sección no puede no existir. Este sí, y no tenerlo es un
    // estado legítimo: el que hace que el aviso vuelva a aparecer.
    const conValor = alEscribirMedida(enL(), 'e1', 'puertaEsquinero', '40').mueble

    expect(puerta(alEscribirMedida(conValor, 'e1', 'puertaEsquinero', '').mueble)).toBeUndefined()
  })

  test('solo se le escribe al esquinero', () => {
    const m = mueble([tramo(300, [cuerpo('a', 90)])])
    const despues = conAnchoDePuertaEsquinero(m, 'a', 40)

    expect(despues.tramos[0].cuerpos[0].anchoPuertaEsquinero).toBeUndefined()
  })
})

// ─────────────────────────────────────────────────────────────────────────────
// Lo que el motor tiene para decir de una sección
// ─────────────────────────────────────────────────────────────────────────────

describe('los avisos de una sección', () => {
  const acabados: Acabado[] = [
    {
      id: 'blanco',
      nombre: 'Blanco',
      colorHex: '#ffffff',
      codigoPrecio: 'placa_blanca',
      esBlanco: true,
      confianzaPrecio: 'inferido',
      origen: 'prueba',
    },
  ]
  const rincon = () => mueble([tramo(128, [cuerpo('e1', PROFUNDIDAD, 'esquinero')])])

  test('el rincón sin ancho de puerta lo levanta', () => {
    const sinPuerta = conAnchoDePuertaEsquinero(rincon(), 'e1', undefined)
    expect(avisosDelCuerpo(sinPuerta, acabados, 'e1')).toContain('esquinero_sin_ancho_de_puerta')
  })

  test('con el ancho puesto, se calla, mida lo que mida la hoja', () => {
    expect(avisosDelCuerpo(rincon(), acabados, 'e1')).not.toContain('esquinero_sin_ancho_de_puerta')
    const ancha = conAnchoDePuertaEsquinero(rincon(), 'e1', 90)
    expect(avisosDelCuerpo(ancha, acabados, 'e1')).toStrictEqual([])
  })

  test('cajones y puertas a la vez lo levanta', () => {
    const roto = { ...cuerpo('a', 90), puertas: 2, cajones: 3 }

    expect(avisosDelCuerpo(mueble([tramo(300, [roto])]), acabados, 'a')).toContain(
      'cajones_y_puertas',
    )
  })

  test('los de una sección no aparecen en otra', () => {
    const roto = { ...cuerpo('a', 90), puertas: 2, cajones: 3 }
    const m = mueble([tramo(300, [roto, cuerpo('b', 90)])])

    expect(avisosDelCuerpo(m, acabados, 'b')).not.toContain('cajones_y_puertas')
  })

  test('el del rincón va bajo el campo de la puerta', () => {
    expect(AVISOS_DE_LA_PUERTA).toStrictEqual(['esquinero_sin_ancho_de_puerta'])
  })
})
