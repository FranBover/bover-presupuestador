import { describe, expect, test } from 'vitest'
import { anchoOcupado, cuerpoPorDefecto, type Cuerpo, type Union } from '../../motor/motor.ts'
import type { MuebleGuardado, TramoGuardado } from '../../datos/tipos.ts'
import {
  alEscribirAncho,
  ANCHO_HABITUAL,
  ANCHO_MINIMO,
  anchoSugerido,
  barraDeTramo,
  centimetrosDeCadaCuerpo,
  conAnchoDeCuerpo,
  conCuerpoAgregado,
  conCuerpoBorrado,
  esEsquinero,
  estadoDelTramo,
  TIPO_POR_DEFECTO,
  ubicarCuerpo,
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
  return { anchoEspacio, cuerpos, uniones, extremoIzq: 'oculto', extremoDer: 'visible' }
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

  test('el esquinero ocupa la profundidad, no el ancho que tenga cargado', () => {
    const esquinero = { ...cuerpo('e1', 999, 'esquinero'), ancho: 999 }
    const barra = barraDeTramo(tramo(128, [esquinero]), PROFUNDIDAD)

    expect(barra.bloques[0].cm).toBe(PROFUNDIDAD)
    expect(barra.bloques[0].porcentaje).toBeCloseTo((56 / 128) * 100)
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

  test('en la esquina, el segundo tramo de 28 cm admite un cuerpo de 28', () => {
    // El punto 0: no hace falta ningún caso especial para el tramo corto.
    const enL = mueble([tramo(128, [cuerpo('e1', PROFUNDIDAD, 'esquinero')]), tramo(28)])
    const conCuerpo = conCuerpoAgregado(enL, 1, 'nuevo')

    expect(conCuerpo.tramos[1].cuerpos[0].ancho).toBe(28)
    expect(estadoDelTramo(conCuerpo.tramos[1], PROFUNDIDAD).libre).toBe(0)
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
    const { mueble: despues, escrito } = alEscribirAncho(m, 'a', '120')

    expect(anchoDe(despues)).toBe(120)
    expect(escrito).toStrictEqual({ cuerpoId: 'a', texto: '120' })
  })

  test('un campo vacío no es un cero: el ancho queda como estaba', () => {
    // La regla que salió del defecto de la 3.3. Sin ella, borrar el último
    // dígito sería imposible: el campo se volvería a llenar solo.
    const { mueble: despues, escrito } = alEscribirAncho(m, 'a', '')

    expect(anchoDe(despues)).toBe(90)
    expect(escrito.texto).toBe('')
  })

  test('un cero tampoco: una sección de 0 no es una sección', () => {
    expect(anchoDe(alEscribirAncho(m, 'a', '0').mueble)).toBe(90)
  })

  test('un ancho sin interior SÍ se aplica: la app no lo frena', () => {
    expect(anchoDe(alEscribirAncho(m, 'a', '2').mueble)).toBe(2)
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
