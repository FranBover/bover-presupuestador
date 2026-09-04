import { describe, expect, test } from 'vitest'
import { cuerpoVacio, ESPESOR, type Mueble } from '../motor/motor.ts'
import {
  ANGULO_ENTRE_HOJAS_PLEGADAS,
  ANGULO_PUERTA_ABIERTA,
  envolvente,
  planta,
  type PiezaEnPlanta,
  type PuertaEnPlanta,
} from './planta.ts'

// La planta se prueba con numeros, sin Three.js: es la unica forma de saber
// que la L se dibuja donde tiene que estar antes de mirarla.

/** La cocina en L de siempre: rincon con puertas de 45 y 30, una seccion de
 *  puertas en cada pared. Pared 1 de 56 de profundidad, pared 2 de 60. */
function cocinaEnL(): Mueble {
  return {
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
        cuerpos: [
          {
            ...cuerpoVacio('rincon', 'esquinero', 56),
            anchoPuertaEsquinero: 45,
            anchoPuertaEsquinero2: 30,
          },
          { ...cuerpoVacio('a', 'puertas', 90), puertas: 2 },
        ],
        uniones: ['doble'],
        extremoIzq: 'oculto',
        extremoDer: 'visible',
        profundidad: 56,
      },
      {
        cuerpos: [{ ...cuerpoVacio('b', 'puertas', 80), puertas: 1 }],
        uniones: [],
        extremoIzq: 'oculto',
        extremoDer: 'visible',
        profundidad: 60,
      },
    ],
  }
}

const de = (piezas: PiezaEnPlanta[], cuerpoId: string, tipo?: string) =>
  piezas.filter((p) => p.pieza.cuerpoId === cuerpoId && (!tipo || p.pieza.tipo === tipo))

const puertasDe = (piezas: PiezaEnPlanta[], cuerpoId: string) =>
  de(piezas, cuerpoId, 'frente_puerta').map((p) => p.puerta!)

/** Donde termina la punta libre de una hoja cerrada, en el piso. */
function puntaLibre(p: PuertaEnPlanta, giro = 0): { x: number; z: number } {
  // El +x del pivote, girado `frente + giro`, apunta a (cos, −sin).
  const angulo = p.frente + giro
  return {
    x: p.bisagraX + p.sentido * p.largo * Math.cos(angulo),
    z: p.bisagraZ - p.sentido * p.largo * Math.sin(angulo),
  }
}

describe('la pared 1 queda en su lugar', () => {
  test('las piezas del rincon y de su vecina se dibujan tal cual las emite el motor', () => {
    const p = planta(cocinaEnL(), 'izquierda')
    const [lateralA] = de(p, 'rincon', 'lateral')
    expect(lateralA.caja.x).toBeCloseTo(60 + 45 - ESPESOR, 10)
    expect(lateralA.caja).toMatchObject({ z: 0, d: 56 })
    expect(lateralA.caja.w).toBeCloseTo(ESPESOR, 10)
    const piezasDeA = de(p, 'a')
    expect(Math.min(...piezasDeA.map((q) => q.caja.x))).toBeCloseTo(105, 10)
  })
})

describe('la pared 2 se espeja, no se gira', () => {
  test('sus piezas corren a lo largo de +z, pegadas a x = 0, y arrancan donde termina el rincon', () => {
    const p = planta(cocinaEnL(), 'izquierda')
    const piezasDeB = de(p, 'b')
    // El fondo de la seccion b va contra la pared 2: x = 0. Su frente mira hacia
    // adentro, a x = 60, la profundidad de esa pared.
    expect(Math.min(...piezasDeB.map((q) => q.caja.x))).toBe(0)
    const [puerta] = de(p, 'b', 'frente_puerta')
    expect(puerta.caja.x).toBe(60)
    expect(puerta.caja.w).toBeCloseTo(ESPESOR, 10)
    // Y arranca a 56 + 30 = 86 del vertice: lo que el rincon ocupa sobre la pared 2.
    expect(Math.min(...piezasDeB.map((q) => q.caja.z))).toBe(86)
    // Su ancho de 80 corre en z.
    expect(Math.max(...piezasDeB.map((q) => q.caja.z + q.caja.d))).toBeCloseTo(86 + 80, 10)
  })

  test('el frente de la pared 2 mira hacia +x, hacia adentro, igual que el de la pared 1 mira hacia +z', () => {
    const p = planta(cocinaEnL(), 'izquierda')
    const [deB] = puertasDe(p, 'b')
    const [deA] = puertasDe(p, 'a')
    expect(deA.frente).toBe(0)
    expect(deB.frente).toBeCloseTo(Math.PI / 2, 10)
  })

  test('ninguna pieza de una pared se pisa con una de la otra', () => {
    const p = planta(cocinaEnL(), 'izquierda')
    const seSolapan = (a: PiezaEnPlanta, b: PiezaEnPlanta) => {
      const s = (a0: number, a1: number, b0: number, b1: number) =>
        Math.min(a1, b1) - Math.max(a0, b0) > 1e-6
      return (
        s(a.caja.x, a.caja.x + a.caja.w, b.caja.x, b.caja.x + b.caja.w) &&
        s(a.caja.y, a.caja.y + a.caja.h, b.caja.y, b.caja.y + b.caja.h) &&
        s(a.caja.z, a.caja.z + a.caja.d, b.caja.z, b.caja.z + b.caja.d)
      )
    }
    const deLaPared1 = p.filter((q) => q.pieza.cuerpoId !== 'b')
    const deLaPared2 = de(p, 'b')
    for (const a of deLaPared1) {
      for (const b of deLaPared2) {
        expect(
          seSolapan(a, b),
          `${a.pieza.tipo} de ${a.pieza.cuerpoId} contra ${b.pieza.tipo}`,
        ).toBe(false)
      }
    }
  })
})

describe('las bisagras', () => {
  test('con dos puertas en un cuerpo, cada una cuelga de su lado de afuera', () => {
    const p = planta(cocinaEnL(), 'izquierda')
    const [izquierda, derecha] = puertasDe(p, 'a')
    // La seccion a va de 105 a 195 en x.
    expect(izquierda.bisagraX).toBeCloseTo(105, 10)
    expect(derecha.bisagraX).toBeCloseTo(195, 10)
    // Cerradas, las dos llegan hasta el medio.
    expect(puntaLibre(izquierda).x).toBeCloseTo(150, 10)
    expect(puntaLibre(derecha).x).toBeCloseTo(150, 10)
    // Y abiertas, las puntas salen hacia +z, hacia adentro de la cocina.
    expect(puntaLibre(izquierda, izquierda.apertura).z).toBeGreaterThan(56)
    expect(puntaLibre(derecha, derecha.apertura).z).toBeGreaterThan(56)
    expect(Math.abs(izquierda.apertura)).toBeCloseTo(ANGULO_PUERTA_ABIERTA, 10)
  })

  test('una sola puerta cuelga de la punta mas lejana al centro del mueble', () => {
    const p = planta(cocinaEnL(), 'izquierda')
    const [deB] = puertasDe(p, 'b')
    // La seccion b es lo mas lejano del vertice sobre la pared 2: cuelga de su
    // punta de afuera, z = 166, y abre hacia +x.
    expect(deB.bisagraZ).toBeCloseTo(166, 10)
    expect(puntaLibre(deB).z).toBeCloseTo(86, 10)
    expect(puntaLibre(deB, deB.apertura).x).toBeGreaterThan(60)
  })
})

describe('la puerta plegable del rincon', () => {
  test('la hoja de la pared 1 cuelga del mueble en la punta de su brazo y cierra hasta el vertice de adentro', () => {
    const p = planta(cocinaEnL(), 'izquierda')
    const [hoja1, hoja2] = puertasDe(p, 'rincon')
    expect(hoja1.colgadaDe).toBeUndefined()
    expect(hoja1.bisagraX).toBeCloseTo(105, 10)
    expect(hoja1.bisagraZ).toBe(56)
    expect(puntaLibre(hoja1)).toEqual({ x: expect.closeTo(60, 10), z: expect.closeTo(56, 10) })
    // La segunda cuelga de la primera, en el vertice de adentro, y cerrada
    // corre por el frente de la pared 2 hasta la punta de su brazo.
    expect(hoja2.colgadaDe).toBe(p.indexOf(de(p, 'rincon', 'frente_puerta')[0]))
    expect(hoja2.bisagraX).toBe(60)
    expect(hoja2.bisagraZ).toBeCloseTo(56 + ESPESOR, 10)
    expect(puntaLibre(hoja2)).toEqual({ x: expect.closeTo(60, 10), z: expect.closeTo(86, 10) })
  })

  test('abierta, la primera gira un cuarto de vuelta hacia adentro y la segunda se pliega sobre ella', () => {
    const p = planta(cocinaEnL(), 'izquierda')
    const [hoja1, hoja2] = puertasDe(p, 'rincon')
    expect(hoja1.apertura).toBeCloseTo(Math.PI / 2, 10)
    // La punta libre de la hoja 1 termina adentro de la cocina, frente a su bisagra.
    const punta1 = puntaLibre(hoja1, hoja1.apertura)
    expect(punta1.x).toBeCloseTo(105, 10)
    expect(punta1.z).toBeCloseTo(56 + 45, 10)
    // Cerradas estan a 90 grados; abiertas, a ANGULO_ENTRE_HOJAS_PLEGADAS. El
    // giro relativo de la hoja 2 es la diferencia, y con el signo que la
    // pliega sobre la 1: la punta libre de la hoja 2 queda al lado de la
    // bisagra de la hoja 1, del lado de la cocina.
    expect(Math.abs(hoja2.apertura)).toBeCloseTo(Math.PI / 2 - ANGULO_ENTRE_HOJAS_PLEGADAS, 10)
    const relativoCerrada = hoja2.frente - hoja1.frente
    const relativoAbierta = relativoCerrada + hoja2.apertura
    expect(relativoCerrada).toBeCloseTo(Math.PI / 2, 10)
    expect(relativoAbierta).toBeCloseTo(ANGULO_ENTRE_HOJAS_PLEGADAS, 10)
    // Hecha la cuenta en el mundo: la bisagra de la hoja 2 gira con la hoja 1,
    // y la hoja 2 gira `relativoAbierta` desde ahi.
    const giro1 = hoja1.frente + hoja1.apertura
    const dx = hoja2.bisagraX - hoja1.bisagraX
    const dz = hoja2.bisagraZ - hoja1.bisagraZ
    const bisagra2 = {
      x: hoja1.bisagraX + dx * Math.cos(giro1) + dz * Math.sin(giro1),
      z: hoja1.bisagraZ - dx * Math.sin(giro1) + dz * Math.cos(giro1),
    }
    const angulo2 = giro1 + relativoAbierta
    const punta2 = {
      x: bisagra2.x + hoja2.sentido * hoja2.largo * Math.cos(angulo2),
      z: bisagra2.z - hoja2.sentido * hoja2.largo * Math.sin(angulo2),
    }
    // La bisagra entre hojas salio de la esquina del mueble hacia la cocina...
    expect(bisagra2.z).toBeGreaterThan(56 + 40)
    // ...y la hoja 2 sigue hacia adentro, casi paralela a la 1: mas lejos de
    // la pared 1 que su bisagra, y a menos de un espesor de largo de la
    // linea de la hoja 1.
    expect(punta2.z).toBeGreaterThan(bisagra2.z)
    expect(Math.abs(punta2.x - punta1.x)).toBeLessThan(hoja2.largo)
  })
})

describe('"derecha" es el espejo del conjunto', () => {
  test('las cajas se dan vuelta en x y las puertas con ellas', () => {
    const izq = planta(cocinaEnL(), 'izquierda')
    const der = planta(cocinaEnL(), 'derecha')
    expect(der).toHaveLength(izq.length)
    izq.forEach((a, i) => {
      const b = der[i]
      expect(b.caja.x).toBeCloseTo(-(a.caja.x + a.caja.w), 10)
      expect(b.caja.w).toBe(a.caja.w)
      expect(b.caja.z).toBe(a.caja.z)
      if (a.puerta && b.puerta) {
        expect(b.puerta.bisagraX).toBeCloseTo(-a.puerta.bisagraX, 10)
        expect(b.puerta.frente).toBeCloseTo(-a.puerta.frente, 10)
        expect(b.puerta.sentido).toBe(-a.puerta.sentido)
        expect(b.puerta.apertura).toBeCloseTo(-a.puerta.apertura, 10)
      }
    })
  })

  test('sin orientacion elegida es "derecha", el default de la pantalla 3', () => {
    expect(planta(cocinaEnL(), undefined)).toEqual(planta(cocinaEnL(), 'derecha'))
  })

  test('espejada, la puerta de la pared 2 sigue abriendo hacia adentro de la cocina', () => {
    const [deB] = puertasDe(planta(cocinaEnL(), 'derecha'), 'b')
    // La pared 2 ahora esta en x negativo y su frente mira hacia −x.
    expect(deB.bisagraX).toBe(-60)
    expect(puntaLibre(deB, deB.apertura).x).toBeLessThan(-60)
  })
})

describe('la caja que envuelve', () => {
  test('cubre las dos paredes de la L', () => {
    const e = envolvente(planta(cocinaEnL(), 'izquierda').map((p) => p.caja))
    expect(e.minX).toBe(0)
    expect(e.maxX).toBeCloseTo(105 + 90, 10)
    expect(e.minZ).toBe(0)
    expect(e.maxZ).toBeCloseTo(86 + 80, 10)
    expect(e.maxY).toBe(74)
  })

  test('un mueble de una sola pared queda como siempre', () => {
    const m = cocinaEnL()
    m.tramos = [m.tramos[0]]
    m.tramos[0].cuerpos = [m.tramos[0].cuerpos[1]]
    m.tramos[0].uniones = []
    const p = planta(m, undefined)
    const e = envolvente(p.map((q) => q.caja))
    // Sin rincon no hay espejo que aplicar: "derecha" da vuelta el mueble en
    // x igual, que para un mueble simetrico no cambia nada que se vea.
    expect(e.maxX - e.minX).toBeCloseTo(90, 10)
    expect(e.maxZ - e.minZ).toBeCloseTo(56 + ESPESOR, 10)
  })
})
