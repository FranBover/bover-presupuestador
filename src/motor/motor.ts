import {
  ESPESOR,
  FONDO_ESPESOR,
  MARGEN_VARIOS,
  MULTIPLICADOR_MANO_OBRA,
  RECARGO_BANCARIZADO,
  RECARGO_TARJETA,
  RECARGO_50_50,
  ALTO_PUERTA_TRES_BISAGRAS,
  ALTURA_ZOCALO,
  HOLGURA_FRENTE,
  ALTO_FAJA_SUPERIOR,
  PLACA_ALTO,
  KERF,
  type Cuerpo,
  type Tramo,
  type Mueble,
  type Pieza,
  type Material,
  type Herrajes,
  type Problema,
  type ConsumoPlacas,
} from './dominio.ts'
import { type ListaPrecios, precio } from './precios.ts'
import {
  entraEnLaPlaca,
  mensajeDePiezasQueNoEntran,
  PiezaQueNoEntra,
  planificarTodo,
} from './corte.ts'

export function interiorDe(cuerpo: Cuerpo): number {
  return cuerpo.ancho - 2 * ESPESOR
}

// Cuanto de la pared ocupa el tramo. Suma anchos utiles, no anchos cargados:
// en un esquinero manda lo que el rincon ocupa de verdad sobre esa pared —la
// profundidad del brazo VECINO mas su puerta, ver `medidasDelRincon`—, igual
// que en piezasDeTramo. Antes sumaba cuerpo.ancho y el contador de la pantalla
// 4 mentia en cuanto habia un esquinero. La profundidad vecina es obligatoria
// justamente para que no se pueda llamar de la manera que daba mal; en un
// tramo sin esquinero no se usa.
export function anchoOcupado(tramo: Tramo, profundidadDelBrazoVecino: number): number {
  const suma = tramo.cuerpos.reduce((a, c) => a + anchoUtilDe(c, profundidadDelBrazoVecino), 0)
  const compartidas = tramo.uniones.filter((u) => u === 'compartida').length
  return suma - compartidas * ESPESOR
}

/**
 * El tramo sin uno de sus cuerpos, y sin una de sus uniones.
 *
 * Sacar un cuerpo tiene que sacar una union con el: los laterales pertenecen a
 * la union, no al cuerpo (ESPECIFICACION 5.2), asi que `uniones` siempre tiene
 * que quedar en `cuerpos − 1`. Sin eso `validarMueble` levanta
 * `uniones_descuadradas` y `anchoOcupado` sale mal.
 *
 * La que se va es la de su izquierda, salvo que sea el primero, que se lleva la
 * de su derecha: en los dos casos la union que desaparece es una de las suyas.
 *
 * Es generico sobre el tramo para que sirva igual con `TramoGuardado`, que le
 * agrega el ancho de la pared y no cambia nada de esta cuenta.
 */
export function sinCuerpoEn<T extends Tramo>(tramo: T, indice: number): T {
  if (indice < 0 || indice >= tramo.cuerpos.length) return tramo
  const union = indice > 0 ? indice - 1 : 0
  return {
    ...tramo,
    cuerpos: tramo.cuerpos.filter((_, i) => i !== indice),
    uniones: tramo.uniones.filter((_, i) => i !== union),
  }
}

export function contarLaterales(tramo: Tramo): number {
  const extremos =
    (tramo.extremoIzq === 'sin_lateral' ? 0 : 1) + (tramo.extremoDer === 'sin_lateral' ? 0 : 1)
  const internos = tramo.uniones.reduce((a, u) => a + (u === 'compartida' ? 1 : 2), 0)
  return extremos + internos
}

/**
 * Lo que el rincon ocupa sobre cada pared, y de donde sale.
 *
 * El rincon es un solo modulo en L, como el que arma Fernando: el rectangulo
 * CIEGO del vertice —que mide la profundidad de la pared 2 a lo largo de la
 * pared 1 y la profundidad de la pared 1 a lo largo de la pared 2, porque es
 * lo que los muebles de la otra pared tapan— mas un BRAZO sobre cada pared,
 * del ancho de la hoja de esa pared. Las dos hojas se encuentran en el
 * vertice de adentro de la L y cada una tapa el lateral de la punta de su
 * brazo (ESPECIFICACION 5.2).
 *
 *     pared1 = profundidadPared2 + puerta1
 *     pared2 = profundidadPared1 + puerta2
 *
 * Todo sale de aca: `anchoUtilDe` y `anchoOcupado` usan `pared1`, la vista 3D
 * corre el segundo tramo `pared2` desde el vertice, y la pantalla 4 descuenta
 * los dos de sus paredes. Escrito en un solo lugar por la misma razon que
 * `anchoUtilDe`: duplicar la regla es lo que causo DEUDA-MOTOR 4 y 11.
 */
export interface MedidasDelRincon {
  profundidadPared1: number
  profundidadPared2: number
  /** Ancho de la hoja sobre la pared 1. Cero si no esta cargada: caja ciega. */
  puerta1: number
  /** Ancho de la hoja sobre la pared 2. Sin cargar, cae en la primera. */
  puerta2: number
  /** Lo que ocupa sobre la pared 1, desde el vertice. */
  pared1: number
  /** Lo que ocupa sobre la pared 2, desde el vertice. */
  pared2: number
}

export function medidasDelRincon(
  cuerpo: Cuerpo,
  profundidadPared1: number,
  profundidadPared2: number,
): MedidasDelRincon {
  const puerta1 = cuerpo.anchoPuertaEsquinero ?? 0
  const puerta2 = cuerpo.anchoPuertaEsquinero2 ?? puerta1
  return {
    profundidadPared1,
    profundidadPared2,
    puerta1,
    puerta2,
    pared1: profundidadPared2 + puerta1,
    pared2: profundidadPared1 + puerta2,
  }
}

/**
 * La profundidad del OTRO brazo de la esquina, que es la que necesita el
 * rincon de este tramo para saber cuanto ocupa sobre su pared. Sin otro tramo
 * cae en la propia: es un mueble de una sola pared, y un esquinero ahi —los
 * tests lo hacen— se comporta como si las dos paredes midieran lo mismo.
 */
export function profundidadDelBrazoVecino(
  mueble: Pick<Mueble, 'tramos'>,
  indiceTramo: number,
): number {
  const propio = mueble.tramos[indiceTramo]
  const vecino = mueble.tramos[indiceTramo === 0 ? 1 : 0]
  return vecino?.profundidad ?? propio?.profundidad ?? 0
}

// El esquinero ocupa sobre su pared el rincon ciego mas su brazo, no su ancho
// cargado (`medidasDelRincon`). Vive aca y no repetido en cada lugar que lo
// necesite: duplicar la regla es lo que causo DEUDA-MOTOR 4. La profundidad
// vecina solo se usa para el esquinero; en cualquier otro cuerpo manda el
// ancho.
export function anchoUtilDe(cuerpo: Cuerpo, profundidadDelBrazoVecino: number): number {
  return cuerpo.tipo === 'esquinero'
    ? medidasDelRincon(cuerpo, 0, profundidadDelBrazoVecino).pared1
    : cuerpo.ancho
}

/** El rincon del mueble, con sus medidas. */
export interface Rincon {
  cuerpo: Cuerpo
  indiceTramo: number
  medidas: MedidasDelRincon
}

/** El rincon del mueble, o null si no tiene. Si hubiera mas de uno —no hay
 *  forma de crearlo desde la interfaz— vale el primero. */
export function rinconDe(mueble: Pick<Mueble, 'tramos'>): Rincon | null {
  for (const [indiceTramo, tramo] of mueble.tramos.entries()) {
    const cuerpo = tramo.cuerpos.find((c) => c.tipo === 'esquinero')
    if (!cuerpo) continue
    const medidas = medidasDelRincon(
      cuerpo,
      tramo.profundidad,
      profundidadDelBrazoVecino(mueble, indiceTramo),
    )
    return { cuerpo, indiceTramo, medidas }
  }
  return null
}

type Emitir = (
  tipo: Pieza['tipo'],
  cuerpoId: string,
  caja: Pieza['caja'],
  espesorEje: Pieza['espesorEje'],
  visible: boolean,
  vetaVertical: boolean,
  material?: Material,
) => void

/**
 * Las piezas del rincon: un solo modulo en L, como el que arma Fernando.
 *
 * Todo en el sistema del tramo al que pertenece el cuerpo (ESPECIFICACION
 * 4.3), con el vertice de la esquina en `x`, la pared 1 a lo largo de +x y la
 * pared 2 a lo largo de +z. Las piezas del brazo de la pared 2 se pasan de la
 * profundidad del tramo a proposito: son del rincon, no del segundo tramo, y
 * la vista 3D las dibuja donde estan. Lo que ocupa sobre cada pared sale de
 * `medidasDelRincon`; aca solo se recortan las piezas.
 *
 * El piso, el techo y cada estante son dos rectangulos que forman la L: el
 * brazo de la pared 1 a lo ancho entero, y el de la pared 2 a continuacion,
 * sin pisarse. El plan de corte solo entiende rectangulos, y una L se corta
 * asi de verdad, en dos.
 *
 * Los laterales son los de las dos puntas. En el vertice no hay ninguno —ahi
 * la L sigue— y en cada punta manda lo de siempre: la union con el vecino de
 * la pared 1, y el extremo del vertice del otro tramo en la pared 2.
 *
 * Las hojas de la puerta se encuentran en el vertice de adentro, a 90°. La
 * segunda arranca detras del canto de la primera, asi que se corta un espesor
 * mas angosta que el ancho cargado: es el unico lugar donde una medida de
 * Fernando no sale entera, y es un espesor, no una decision.
 *
 * Con las dos hojas en cero no hay brazos: queda el rectangulo ciego cerrado
 * por sus dos laterales, que es un rincon muerto de verdad. Los `Math.min` de
 * abajo son para que ese caso —y el de una sola hoja— sigan dando rectangulos
 * validos en vez de piezas que se pisan.
 */
function piezasDelRincon(
  cuerpo: Cuerpo,
  x: number,
  medidas: MedidasDelRincon,
  tramo: Tramo,
  indiceCuerpo: number,
  otroTramo: Tramo | undefined,
  mueble: Mueble,
  emitir: Emitir,
): void {
  const { alto } = mueble
  const { profundidadPared1: prof1, profundidadPared2: prof2, puerta1, puerta2 } = medidas
  const { pared1, pared2 } = medidas
  const ultimo = tramo.cuerpos.length - 1
  const id = cuerpo.id

  // Hasta donde llega cada brazo antes de su lateral, y hasta donde llega el
  // brazo de la pared 1 en profundidad si el lateral de la pared 2 esta antes
  // (una segunda hoja mas angosta que un espesor).
  const anchoBrazoA = pared1 - ESPESOR
  const finBrazoB = pared2 - ESPESOR
  const profBrazoA = Math.min(prof1, finBrazoB)
  const anchoBrazoB = Math.min(prof2, anchoBrazoA)
  const hayBrazoB = finBrazoB > prof1

  // Los dos laterales, uno en la punta de cada brazo.
  const hayLateralA = !(indiceCuerpo === ultimo && tramo.extremoDer === 'sin_lateral')
  if (hayLateralA) {
    const visible = indiceCuerpo === ultimo && tramo.extremoDer === 'visible'
    emitir(
      'lateral',
      id,
      { x: x + pared1 - ESPESOR, y: 0, z: 0, w: ESPESOR, h: alto, d: prof1 },
      'x',
      visible,
      true,
    )
  }
  // El de la pared 2 es la punta del vertice del otro tramo: se ve si ese
  // extremo esta a la vista, y existe siempre, porque sin el la L queda
  // abierta. `sin_lateral` en ese extremo le saca el suyo al primer cuerpo
  // del otro tramo, que se apoya en este.
  emitir(
    'lateral',
    id,
    { x, y: 0, z: finBrazoB, w: prof2, h: alto, d: ESPESOR },
    'z',
    otroTramo?.extremoIzq === 'visible',
    true,
  )

  // Una L horizontal: piso, techo o estante. El retranqueo es el de los
  // estantes, 2 cm desde el frente de cada brazo.
  const enL = (tipo: 'piso' | 'techo' | 'estante', y: number, retranqueo: number) => {
    emitir(
      tipo,
      id,
      { x, y, z: 0, w: anchoBrazoA, h: ESPESOR, d: profBrazoA - retranqueo },
      'y',
      false,
      false,
    )
    if (!hayBrazoB) return
    const desde = prof1 - retranqueo
    emitir(
      tipo,
      id,
      { x, y, z: desde, w: anchoBrazoB - retranqueo, h: ESPESOR, d: finBrazoB - desde },
      'y',
      false,
      false,
    )
  }

  if (cuerpo.llevaPiso) enL('piso', 0, 0)

  if (cuerpo.llevaTecho) {
    if (mueble.arquetipo === 'bajo_mesada') {
      // Cuatro fajas de canto bordeando la L, como en cualquier bajo mesada
      // (ver piezasDeTramo): las dos de fondo contra las paredes y las dos de
      // frente encontrandose en el vertice de adentro. Donde dos se cruzan,
      // una arranca un espesor despues para no pisar a la otra: ese
      // cuadradito de ESPESOR x ESPESOR es la esquina que en el taller se
      // ingletea, y aca lo cubre una sola de las dos.
      const y = alto - ALTO_FAJA_SUPERIOR
      const h = ALTO_FAJA_SUPERIOR
      emitir('faja_superior', id, { x, y, z: 0, w: anchoBrazoA, h, d: ESPESOR }, 'z', false, false)
      if (finBrazoB > ESPESOR) {
        emitir(
          'faja_superior',
          id,
          { x, y, z: ESPESOR, w: ESPESOR, h, d: finBrazoB - ESPESOR },
          'x',
          false,
          false,
        )
      }
      const hayFrenteA = puerta1 > ESPESOR
      if (hayFrenteA) {
        emitir(
          'faja_superior',
          id,
          { x: x + prof2, y, z: prof1 - ESPESOR, w: puerta1 - ESPESOR, h, d: ESPESOR },
          'z',
          false,
          false,
        )
      }
      if (hayBrazoB) {
        const desde = hayFrenteA ? prof1 - ESPESOR : prof1
        emitir(
          'faja_superior',
          id,
          { x: x + prof2 - ESPESOR, y, z: desde, w: ESPESOR, h, d: finBrazoB - desde },
          'x',
          false,
          false,
        )
      }
    } else {
      enL('techo', alto - ESPESOR, 0)
    }
  }

  for (let j = 0; j < cuerpo.estantes; j++) {
    enL('estante', (alto * (j + 1)) / (cuerpo.estantes + 1), 2)
  }

  // El rincon no lleva fondo: se amura directo a las dos paredes de la
  // esquina. Es un hecho de la L, no una eleccion de Fernando, asi que
  // `cuerpo.llevaFondo` se ignora en vez de confiar en que la interfaz nunca
  // lo ponga en true.

  // Las dos hojas, superpuestas como cualquier frente, cada una en el plano
  // del frente de su pared. La holgura con el vecino de cada pared es media,
  // como entre cualquier par de frentes vecinos (ver piezasDeTramo).
  const vecinoEnPared1 = indiceCuerpo < ultimo
  const vecinoEnPared2 = (otroTramo?.cuerpos.length ?? 0) > 0
  if (puerta1 > 0) {
    const w = puerta1 - (vecinoEnPared1 ? HOLGURA_FRENTE / 2 : 0)
    emitir(
      'frente_puerta',
      id,
      { x: x + prof2, y: 0, z: prof1, w, h: alto, d: ESPESOR },
      'z',
      true,
      true,
    )
  }
  if (puerta2 > ESPESOR) {
    const d = puerta2 - ESPESOR - (vecinoEnPared2 ? HOLGURA_FRENTE / 2 : 0)
    emitir(
      'frente_puerta',
      id,
      { x: x + prof2, y: 0, z: prof1 + ESPESOR, w: ESPESOR, h: alto, d },
      'x',
      true,
      true,
    )
  }
}

export function piezasDeTramo(tramo: Tramo, mueble: Mueble): Pieza[] {
  const piezas: Pieza[] = []
  const { alto, exteriorRevestido } = mueble
  const prof = tramo.profundidad
  const ultimo = tramo.cuerpos.length - 1

  // Que tramo es, para saber cual es el brazo vecino del rincon. Un tramo que
  // no es de este mueble —no pasa desde piezasDeMueble— se trata como si
  // fuera el unico.
  const indiceTramo = mueble.tramos.indexOf(tramo)
  const otroTramo = indiceTramo < 0 ? undefined : mueble.tramos[indiceTramo === 0 ? 1 : 0]
  const profundidadVecina = otroTramo?.profundidad ?? prof

  const mat = (visible: boolean): Material =>
    visible && exteriorRevestido ? 'revestida' : 'blanca'

  const push: Emitir = (tipo, cuerpoId, caja, espesorEje, visible, vetaVertical, material) => {
    piezas.push({
      tipo,
      cuerpoId,
      caja,
      espesorEje,
      visible,
      vetaVertical,
      material: material ?? mat(visible),
    })
  }

  let x = 0

  tramo.cuerpos.forEach((cuerpo, i) => {
    const anchoUtil = anchoUtilDe(cuerpo, profundidadVecina)
    const compartida = i < ultimo && tramo.uniones[i] === 'compartida'

    if (cuerpo.tipo === 'esquinero') {
      // El rincon es un modulo aparte, en L, que ocupa las dos paredes: ver
      // piezasDelRincon. Aca solo se avanza lo que ocupa sobre ESTA pared; lo
      // que ocupa sobre la otra lo descuenta quien ubica el otro tramo.
      piezasDelRincon(
        cuerpo,
        x,
        medidasDelRincon(cuerpo, prof, profundidadVecina),
        tramo,
        i,
        otroTramo,
        mueble,
        push,
      )
      x += anchoUtil - (compartida ? ESPESOR : 0)
      return
    }

    const hayIzq =
      !(i === 0 && tramo.extremoIzq === 'sin_lateral') &&
      !(i > 0 && tramo.uniones[i - 1] === 'compartida')
    const hayDer = !(i === ultimo && tramo.extremoDer === 'sin_lateral')

    if (hayIzq) {
      const visible = i === 0 && tramo.extremoIzq === 'visible'
      push(
        'lateral',
        cuerpo.id,
        { x, y: 0, z: 0, w: ESPESOR, h: alto, d: prof },
        'x',
        visible,
        true,
      )
    }
    if (hayDer) {
      const visible = i === ultimo && tramo.extremoDer === 'visible'
      push(
        'lateral',
        cuerpo.id,
        { x: x + anchoUtil - ESPESOR, y: 0, z: 0, w: ESPESOR, h: alto, d: prof },
        'x',
        visible,
        true,
      )
    }

    // Entre los laterales: la regla general de CLAUDE.md.
    const ix = x + ESPESOR
    const iw = anchoUtil - 2 * ESPESOR

    if (cuerpo.llevaPiso) {
      push('piso', cuerpo.id, { x: ix, y: 0, z: 0, w: iw, h: ESPESOR, d: prof }, 'y', false, false)
    }
    if (cuerpo.llevaTecho) {
      if (mueble.arquetipo === 'bajo_mesada') {
        // Arriba va el marmol, apoyado en los laterales: no hay techo, hay dos
        // fajas que dan escuadra y tope a las puertas. Van DE CANTO, no
        // acostadas: paradas sobre su canto de ESPESOR, como un listón, para
        // hacer de tope real a las puertas y de apoyo al mármol. Por eso el
        // espesor de corte es el eje z (como el fondo) y no el y: lo que se
        // corta de la placa es una tira de iw × ALTO_FAJA_SUPERIOR, del grosor
        // de la placa. Las dos van arriba de todo (y = alto − alto de faja):
        // una pegada al fondo (z = 0) y la otra al frente, justo detrás de las
        // puertas (z = profundidad − ESPESOR).
        push(
          'faja_superior',
          cuerpo.id,
          { x: ix, y: alto - ALTO_FAJA_SUPERIOR, z: 0, w: iw, h: ALTO_FAJA_SUPERIOR, d: ESPESOR },
          'z',
          false,
          false,
        )
        push(
          'faja_superior',
          cuerpo.id,
          {
            x: ix,
            y: alto - ALTO_FAJA_SUPERIOR,
            z: prof - ESPESOR,
            w: iw,
            h: ALTO_FAJA_SUPERIOR,
            d: ESPESOR,
          },
          'z',
          false,
          false,
        )
      } else {
        push(
          'techo',
          cuerpo.id,
          { x: ix, y: alto - ESPESOR, z: 0, w: iw, h: ESPESOR, d: prof },
          'y',
          false,
          false,
        )
      }
    }
    for (let j = 0; j < cuerpo.estantes; j++) {
      const y = (alto * (j + 1)) / (cuerpo.estantes + 1)
      push(
        'estante',
        cuerpo.id,
        { x: ix, y, z: 0, w: iw, h: ESPESOR, d: prof - 2 },
        'y',
        false,
        false,
      )
    }

    if (cuerpo.llevaFondo) {
      push(
        'fondo',
        cuerpo.id,
        { x, y: 0, z: 0, w: anchoUtil, h: alto, d: FONDO_ESPESOR },
        'z',
        false,
        true,
        'fondo',
      )
    }

    const zFrente = prof

    // Limites horizontales del frente. Va de borde exterior a borde exterior,
    // salvo donde hay una union compartida: ahi el limite cae en el eje del
    // panel compartido, asi que cada vecino llega hasta la mitad y los dos
    // frentes se tocan sin pisarse. En una union doble los cuerpos no se
    // solapan y los frentes ya quedaban pegados.
    // La holgura es media de cada lado que de a un vecino, para que entre los
    // dos vecinos quede una completa.
    const vecinoIzq = i > 0
    const vecinoDer = i < ultimo
    const compartidaIzq = vecinoIzq && tramo.uniones[i - 1] === 'compartida'
    const compartidaDer = vecinoDer && tramo.uniones[i] === 'compartida'

    const frenteIzq = x + (compartidaIzq ? ESPESOR / 2 : 0) + (vecinoIzq ? HOLGURA_FRENTE / 2 : 0)
    const frenteDer =
      x + anchoUtil - (compartidaDer ? ESPESOR / 2 : 0) - (vecinoDer ? HOLGURA_FRENTE / 2 : 0)
    const anchoFrente = frenteDer - frenteIzq

    for (let j = 0; j < cuerpo.puertas; j++) {
      // Entre dos puertas del mismo cuerpo va una holgura completa.
      const w = (anchoFrente - (cuerpo.puertas - 1) * HOLGURA_FRENTE) / cuerpo.puertas
      push(
        'frente_puerta',
        cuerpo.id,
        { x: frenteIzq + j * (w + HOLGURA_FRENTE), y: 0, z: zFrente, w, h: alto, d: ESPESOR },
        'z',
        true,
        true,
      )
    }
    for (let j = 0; j < cuerpo.cajones; j++) {
      const h = alto / cuerpo.cajones
      push(
        'frente_cajon',
        cuerpo.id,
        { x: frenteIzq, y: j * h, z: zFrente, w: anchoFrente, h, d: ESPESOR },
        'z',
        true,
        true,
      )

      // La caja interior del cajon: cuatro placas de blanca de 18 mm mas un
      // fondo de 3 mm. Todas ocultas (visible: false), asi que se cobran
      // como placa blanca sin importar el acabado exterior del mueble.
      const anchoInterno = interiorDe(cuerpo)
      const anchoCaja = anchoInterno - 2.6
      const profundidadCaja = prof - 5
      const altoCaja = h - 5
      const xCaja = ix + 1.3
      const yCaja = j * h

      push(
        'lateral_cajon',
        cuerpo.id,
        { x: xCaja, y: yCaja, z: 0, w: ESPESOR, h: altoCaja, d: profundidadCaja },
        'x',
        false,
        true,
        'blanca',
      )
      push(
        'lateral_cajon',
        cuerpo.id,
        {
          x: xCaja + anchoCaja - ESPESOR,
          y: yCaja,
          z: 0,
          w: ESPESOR,
          h: altoCaja,
          d: profundidadCaja,
        },
        'x',
        false,
        true,
        'blanca',
      )
      push(
        'contrafrente_cajon',
        cuerpo.id,
        {
          x: xCaja + ESPESOR,
          y: yCaja,
          z: profundidadCaja - ESPESOR,
          w: anchoCaja - 2 * ESPESOR,
          h: altoCaja,
          d: ESPESOR,
        },
        'z',
        false,
        true,
        'blanca',
      )
      push(
        'contrafondo_cajon',
        cuerpo.id,
        {
          x: xCaja + ESPESOR,
          y: yCaja,
          z: 0,
          w: anchoCaja - 2 * ESPESOR,
          h: altoCaja,
          d: ESPESOR,
        },
        'z',
        false,
        true,
        'blanca',
      )
      push(
        'fondo_cajon',
        cuerpo.id,
        { x: xCaja, y: yCaja, z: 0, w: anchoCaja, h: FONDO_ESPESOR, d: profundidadCaja },
        'y',
        false,
        false,
        'fondo',
      )
    }

    x += anchoUtil - (compartida ? ESPESOR : 0)
  })

  piezas.push(...piezasDeZocalo(tramo, mueble, profundidadVecina))

  return piezas
}

/**
 * El zocalo del tramo. DEUDA-MOTOR 16.
 *
 * Fernando contesto las dos preguntas que lo dejaban indefinido: **lo corta de
 * la misma placa** —asi que no es una linea de precio, es una pieza que entra al
 * plan de corte y cambia el conteo— y **corre solo por el frente**, que es lo
 * que hace que su largo sea el ancho OCUPADO del tramo y no el perimetro. Con
 * eso queda determinado sin ningun dato mas:
 *
 *     zocalo = anchoOcupado(tramo) x alturaZocalo
 *
 * Es **visible**: se ve con las puertas cerradas, asi que sigue la regla de
 * ESPECIFICACION 5.3 y va en revestida cuando el exterior es revestido.
 *
 * La veta va **a lo largo de la tira**, o sea horizontal. Es una suposicion
 * nuestra y no esta en ningun documento: una tira de diez centimetros de alto
 * cortada con la veta vertical es rara de ver y ademas desperdicia placa, porque
 * obliga a pararla contra el lado corto. Va a PREGUNTAS-FERNANDO.
 *
 * **Por que puede salir en mas de una pieza.** Una pared de tres metros tiene un
 * zocalo de tres metros, y una tira de 300 cm no sale de una placa de 275: se
 * hace con dos tramos de tira, que es lo que cualquiera hace con un zocalo. Es
 * distinto de un estante de 300 —ahi hay que partir la seccion, porque partir el
 * estante cambia el mueble— y por eso el zocalo se parte solo y los demas no.
 * Sin esto, cualquier cocina de mas de 2,75 m dejaria de cotizar.
 *
 * **En la esquina el zocalo sigue el frente, no la pared.** El rectangulo
 * ciego del rincon no tiene frente —lo tapa el otro brazo—, asi que la tira
 * de la pared 1 arranca en el vertice de adentro, y el brazo del rincon sobre
 * la pared 2 lleva su propio pedazo, de canto en el eje x, debajo de la
 * segunda hoja. Lo que queda de la pared 2 sale con el segundo tramo, como
 * siempre.
 */
function piezasDeZocalo(tramo: Tramo, mueble: Mueble, profundidadVecina: number): Pieza[] {
  if (!mueble.llevaZocalo) return []

  const alto = mueble.alturaZocalo ?? ALTURA_ZOCALO
  const material: Material = mueble.exteriorRevestido ? 'revestida' : 'blanca'
  const cuerpoId = tramo.cuerpos[0]?.id ?? ''
  const primero = tramo.cuerpos[0]
  const rincon =
    primero?.tipo === 'esquinero'
      ? medidasDelRincon(primero, tramo.profundidad, profundidadVecina)
      : null

  const desde = rincon?.profundidadPared2 ?? 0
  const largoTotal = anchoOcupado(tramo, profundidadVecina) - desde
  if (alto <= 0) return []

  const piezas: Pieza[] = []

  if (largoTotal > 0) {
    // Lo mas largo que puede medir una tira: el lado largo de la placa menos
    // lo que se lleva el corte. Sale de las constantes, no de un numero a mano.
    const largoMaximo = PLACA_ALTO - KERF
    const cuantas = Math.max(1, Math.ceil(largoTotal / largoMaximo))
    const largo = largoTotal / cuantas
    for (let i = 0; i < cuantas; i++) {
      piezas.push({
        tipo: 'zocalo',
        cuerpoId,
        caja: { x: desde + i * largo, y: 0, z: tramo.profundidad, w: largo, h: alto, d: ESPESOR },
        espesorEje: 'z',
        visible: true,
        // A lo largo de la tira. Ver arriba: es una suposicion nuestra.
        vetaVertical: false,
        material,
      })
    }
  }

  if (rincon && rincon.puerta2 > ESPESOR) {
    piezas.push({
      tipo: 'zocalo',
      cuerpoId,
      caja: {
        x: rincon.profundidadPared2,
        y: 0,
        z: rincon.profundidadPared1 + ESPESOR,
        w: ESPESOR,
        h: alto,
        d: rincon.puerta2 - ESPESOR,
      },
      espesorEje: 'x',
      visible: true,
      vetaVertical: false,
      material,
    })
  }

  return piezas
}

export function piezasDeMueble(mueble: Mueble): Pieza[] {
  return mueble.tramos.flatMap((t) => piezasDeTramo(t, mueble))
}

/**
 * Cuantas placas consume un despiece.
 *
 * **Tira `PiezaQueNoEntra` si alguna pieza no sale de una placa.** Antes las
 * descartaba: `planificarCorte` las devolvia en `sinUbicar` y aca se leia todo
 * menos ese campo, asi que la pieza desaparecia del presupuesto y el mueble
 * salia MAS BARATO cuanto mas grande era. Ver DEUDA-MOTOR 18.
 *
 * Es la red de atras, no la primera linea: `validarMueble` avisa lo mismo antes
 * y sin correr el plan de corte, que es lo que le sirve a Fernando mientras
 * escribe el ancho. Esta es la que garantiza que ningun camino devuelva un
 * numero de menos, incluso si alguien se saltea la validacion.
 */
export function consumoPlacas(piezas: Pieza[]): ConsumoPlacas[] {
  const planes = planificarTodo(piezas)

  const sinUbicar = planes.flatMap((r) => r.sinUbicar)
  if (sinUbicar.length > 0) throw new PiezaQueNoEntra(sinUbicar)

  return planes.map((r) => ({
    material: r.material,
    areaCm2: r.areaPiezas,
    placas: r.placasCobradas,
    placasEnteras: r.placasEnteras,
    aprovechamiento: r.aprovechamiento,
  }))
}

// El esquinero real es un solo modulo en L: su frente es una puerta de
// rincon bi-fold, dos hojas que se pliegan para entrar y salir del hueco.
// piezasDeTramo emite dos frente_puerta y bisagrasDe pone 4 bisagras fijas
// -no 2 por hoja segun el alto-, sin importar cuan alto sea el mueble: es
// el herraje de plegado del rincon, no el de una puerta comun.
const PUERTAS_ESQUINERO = 2
const BISAGRAS_ESQUINERO = 4

export function puertasDe(cuerpo: Cuerpo): number {
  // El esquinero lleva puertas: PUERTAS_ESQUINERO, porque su frente sale de
  // anchoPuertaEsquinero partido en dos hojas. Se cuenta una sola vez, antes
  // de cualquier bifurcacion.
  return cuerpo.tipo === 'esquinero' && cuerpo.anchoPuertaEsquinero
    ? PUERTAS_ESQUINERO
    : cuerpo.puertas
}

/**
 * Cuantas bisagras por puerta sugiere la app, segun el alto de la puerta.
 *
 * Sale sola de aca porque no la usa solamente el conteo de herrajes: la hoja de
 * contenido de la pantalla 4 muestra la sugerencia al lado del numero puesto,
 * para que Fernando la corrija con un toque (ESPECIFICACION 5.5). Escrita en
 * dos lugares, un dia la pantalla sugeriria una cosa y el motor cobraria otra.
 *
 * El umbral es PROVISIONAL. Fernando dijo que "generalmente" pone tres cuando
 * la puerta es grande y nunca dio el numero: los 100 cm son una suposicion para
 * que el motor sugiera algo, y ESPECIFICACION 9 los lista como pendientes.
 */
export function bisagrasSugeridas(altoPuerta: number): number {
  return altoPuerta > ALTO_PUERTA_TRES_BISAGRAS ? 3 : 2
}

export function bisagrasDe(cuerpo: Cuerpo, altoPuerta: number): number {
  const puertas = puertasDe(cuerpo)
  if (cuerpo.tipo === 'esquinero' && cuerpo.anchoPuertaEsquinero) {
    // BISAGRAS_ESQUINERO, no el calculo por altura: es el herraje de
    // plegado del rincon, fijo, y no depende de cuan alta sea la puerta.
    // Fernando lo sigue pudiendo corregir a mano con bisagrasPorPuerta,
    // igual que cualquier otro cuerpo (principio de diseno de CLAUDE.md).
    return cuerpo.bisagrasPorPuerta ? puertas * cuerpo.bisagrasPorPuerta : BISAGRAS_ESQUINERO
  }
  return puertas * (cuerpo.bisagrasPorPuerta || bisagrasSugeridas(altoPuerta))
}

// Funcion pura: mira el mueble y devuelve la lista de problemas. No lanza, no
// corrige y no bloquea. La interfaz decide que hacer con cada uno.
export function validarMueble(mueble: Mueble): Problema[] {
  const problemas: Problema[] = []
  const interiorMinimo = 2 * ESPESOR

  if (mueble.alto <= 0) {
    problemas.push({
      codigo: 'alto_invalido',
      gravedad: 'error',
      mensaje: `El alto del mueble tiene que ser mayor que cero, y es ${mueble.alto}.`,
    })
  }
  if (mueble.profundidad <= 0) {
    problemas.push({
      codigo: 'profundidad_invalida',
      gravedad: 'error',
      mensaje: `La profundidad del mueble tiene que ser mayor que cero, y es ${mueble.profundidad}.`,
    })
  }
  if (mueble.tramos.length === 0) {
    problemas.push({
      codigo: 'mueble_sin_tramos',
      gravedad: 'error',
      mensaje: 'El mueble no tiene ningun tramo, asi que no genera ninguna pieza.',
    })
  }

  const vistos = new Set<string>()
  const duplicados = new Set<string>()

  mueble.tramos.forEach((tramo, t) => {
    const numero = t + 1

    if (tramo.cuerpos.length === 0) {
      problemas.push({
        codigo: 'tramo_sin_cuerpos',
        gravedad: 'error',
        mensaje: `El tramo ${numero} no tiene ningun cuerpo.`,
        tramo: t,
      })
    }

    const esperadas = Math.max(0, tramo.cuerpos.length - 1)
    if (tramo.uniones.length !== esperadas) {
      problemas.push({
        codigo: 'uniones_descuadradas',
        gravedad: 'error',
        mensaje:
          `El tramo ${numero} tiene ${tramo.cuerpos.length} cuerpos y ${tramo.uniones.length} ` +
          `uniones, cuando tendria que tener ${esperadas}. El ancho ocupado sale mal calculado.`,
        tramo: t,
      })
    }

    for (const cuerpo of tramo.cuerpos) {
      const en = { tramo: t, cuerpoId: cuerpo.id }

      if (vistos.has(cuerpo.id)) duplicados.add(cuerpo.id)
      vistos.add(cuerpo.id)

      if (cuerpo.cajones > 0 && cuerpo.puertas > 0) {
        problemas.push({
          codigo: 'cajones_y_puertas',
          gravedad: 'error',
          mensaje: `El cuerpo "${cuerpo.id}" tiene ${cuerpo.cajones} cajones y ${cuerpo.puertas} puertas. Si tiene cajones, no lleva puertas.`,
          ...en,
        })
      }

      const anchoUtil = anchoUtilDe(cuerpo, profundidadDelBrazoVecino(mueble, t))
      if (anchoUtil <= interiorMinimo) {
        problemas.push({
          codigo: 'ancho_insuficiente',
          gravedad: 'error',
          mensaje: `El cuerpo "${cuerpo.id}" mide ${anchoUtil} de ancho util y los dos laterales se comen ${interiorMinimo}. No queda interior.`,
          ...en,
        })
      }

      for (const [campo, valor] of [
        ['estantes', cuerpo.estantes],
        ['cajones', cuerpo.cajones],
        ['puertas', cuerpo.puertas],
      ] as const) {
        if (valor < 0) {
          problemas.push({
            codigo: 'cantidad_negativa',
            gravedad: 'error',
            mensaje: `El cuerpo "${cuerpo.id}" tiene ${valor} ${campo}. No se generan piezas y no avisa nadie.`,
            ...en,
          })
        }
      }

      // El rincon sin ancho de puerta es una caja ciega: no tiene brazos ni
      // frente, y el mueble se cotiza sin esas piezas. Nace con un ancho
      // sugerido (cuerpoPorDefecto), asi que esto solo sale si Fernando lo
      // borro. Es aviso y no error: un rincon muerto se hace, y es el quien
      // sabe si lo quiere.
      if (cuerpo.tipo === 'esquinero' && !cuerpo.anchoPuertaEsquinero) {
        problemas.push({
          codigo: 'esquinero_sin_ancho_de_puerta',
          gravedad: 'aviso',
          mensaje: `El cuerpo esquinero "${cuerpo.id}" no tiene ancho de puerta: queda como una caja ciega, sin brazos ni frente.`,
          ...en,
        })
      }
    }
  })

  for (const id of duplicados) {
    problemas.push({
      codigo: 'cuerpo_duplicado',
      gravedad: 'error',
      mensaje: `Hay mas de un cuerpo con el identificador "${id}". Las piezas quedan sin poder atribuirse a un cuerpo.`,
      cuerpoId: id,
    })
  }

  problemas.push(...piezasQueNoEntran(mueble))

  return problemas
}

/**
 * Las piezas del mueble que no salen de una placa de 183 x 275.
 *
 * Es el chequeo barato y temprano de DEUDA-MOTOR 18: genera el despiece —que es
 * aritmetica— pero **no corre el plan de corte**, que es lo caro. Asi la
 * interfaz puede avisar mientras Fernando escribe el ancho, que es el momento en
 * el que todavia se corrige.
 *
 * Usa `entraEnLaPlaca`, el mismo limite que usa el corte de verdad. Con una
 * copia del limite escrita aca, el desfasaje seria de los 4 mm del kerf: la
 * validacion diria que el mueble esta bien y la cotizacion fallaria igual.
 *
 * Es un ERROR y no un aviso: la pieza no existe. Un estante de 276 cm no se
 * puede cortar de una placa de 275, y el mueble no se puede fabricar asi. Lo
 * que se hace es partir la seccion en dos, que es lo que Fernando ya hace.
 *
 * Se agrupa por cuerpo y tipo de pieza: cuatro estantes iguales que no entran
 * son un problema, no cuatro. La cuenta va adentro del mensaje.
 */
function piezasQueNoEntran(mueble: Mueble): Problema[] {
  const problemas: Problema[] = []
  const porCuerpoYTipo = new Map<string, Pieza[]>()

  for (const pieza of piezasDeMueble(mueble)) {
    if (entraEnLaPlaca(pieza)) continue
    const clave = `${pieza.cuerpoId}|${pieza.tipo}`
    const grupo = porCuerpoYTipo.get(clave)
    if (grupo) grupo.push(pieza)
    else porCuerpoYTipo.set(clave, [pieza])
  }

  for (const grupo of porCuerpoYTipo.values()) {
    problemas.push({
      codigo: 'pieza_no_entra_en_la_placa',
      gravedad: 'error',
      mensaje: mensajeDePiezasQueNoEntran(grupo),
      cuerpoId: grupo[0].cuerpoId,
    })
  }

  return problemas
}

export function contarHerrajes(mueble: Mueble): Herrajes {
  let bisagras = 0
  let correderas = 0
  let manijas = 0

  for (const tramo of mueble.tramos) {
    for (const cuerpo of tramo.cuerpos) {
      bisagras += bisagrasDe(cuerpo, mueble.alto)
      correderas += cuerpo.cajones
      const frentes = cuerpo.cajones + puertasDe(cuerpo)
      if (mueble.llevaManijas) manijas += frentes
    }
  }

  return { bisagras, correderas, manijas }
}

export interface LineaMateriales {
  codigo: string
  cantidad: number
  precioUnitario: number
  subtotal: number
}

export interface Cotizacion {
  lineas: LineaMateriales[]
  subtotalMateriales: number
  varios: number
  totalMateriales: number
  efectivo: number
  /** Rama aparte: sale de efectivo y no alimenta bancarizado ni tarjeta. */
  mitadYMitad: number
  bancarizado: number
  tarjeta: number
}

export function cotizarDesdeLineas(
  lineas: LineaMateriales[],
  variosManual?: number,
  multiplicador: number = MULTIPLICADOR_MANO_OBRA,
): Cotizacion {
  const subtotalMateriales = lineas.reduce((a, l) => a + l.subtotal, 0)
  const varios = variosManual ?? subtotalMateriales * MARGEN_VARIOS
  const totalMateriales = subtotalMateriales + varios
  const efectivo = totalMateriales * multiplicador
  // Las tres salen de efectivo, no una de la otra. El 50 y 50 no es un escalon
  // de la cadena: si se encadenara, bancarizado dejaria de dar 2.420.000 sobre
  // los 2.000.000 del PDF de Daniela Jerez.
  const mitadYMitad = efectivo * (1 + RECARGO_50_50)
  const bancarizado = efectivo * (1 + RECARGO_BANCARIZADO)
  const tarjeta = bancarizado * (1 + RECARGO_TARJETA)
  return {
    lineas,
    subtotalMateriales,
    varios,
    totalMateriales,
    efectivo,
    mitadYMitad,
    bancarizado,
    tarjeta,
  }
}

export interface OpcionesCotizacion {
  codigoRevestida?: string
  codigoBisagra?: string
  codigoCorredera?: string
}

export function cotizarMueble(
  mueble: Mueble,
  lista: ListaPrecios,
  opciones: OpcionesCotizacion = {},
): Cotizacion {
  const piezas = piezasDeMueble(mueble)
  const placas = consumoPlacas(piezas)
  const herrajes = contarHerrajes(mueble)

  const codigoRevestida = opciones.codigoRevestida ?? 'placa_revestida_a'
  const codigoBisagra =
    opciones.codigoBisagra ?? (mueble.cierreSuavePuertas ? 'bisagra_suave' : 'bisagra_simple')
  const codigoCorredera =
    opciones.codigoCorredera ?? (mueble.cierreSuaveCajones ? 'corredera_suave' : 'corredera_simple')

  const lineas: LineaMateriales[] = []

  const agregar = (codigo: string, cantidad: number) => {
    if (cantidad <= 0) return
    const precioUnitario = precio(lista, codigo)
    lineas.push({
      codigo,
      cantidad,
      precioUnitario,
      subtotal: cantidad * precioUnitario,
    })
  }

  for (const c of placas) {
    const codigo =
      c.material === 'blanca' ? 'placa_blanca' : c.material === 'fondo' ? 'fondo' : codigoRevestida
    agregar(codigo, c.placas)
  }

  agregar(codigoBisagra, herrajes.bisagras)
  agregar(codigoCorredera, herrajes.correderas)
  agregar('manija', herrajes.manijas)

  return cotizarDesdeLineas(lineas, undefined, mueble.multiplicadorManoObra)
}

// El texto del PDF. Lo lee el cliente, no Fernando, asi que va escrito con las
// palabras de el: dice "modulo" y no dice nunca cuerpo, tramo, union ni
// extremo. El modelo son los dos PDF reales transcritos en
// ANALISIS-CUADERNO 8.
//
// Funcion pura, sin efectos. Los acabados no aparecen porque el motor todavia
// no los conoce: entran en el hito 2, agregandolos a la lista de terminaciones
// de mas abajo.

const NUMEROS = [
  'cero',
  'un',
  'dos',
  'tres',
  'cuatro',
  'cinco',
  'seis',
  'siete',
  'ocho',
  'nueve',
  'diez',
]

// Las cantidades chicas van en palabras, como las escribe el. De once para
// arriba en digitos, que es donde la palabra empieza a estorbar mas de lo que
// ayuda.
function enPalabras(n: number): string {
  return n >= 0 && n < NUMEROS.length ? NUMEROS[n] : String(n)
}

function enumerar(partes: string[]): string {
  if (partes.length <= 1) return partes[0] ?? ''
  return `${partes.slice(0, -1).join(', ')} y ${partes[partes.length - 1]}`
}

function contar(cantidad: number, singular: string, plural: string): string {
  return cantidad === 1 ? singular : `${enPalabras(cantidad)} ${plural}`
}

const entero = (x: number) => String(Math.round(x))

export function descripcionMueble(mueble: Mueble): string {
  const { nombre, alto, profundidad, tramos } = mueble
  const titulo = nombre.trim() || 'Módulo'

  // Dos tramos y un esquinero en uno solo de los dos es una L, y lleva cuatro
  // numeros: brazoA x brazoB x alto x profundidad. Sale del PDF de QTH.
  //
  // Los brazos NO son los dos anchos ocupados. ESPECIFICACION 5.2 dice que se
  // miden desde el vertice y que se solapan en la esquina, tanto que el frente
  // util real es brazoA + brazoB - profundidad. El esquinero vive en un solo
  // tramo, asi que su cuadrado esta contado una sola vez: el ancho ocupado del
  // otro tramo arranca donde termina la esquina y le falta justo la
  // profundidad para llegar al vertice. Por eso se le suma.
  //
  // Se verifica solo: brazoA + brazoB - profundidad tiene que dar la suma de
  // los dos anchos ocupados.
  const conEsquinero = (t: Tramo) => t.cuerpos.some((c) => c.tipo === 'esquinero')
  const enL = tramos.length === 2 && tramos.filter(conEsquinero).length === 1
  const rincon = rinconDe(mueble)

  // Sin esquinero, o con uno en cada tramo, no hay vertice que descontar: no
  // se convierte nada y no se dice "en L". Salen los anchos ocupados tal cual.
  // Con un tramo son los tres numeros de siempre. Con tres o mas no hay nada
  // documentado, asi que se listan los brazos en vez de inventar un ancho
  // unico que no significaria nada.
  //
  // Al tramo sin esquinero le falta, para llegar al vertice, lo que el rincon
  // ocupa sobre SU pared: el rectangulo ciego mas el brazo de ese lado,
  // `medidasDelRincon.pared2`. Sin puerta cargada es la profundidad de
  // siempre.
  const brazos = tramos.map((t, i) => {
    const ocupado = anchoOcupado(t, profundidadDelBrazoVecino(mueble, i))
    return enL && rincon && i !== rincon.indiceTramo ? ocupado + rincon.medidas.pared2 : ocupado
  })

  const medidas =
    tramos.length >= 2 ? [...brazos, alto, profundidad] : [brazos[0] ?? 0, alto, profundidad]

  let texto = `${enL ? `${titulo} en L` : titulo} de ${medidas.map(entero).join('×')}`

  const cuerpos = tramos.flatMap((t) => t.cuerpos)
  const suma = (f: (c: Cuerpo) => number) => cuerpos.reduce((a, c) => a + f(c), 0)

  // El orden sale del PDF de QTH: "con tres cajones y dos puertas".
  const partes = [
    { n: suma((c) => c.cajones), singular: 'un cajón', plural: 'cajones' },
    { n: suma(puertasDe), singular: 'una puerta', plural: 'puertas' },
    { n: suma((c) => c.estantes), singular: 'un estante', plural: 'estantes' },
  ]
  const contenido = enumerar(
    partes.filter((p) => p.n > 0).map((p) => contar(p.n, p.singular, p.plural)),
  )
  if (contenido) texto += `, con ${contenido}`
  texto += '.'

  // Las manijas van primero y el cierre suave ultimo, y el orden importa. Al
  // reves daba "Lleva cierre suave en las puertas y manijas", que se lee como
  // si el cierre suave fuera de las puertas Y de las manijas. Esto lo lee el
  // cliente: no puede tener dos lecturas. Con la frase del cierre al final,
  // que arrastra su propio "en ...", no queda nada que se le pueda pegar.
  //
  // Cuando lleguen los acabados en el hito 2 van a esta misma lista, y hay que
  // ponerlos antes del cierre suave por la misma razon.
  const terminaciones: string[] = []
  if (mueble.llevaManijas) terminaciones.push('manijas')
  if (mueble.cierreSuavePuertas && mueble.cierreSuaveCajones) {
    terminaciones.push('cierre suave en puertas y cajones')
  } else if (mueble.cierreSuavePuertas) {
    terminaciones.push('cierre suave en las puertas')
  } else if (mueble.cierreSuaveCajones) {
    terminaciones.push('cierre suave en los cajones')
  }
  if (terminaciones.length) texto += ` Lleva ${enumerar(terminaciones)}.`

  return texto.charAt(0).toUpperCase() + texto.slice(1)
}

export function sugerenciasRedondeo(efectivo: number): number[] {
  const a = Math.floor(efectivo / 10000) * 10000
  const b = Math.floor(efectivo / 50000) * 50000
  const c = Math.floor(efectivo / 100000) * 100000
  return [...new Set([a, b, c])].filter((x) => x > 0)
}

// redondearMediaPlaca vivia duplicada, identica, aca y en corte.ts. Queda la
// de corte.ts, que es donde se usa, y se reexporta para no cambiar lo que ve
// quien importa el motor.
export {
  planificarTodo,
  planificarCorte,
  redondearMediaPlaca,
  entraEnLaPlaca,
  respetaVetaDe,
  PiezaQueNoEntra,
} from './corte.ts'
export type { ResultadoCorte, PlacaCortada } from './corte.ts'
export {
  ESPESOR,
  FONDO_ESPESOR,
  ALTURA_ZOCALO,
  ANCHO_PUERTA_RINCON_SUGERIDO,
  ALTO_PUERTA_TRES_BISAGRAS,
  ALTO_FAJA_SUPERIOR,
  PLACA_ANCHO,
  PLACA_ALTO,
  KERF,
  MULTIPLICADOR_MANO_OBRA,
  MARGEN_VARIOS,
  RECARGO_BANCARIZADO,
  RECARGO_TARJETA,
  RECARGO_50_50,
  medidasCorte,
  areaCorte,
  cuerpoVacio,
  cuerpoPorDefecto,
} from './dominio.ts'
export type {
  Pieza,
  Cuerpo,
  Tramo,
  Mueble,
  Extremo,
  Union,
  TipoCuerpo,
  Material,
  Problema,
  Gravedad,
  Herrajes,
  ConsumoPlacas,
  Arquetipo,
} from './dominio.ts'
export { LISTA_CUADERNO, pendientes, PrecioFaltante } from './precios.ts'
export type { ItemPrecio, ListaPrecios, Confianza, CategoriaPrecio } from './precios.ts'
