import { piezasDeMueble, rinconDe, type Mueble, type Pieza } from '../motor/motor.ts'
import type { OrientacionEsquina } from '../datos/tipos.ts'

// ─────────────────────────────────────────────────────────────────────────────
// La planta: donde va cada pieza en el mundo
//
// El motor no sabe de geometria real: cada tramo arranca en su propio x = 0 y
// `piezasDeMueble` los concatena sin ningun offset (ESPECIFICACION 10 decidio
// no construir una herramienta de dibujo, y CLAUDE.md quiere el motor puro).
// La vista 3D si necesita saber donde va cada cosa para dibujar la L, y esa
// cuenta vive aca, pura y sin Three.js, para poder probarla con numeros.
//
// El sistema de mundo es el del tramo del rincon (ESPECIFICACION 4.3): el
// vertice de la esquina en el origen, la pared 1 a lo largo de +x, la
// profundidad hacia +z —hacia adentro de la cocina— y el alto en +y. La pared
// 2 corre a lo largo de +z pegada a x = 0.
//
// **El segundo tramo se espeja, no se gira.** En el modelo los dos tramos
// "arrancan en el vertice": el x = 0 de cada uno es el rincon. Para la pared 2
// eso significa que su ancho corre hacia +z y su frente mira hacia +x, hacia
// adentro. Un giro de 90 grados no puede dar las dos cosas a la vez: gira el
// ancho hacia +z y el frente queda mirando hacia −x, afuera de la cocina —o al
// reves—. Eso era lo que se veia: un mueble mirando para un lado y el otro
// para el otro. Lo que corresponde es cambiar los ejes, x por z, que es una
// reflexion. Como todas las piezas son cajas alineadas a los ejes, una caja
// reflejada sigue siendo una caja: solo cambian de lugar sus medidas.
//
// **"Derecha" es el espejo del conjunto entero.** No hay una izquierda
// geometrica unica —ningun plano de la casa dice cual es—, asi que es una
// convencion: con el rincon en el origen y la pared 1 hacia +x, la pared 2
// queda a la izquierda de quien mira la pared 1. Esa es "izquierda". "Derecha"
// es lo mismo espejado en x, mueble entero, bisagras incluidas: que es lo que
// es una cocina en L dada vuelta. Fernando prueba una, mira, y si dobla para
// el lado que no es toca la otra.
// ─────────────────────────────────────────────────────────────────────────────

/** Una caja alineada a los ejes del mundo. */
export interface CajaEnMundo {
  x: number
  y: number
  z: number
  w: number
  h: number
  d: number
}

/**
 * Una hoja de puerta ya ubicada: gira sobre su bisagra, no sobre su centro.
 *
 * `frente` es hacia donde mira: el angulo θ tal que la normal hacia afuera es
 * (sin θ, cos θ) en el plano del piso. 0 mira hacia +z, como todo el frente de
 * la pared 1; π/2 mira hacia +x, como el frente de la pared 2. `sentido` dice
 * hacia que lado del pivote se extiende la hoja, en el sistema del pivote: +1
 * a lo largo de su +x, −1 a lo largo de su −x. Con las dos cosas, el pivote
 * en la bisagra girado `frente` y una caja de `largo` × alto × ESPESOR corrida
 * `sentido · largo / 2` reproducen exactamente la pieza del motor.
 *
 * `apertura` es cuanto gira al abrirse del todo, con signo, sumado a `frente`.
 * Va con el signo que la abre hacia afuera del mueble.
 */
export interface PuertaEnPlanta {
  bisagraX: number
  bisagraZ: number
  frente: number
  sentido: 1 | -1
  largo: number
  apertura: number
  /**
   * La segunda hoja del rincon va colgada de la primera: su pivote es hijo
   * del de aquella, y la apertura es relativa a ella. Es el indice, en la
   * lista de la planta, de la hoja de la que cuelga.
   */
  colgadaDe?: number
}

export interface PiezaEnPlanta {
  pieza: Pieza
  caja: CajaEnMundo
  puerta?: PuertaEnPlanta
}

/**
 * De que lado de x esta la cocina, o sea desde donde se mira el mueble: +1
 * con el rincon a la izquierda, −1 con el rincon a la derecha, que es el
 * espejo. Los frentes miran hacia +z y hacia ese lado de x; una camara puesta
 * del otro lado ve el mueble desde atras de la pared 2.
 */
export function ladoDeLaCocina(orientacion: OrientacionEsquina | undefined): 1 | -1 {
  return orientacion === 'izquierda' ? 1 : -1
}

/** Cuanto se abre una puerta comun: una bisagra de mueble no pasa de aca. */
export const ANGULO_PUERTA_ABIERTA = (100 * Math.PI) / 180

/**
 * La puerta plegable del rincon, abierta: la primera hoja gira un cuarto de
 * vuelta sobre su bisagra al mueble y la segunda se pliega sobre ella hasta
 * quedarle casi paralela, como en la foto de Fernando. El angulo que queda
 * entre las dos es este.
 */
export const ANGULO_ENTRE_HOJAS_PLEGADAS = (20 * Math.PI) / 180

/** Un punto en el piso. */
interface Punto {
  x: number
  z: number
}

/** Como se ubica un tramo en el mundo. */
interface Colocacion {
  /** Si sus ejes se cambian: x del tramo → z del mundo, z del tramo → x del mundo. */
  espejada: boolean
  /** Cuanto se corre a lo largo de la pared, desde el vertice. */
  desplazamiento: number
}

const EN_SU_LUGAR: Colocacion = { espejada: false, desplazamiento: 0 }

function punto(x: number, z: number, c: Colocacion): Punto {
  return c.espejada ? { x: z, z: x + c.desplazamiento } : { x: x + c.desplazamiento, z }
}

function cajaEnMundo(p: Pieza, c: Colocacion): CajaEnMundo {
  const { x, y, z, w, h, d } = p.caja
  const a = punto(x, z, c)
  const b = punto(x + w, z + d, c)
  return {
    x: Math.min(a.x, b.x),
    y,
    z: Math.min(a.z, b.z),
    w: Math.abs(b.x - a.x),
    h,
    d: Math.abs(b.z - a.z),
  }
}

/**
 * Hacia donde mira una pieza de frente, en el mundo. El motor emite los
 * frentes con el espesor en z (miran hacia +z) salvo la segunda hoja del
 * rincon, que lo tiene en x (mira hacia +x). Espejar el tramo cambia una cosa
 * por la otra.
 */
function frenteDe(p: Pieza, c: Colocacion): number {
  const miraEnZ = p.espesorEje === 'z'
  return miraEnZ !== c.espejada ? 0 : Math.PI / 2
}

/**
 * La puerta, a partir de donde va la bisagra y donde va la punta libre, las
 * dos en el mundo y sobre la cara de atras de la hoja.
 *
 * El sentido sale de comparar hacia donde va la hoja con el +x del pivote,
 * que girado `frente` apunta a (cos θ, −sin θ). Y la apertura lleva el signo
 * que manda la punta libre hacia la normal: en el sistema del pivote, girar
 * φ manda su +x a (cos φ, −sin φ), asi que una hoja que se extiende por +x
 * sale hacia +z —afuera— con φ negativo, y una que se extiende por −x, con
 * φ positivo.
 */
function puerta(
  bisagra: Punto,
  libre: Punto,
  frente: number,
  angulo: number,
  colgadaDe?: number,
): PuertaEnPlanta {
  const dx = libre.x - bisagra.x
  const dz = libre.z - bisagra.z
  const largo = Math.hypot(dx, dz)
  const haciaMasX = dx * Math.cos(frente) - dz * Math.sin(frente)
  const sentido: 1 | -1 = haciaMasX >= 0 ? 1 : -1
  return {
    bisagraX: bisagra.x,
    bisagraZ: bisagra.z,
    frente,
    sentido,
    largo,
    apertura: -sentido * angulo,
    ...(colgadaDe === undefined ? {} : { colgadaDe }),
  }
}

/** Las dos puntas de una hoja del motor, en el mundo, sobre su cara de atras. */
function puntasDe(p: Pieza, c: Colocacion): [Punto, Punto] {
  const { x, z, w, d } = p.caja
  // La cara de atras es la de menor coordenada en el eje del espesor.
  return p.espesorEje === 'z'
    ? [punto(x, z, c), punto(x + w, z, c)]
    : [punto(x, z, c), punto(x, z + d, c)]
}

/**
 * Donde va cada pieza del mueble, ya en el mundo, y como gira cada puerta.
 *
 * La lista sale en el mismo orden que `piezasDeMueble`, asi que quien la use
 * puede cruzarla con el motor por indice.
 */
export function planta(
  mueble: Mueble,
  orientacion: OrientacionEsquina | undefined,
): PiezaEnPlanta[] {
  const piezas = piezasDeMueble(mueble)
  const rincon = rinconDe(mueble)
  const indiceDelRincon = rincon?.indiceTramo ?? 0

  // El tramo del rincon queda en su lugar; el otro se espeja y se corre lo que
  // el rincon ocupa sobre su pared. Sin rincon —dos tramos sueltos, que la
  // interfaz no produce— se corre la profundidad, para que no se pisen.
  const colocaciones = mueble.tramos.map((_, i): Colocacion => {
    if (mueble.tramos.length < 2 || i === indiceDelRincon) return EN_SU_LUGAR
    return {
      espejada: true,
      desplazamiento: rincon ? rincon.medidas.pared2 : mueble.tramos[indiceDelRincon].profundidad,
    }
  })
  const colocacionDe = new Map<string, Colocacion>()
  mueble.tramos.forEach((tramo, i) => {
    for (const cuerpo of tramo.cuerpos) colocacionDe.set(cuerpo.id, colocaciones[i])
  })
  const colocacion = (p: Pieza) => colocacionDe.get(p.cuerpoId) ?? EN_SU_LUGAR

  const cajas = piezas.map((p) => cajaEnMundo(p, colocacion(p)))
  const centro = centroDe(cajas)

  // Las puertas de cada cuerpo, ordenadas por donde arrancan en su tramo:
  // hace falta para decidir de que lado va la bisagra de cada una.
  const puertasPorCuerpo = new Map<string, number[]>()
  piezas.forEach((p, i) => {
    if (p.tipo !== 'frente_puerta') return
    const lista = puertasPorCuerpo.get(p.cuerpoId) ?? []
    lista.push(i)
    puertasPorCuerpo.set(p.cuerpoId, lista)
  })
  puertasPorCuerpo.forEach((lista) =>
    lista.sort(
      (a, b) => piezas[a].caja.x - piezas[b].caja.x || piezas[a].caja.z - piezas[b].caja.z,
    ),
  )

  const resultado: PiezaEnPlanta[] = piezas.map((pieza, i) => ({ pieza, caja: cajas[i] }))

  puertasPorCuerpo.forEach((indices, cuerpoId) => {
    const esRincon = rincon?.cuerpo.id === cuerpoId
    if (esRincon && indices.length === 2) {
      colocarPuertaDelRincon(resultado, indices[0], indices[1], colocacion(piezas[indices[0]]))
      return
    }
    indices.forEach((indice, posicion) => {
      const p = piezas[indice]
      const c = colocacion(p)
      const [a, b] = puntasDe(p, c)
      const bisagraEnA = bisagraEnLaPrimeraPunta(indices.length, posicion, a, b, centro)
      resultado[indice].puerta = puerta(
        bisagraEnA ? a : b,
        bisagraEnA ? b : a,
        frenteDe(p, c),
        ANGULO_PUERTA_ABIERTA,
      )
    })
  })

  return orientacion === 'izquierda' ? resultado : espejar(resultado)
}

/**
 * De que lado va la bisagra. No es un dato del motor —la geometria no dice
 * nada de herrajes— asi que es una suposicion solo para el dibujo, del mismo
 * espiritu que `ALTO_PUERTA_TRES_BISAGRAS`: razonable, no medida.
 *
 * Con dos o mas puertas en el mismo cuerpo, las bisagras van hacia afuera: la
 * primera mitad se cuelga de su primera punta y la segunda mitad de la
 * segunda, que es como se arma un mueble de dos puertas de verdad. Con una
 * sola no hay "afuera" del cuerpo: se cuelga de la punta mas lejana al centro
 * del mueble entero, para que la puerta de una punta abra hacia esa punta y no
 * hacia el pasillo del medio.
 */
function bisagraEnLaPrimeraPunta(
  cuantas: number,
  posicion: number,
  a: Punto,
  b: Punto,
  centro: Punto,
): boolean {
  if (cuantas > 1) return posicion < cuantas / 2
  return Math.hypot(a.x - centro.x, a.z - centro.z) >= Math.hypot(b.x - centro.x, b.z - centro.z)
}

/**
 * La puerta plegable del rincon: dos hojas que cerradas quedan a 90 grados,
 * encontrandose en el vertice de adentro de la L.
 *
 * La primera —la de la pared 1— va colgada del mueble por su punta lejana al
 * vertice, el lateral de la punta de su brazo, y abre un cuarto de vuelta
 * hacia adentro de la cocina. La segunda va colgada de la primera, en el
 * vertice de adentro, y al abrir se pliega sobre ella hasta quedarle casi
 * paralela (`ANGULO_ENTRE_HOJAS_PLEGADAS`). Es lo que se ve en la foto: las
 * dos hojas salen juntas hacia la cocina, como un libro entreabierto.
 *
 * Que sea la hoja de la pared 1 la que va al mueble es una eleccion de dibujo,
 * no un dato: Fernando la puede armar al reves. Esta anotado en
 * PREGUNTAS-FERNANDO.
 */
function colocarPuertaDelRincon(
  resultado: PiezaEnPlanta[],
  indiceHoja1: number,
  indiceHoja2: number,
  c: Colocacion,
) {
  const hoja1 = resultado[indiceHoja1].pieza
  const hoja2 = resultado[indiceHoja2].pieza
  // El motor emite la hoja 1 con el espesor en z desde el vertice de adentro
  // hacia la punta del brazo, y la hoja 2 con el espesor en x. Con el tramo
  // del rincon nunca espejado, eso es literal en el mundo.
  const [verticeHoja1, puntaHoja1] = puntasDe(hoja1, c)
  const [cercaHoja2, puntaHoja2] = puntasDe(hoja2, c)

  resultado[indiceHoja1].puerta = puerta(puntaHoja1, verticeHoja1, frenteDe(hoja1, c), Math.PI / 2)

  // Colgada de la primera: la bisagra entre las dos esta donde el canto libre
  // de la hoja 1 se encuentra con la cara de atras de la hoja 2. Al abrir, la
  // hoja 2 gira respecto de la 1 hasta plegarse sobre ella: parte de estar a
  // 90 grados y llega a ANGULO_ENTRE_HOJAS_PLEGADAS.
  const pliegue = Math.PI / 2 - ANGULO_ENTRE_HOJAS_PLEGADAS
  resultado[indiceHoja2].puerta = puerta(
    cercaHoja2,
    puntaHoja2,
    frenteDe(hoja2, c),
    pliegue,
    indiceHoja1,
  )
  // `puerta` puso la apertura con el signo de una hoja que abre hacia afuera
  // sobre su propia bisagra. Plegarse sobre la otra es girar al reves.
  resultado[indiceHoja2].puerta.apertura *= -1
}

/** El centro del mueble en el piso, de la caja que envuelve a todas las piezas. */
function centroDe(cajas: CajaEnMundo[]): Punto {
  const e = envolvente(cajas)
  return { x: (e.minX + e.maxX) / 2, z: (e.minZ + e.maxZ) / 2 }
}

export interface Envolvente {
  minX: number
  maxX: number
  minY: number
  maxY: number
  minZ: number
  maxZ: number
}

/** La caja que envuelve a todas. Con la lista vacia, todo en cero. */
export function envolvente(cajas: CajaEnMundo[]): Envolvente {
  const e: Envolvente = { minX: 0, maxX: 0, minY: 0, maxY: 0, minZ: 0, maxZ: 0 }
  cajas.forEach((c, i) => {
    if (i === 0) {
      e.minX = c.x
      e.maxX = c.x + c.w
      e.minY = c.y
      e.maxY = c.y + c.h
      e.minZ = c.z
      e.maxZ = c.z + c.d
      return
    }
    e.minX = Math.min(e.minX, c.x)
    e.maxX = Math.max(e.maxX, c.x + c.w)
    e.minY = Math.min(e.minY, c.y)
    e.maxY = Math.max(e.maxY, c.y + c.h)
    e.minZ = Math.min(e.minZ, c.z)
    e.maxZ = Math.max(e.maxZ, c.z + c.d)
  })
  return e
}

/**
 * El mueble entero dado vuelta en x, bisagras incluidas. Una caja espejada es
 * la misma caja corrida; una puerta espejada mira al angulo opuesto, se
 * extiende para el otro lado y abre al reves.
 */
function espejar(piezas: PiezaEnPlanta[]): PiezaEnPlanta[] {
  return piezas.map(({ pieza, caja, puerta: p }) => ({
    pieza,
    caja: { ...caja, x: -(caja.x + caja.w) },
    ...(p
      ? {
          puerta: {
            ...p,
            bisagraX: -p.bisagraX,
            frente: -p.frente,
            sentido: (p.sentido * -1) as 1 | -1,
            apertura: -p.apertura,
          },
        }
      : {}),
  }))
}
