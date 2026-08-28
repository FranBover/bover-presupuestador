import {
  anchoOcupado,
  anchoUtilDe,
  ESPESOR,
  type Cuerpo,
  type TipoCuerpo,
} from '../../motor/motor.ts'
import type { TramoGuardado } from '../../datos/tipos.ts'

// La logica pura de la pantalla 4. Nada de React y nada de base: recibe datos y
// devuelve datos, igual que mueble/logica.ts.
//
// Lo que NO vive aca es la cuenta del ancho ocupado. Esa es del motor
// (`anchoOcupado`), ya tiene en cuenta las uniones compartidas y el ancho util
// del esquinero, y ya esta probada desde el hito 1 con el arreglo de la 1.3.
// Esta pantalla la consume; no la reescribe.

// ─────────────────────────────────────────────────────────────────────────────
// La barra proporcional
//
// ESPECIFICACION 6.4: cada cuerpo ocupa proporcionalmente su ancho. La palabra
// que decide todo el diseno es "proporcionalmente A QUE": es al ancho de la
// PARED, no a la suma de los cuerpos. Contra la suma, un solo cuerpo llenaria
// la barra entera y la pantalla diria que la pared esta llena; contra la pared,
// lo que se ve libre a la derecha es la pared que falta llenar, que es la unica
// informacion que Fernando necesita mirando el mueble.
//
// Y si los cuerpos se pasan, se ve que se pasan. No se esconde y no se bloquea:
// CLAUDE.md dice que la app nunca lo frena, y un mueble que no entra en la
// pared es un dato, no un error de la aplicacion.
// ─────────────────────────────────────────────────────────────────────────────

export interface BloqueDeBarra {
  cuerpoId: string
  tipo: TipoCuerpo
  /** Lo que ocupa de la pared, en centimetros. */
  cm: number
  /** Su parte de la barra, en porcentaje de la escala. */
  porcentaje: number
}

export interface BarraDeTramo {
  bloques: BloqueDeBarra[]
  /**
   * Contra que ancho se dibuja la barra entera, en centimetros.
   *
   * Es la pared mientras los cuerpos entren, y el ocupado cuando se pasan: sin
   * eso, un mueble que se pasa se saldria de la pantalla y la parte que sobra
   * —justo la que hay que ver— quedaria cortada.
   */
  escala: number
  /**
   * Donde termina la pared, en porcentaje de la barra.
   *
   * Vale 100 mientras entren, y menos cuando se pasan: ahi es la marca que los
   * bloques cruzan, y lo que queda a su derecha es lo que se paso.
   */
  pared: number
  /** Lo que queda de pared sin ocupar, en porcentaje. Cero si se pasaron. */
  libre: number
}

/**
 * Cuanto ocupa cada cuerpo, con el descuento de las uniones compartidas ya
 * repartido.
 *
 * Dos cuerpos con un panel compartido se superponen en exactamente un espesor,
 * asi que el par ocupa `a + b − 1,8`. Ese centimetro y ocho es de los dos, y se
 * reparte mitad y mitad: es una decision de dibujo, no una afirmacion sobre la
 * pieza. Lo que compra es que la suma de los bloques da EXACTAMENTE
 * `anchoOcupado`, o sea que la barra y el contador de abajo nunca se pueden
 * contradecir.
 *
 * En la 3.4 todas las uniones son dobles y el descuento es cero. Queda escrito
 * ahora porque las uniones tocables son la 3.5, y una barra que dejara de
 * cuadrar ese dia se descubriria mirando, no testeando.
 */
export function centimetrosDeCadaCuerpo(tramo: TramoGuardado, profundidad: number): number[] {
  const cms = tramo.cuerpos.map((c) => anchoUtilDe(c, profundidad))
  tramo.uniones.forEach((union, i) => {
    if (union !== 'compartida') return
    cms[i] -= ESPESOR / 2
    cms[i + 1] -= ESPESOR / 2
  })
  return cms.map((cm) => Math.max(0, cm))
}

/**
 * La barra de un tramo: un bloque por cuerpo, la marca de la pared y lo libre.
 *
 * Con la escala en cero —ni pared cargada ni cuerpos— devuelve la barra vacia.
 * Es un estado real y alcanzable: la pantalla 3 no obliga a cargar el ancho de
 * la pared, asi que se puede llegar aca sin el.
 */
export function barraDeTramo(tramo: TramoGuardado, profundidad: number): BarraDeTramo {
  const ocupado = anchoOcupado(tramo, profundidad)
  const pared = Math.max(0, tramo.anchoEspacio)
  const escala = Math.max(pared, ocupado)

  if (escala <= 0) {
    return { bloques: [], escala: 0, pared: 0, libre: 0 }
  }

  const cms = centimetrosDeCadaCuerpo(tramo, profundidad)
  const bloques = tramo.cuerpos.map((cuerpo, i) => ({
    cuerpoId: cuerpo.id,
    tipo: cuerpo.tipo,
    cm: cms[i],
    porcentaje: (cms[i] / escala) * 100,
  }))

  return {
    bloques,
    escala,
    pared: (pared / escala) * 100,
    libre: (Math.max(0, pared - ocupado) / escala) * 100,
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// El estado de un tramo, para decidir que se dice
// ─────────────────────────────────────────────────────────────────────────────

export interface EstadoDelTramo {
  /** El ancho de la pared, tal como lo dejo la pantalla 3. */
  pared: number
  /** Lo que ocupan los cuerpos, del motor. */
  ocupado: number
  /** Lo que falta por llenar. Negativo cuando se pasaron. */
  libre: number
  /** Sin ancho de pared no hay nada contra que contar. */
  sinPared: boolean
}

export function estadoDelTramo(tramo: TramoGuardado, profundidad: number): EstadoDelTramo {
  const pared = Math.max(0, tramo.anchoEspacio)
  const ocupado = anchoOcupado(tramo, profundidad)
  return { pared, ocupado, libre: pared - ocupado, sinPared: pared <= 0 }
}

/** Si el cuerpo es el del rincon, que no se edita ni se borra desde esta pantalla. */
export function esEsquinero(cuerpo: Cuerpo): boolean {
  return cuerpo.tipo === 'esquinero'
}
