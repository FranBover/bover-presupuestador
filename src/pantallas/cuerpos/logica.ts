import {
  anchoOcupado,
  anchoUtilDe,
  bisagrasSugeridas,
  validarMueble,
  cuerpoPorDefecto,
  cuerpoVacio,
  ESPESOR,
  medidasDelRincon,
  sinCuerpoEn,
  type Cuerpo,
  type Extremo,
  type Material,
  type MedidasDelRincon,
  type TipoCuerpo,
  type Union,
} from '../../motor/motor.ts'
import type { Acabado, MuebleGuardado, TramoGuardado } from '../../datos/tipos.ts'
import { aMuebleDelMotor, profundidadDelTramo } from '../../datos/conversion.ts'
import { interpretarMedida } from '../../formato.ts'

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
  /** Las uniones, en orden: la i-esima va entre el bloque i y el i+1. */
  uniones: Union[]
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
 * **El esquinero no pone su mitad.** Su ancho no es un ancho cargado: es lo
 * que el rincon ocupa sobre la pared —el rincon ciego mas su puerta,
 * `medidasDelRincon`—, y la hoja del rincon lo dice con ese numero. Descontarle
 * 0,9 dejaba la lista diciendo una cosa y la hoja otra. El vecino absorbe el
 * espesor entero: la suma sigue dando `anchoOcupado` y ninguna de las dos
 * pantallas miente.
 *
 * Aparecio usando la pantalla despacio, compartiendo el panel entre el rincon y
 * la seccion de al lado en una cocina en L.
 *
 * `profundidadVecina` es la de la OTRA pared de la esquina, que es lo que el
 * rincon ciego mide sobre esta (`profundidadVecina`, mas abajo). En un tramo
 * sin rincon no se usa.
 */
export function centimetrosDeCadaCuerpo(tramo: TramoGuardado, profundidadVecina: number): number[] {
  const cms = tramo.cuerpos.map((c) => anchoUtilDe(c, profundidadVecina))

  tramo.uniones.forEach((union, i) => {
    if (union !== 'compartida') return

    const izqEsRincon = esEsquinero(tramo.cuerpos[i])
    const derEsRincon = esEsquinero(tramo.cuerpos[i + 1])

    // Si uno de los dos es el rincon, el otro se lo lleva entero.
    if (izqEsRincon && !derEsRincon) cms[i + 1] -= ESPESOR
    else if (derEsRincon && !izqEsRincon) cms[i] -= ESPESOR
    else {
      cms[i] -= ESPESOR / 2
      cms[i + 1] -= ESPESOR / 2
    }
  })

  return cms.map((cm) => Math.max(0, cm))
}

/**
 * La barra de un tramo: un bloque por cuerpo, la marca de la pared y lo libre.
 *
 * Con la escala en cero —ni pared cargada ni cuerpos— devuelve la barra vacia.
 * Es un estado real y alcanzable: la pantalla 3 no obliga a cargar el ancho de
 * la pared, asi que se puede llegar aca sin el.
 *
 * `yaOcupado` es lo que de esta pared ya se llevo algo que no esta en los
 * cuerpos del tramo: la puerta del rincon sobre la pared 2
 * (`yaOcupadoPorElRincon`). Se descuenta de la pared, no se suma a lo
 * ocupado, para que "lo libre" siga siendo lo que falta llenar ACA.
 */
export function barraDeTramo(
  tramo: TramoGuardado,
  profundidadVecina: number,
  yaOcupado = 0,
): BarraDeTramo {
  const ocupado = anchoOcupado(tramo, profundidadVecina)
  const pared = Math.max(0, tramo.anchoEspacio - yaOcupado)
  const escala = Math.max(pared, ocupado)

  if (escala <= 0) {
    return { bloques: [], uniones: [], escala: 0, pared: 0, libre: 0 }
  }

  const cms = centimetrosDeCadaCuerpo(tramo, profundidadVecina)
  const bloques = tramo.cuerpos.map((cuerpo, i) => ({
    cuerpoId: cuerpo.id,
    tipo: cuerpo.tipo,
    cm: cms[i],
    porcentaje: (cms[i] / escala) * 100,
  }))

  return {
    bloques,
    uniones: [...tramo.uniones],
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

export function estadoDelTramo(
  tramo: TramoGuardado,
  profundidadVecina: number,
  yaOcupado = 0,
): EstadoDelTramo {
  const pared = Math.max(0, tramo.anchoEspacio - yaOcupado)
  const ocupado = anchoOcupado(tramo, profundidadVecina)
  // `sinPared` mira el ancho CARGADO: una pared que el rincon ocupa entera no
  // es lo mismo que una pared sin medida, y merecen mensajes distintos.
  return { pared, ocupado, libre: pared - ocupado, sinPared: tramo.anchoEspacio <= 0 }
}

/** Si el cuerpo es el del rincon, que no se edita ni se borra desde esta pantalla. */
export function esEsquinero(cuerpo: Cuerpo): boolean {
  return cuerpo.tipo === 'esquinero'
}

/**
 * La profundidad de la OTRA pared de la esquina, que es la que necesita todo
 * lo que mide el rincon sobre esta pared (`anchoUtilDe`, `anchoOcupado`,
 * `centimetrosDeCadaCuerpo`). Sale de la misma regla que usa el motor
 * (`profundidadDelTramo`), asi que la barra y el 3D nunca se contradicen. En
 * un mueble de una sola pared es la propia.
 */
export function profundidadVecina(mueble: MuebleGuardado, indiceTramo: number): number {
  const vecino = indiceTramo === 0 ? 1 : 0
  return profundidadDelTramo(mueble, mueble.tramos.length > vecino ? vecino : indiceTramo)
}

/** Las medidas del rincon: lo que ocupa sobre cada pared, y sus dos puertas. */
export function medidasDelRinconDe(
  mueble: MuebleGuardado,
  cuerpo: Cuerpo,
  indiceTramo: number,
): MedidasDelRincon {
  return medidasDelRincon(
    cuerpo,
    profundidadDelTramo(mueble, indiceTramo),
    profundidadVecina(mueble, indiceTramo),
  )
}

/**
 * Lo que el rincon ya se llevo de una pared sin estar en sus cuerpos.
 *
 * Sobre la pared 1 el rincon ES un cuerpo del tramo y `anchoOcupado` lo cuenta
 * solo. Sobre la pared 2 no esta: la pantalla 3 ya le desconto el rincon
 * ciego al ancho de esa pared (`anchosDeEsquina.tramo2`), pero la puerta del
 * rincon —su brazo sobre esa pared— se decide aca y hay que descontarla aca.
 */
export function yaOcupadoPorElRincon(mueble: MuebleGuardado, indiceTramo: number): number {
  if (indiceTramo !== 1) return 0
  const rincon = elRincon(mueble)
  return rincon ? medidasDelRinconDe(mueble, rincon, 0).puerta2 : 0
}

/**
 * Cuanto se pasa el rincon de cada pared, en centimetros. Cero si entra.
 *
 * El rincon solo no lo cuenta ningun contador: la barra de la pared 1 habla
 * de lo que queda DESPUES de el, y sobre la pared 2 no es un cuerpo. Una
 * puerta de 90 en una pared de 128 dejaria las dos barras en "entran 0" sin
 * decir por que. Esto es lo que la tarjeta del rincon y su hoja muestran en
 * rojo. Null sin rincon, o con las paredes sin ancho cargado: ahi no hay
 * contra que medirse y ya lo dice el contador.
 */
export function excesoDelRincon(mueble: MuebleGuardado): { pared1: number; pared2: number } | null {
  const rincon = elRincon(mueble)
  if (!rincon) return null
  const [pared1, pared2] = mueble.tramos
  if (pared1.anchoEspacio <= 0 || pared2.anchoEspacio <= 0) return null
  const m = medidasDelRinconDe(mueble, rincon, 0)
  return {
    pared1: Math.max(0, m.pared1 - pared1.anchoEspacio),
    // El ancho de la pared 2 ya viene sin el rincon ciego (pantalla 3), asi
    // que lo que compite con el es solo la puerta.
    pared2: Math.max(0, m.puerta2 - pared2.anchoEspacio),
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// Mision L: separar el rincon de las paredes en la pantalla
//
// Estructuralmente nada cambia -el rincon sigue siendo tramo[0].cuerpos[0],
// como siempre (Mision 4)-, pero la pantalla ahora lo dibuja en su propia
// tarjeta arriba de todo, y no como el primer bloque de la Pared 1. Lo que
// sigue es la cuenta de "lo que queda DESPUES del rincon", que es el numero
// que le importa a Fernando una vez que el rincon ya esta resuelto arriba.
// ─────────────────────────────────────────────────────────────────────────────

/** Si el mueble tiene dos tramos, es una esquina y uno de sus cuerpos es el rincon. */
export function esEnEsquina(mueble: MuebleGuardado): boolean {
  return mueble.tramos.length === 2
}

/** El cuerpo del rincon, o null si el mueble no esta en esquina. Vive siempre
 *  en tramo[0].cuerpos[0] (Mision 4): esta funcion no repite esa regla, la
 *  aplica. */
export function elRincon(mueble: MuebleGuardado): Cuerpo | null {
  return esEnEsquina(mueble) ? (mueble.tramos[0].cuerpos[0] ?? null) : null
}

/**
 * El tramo[0], sin el rincon: sus cuerpos, sus uniones y cuanto le queda de
 * pared una vez que se descuenta lo que el rincon ya ocupo.
 *
 * Los centimetros de cada cuerpo salen de `centimetrosDeCadaCuerpo` sobre el
 * TRAMO ENTERO, con el rincon adentro: es la unica forma de que el descuento
 * de una union compartida con el rincon (`centimetrosDeCadaCuerpo` ya lo
 * resuelve) siga estando bien, en vez de recalcularse mal sobre un tramo
 * cortado a mitad de camino. El rincon nunca pone su mitad -es la profundidad
 * del tramo, no un ancho cargado- asi que su propio centimetro es siempre
 * `cms[0]`, sin descuentos.
 */
function restoTrasElRincon(tramo: TramoGuardado, profundidad: number) {
  const cms = centimetrosDeCadaCuerpo(tramo, profundidad)
  const cmDelRincon = cms[0] ?? 0
  return {
    cuerpos: tramo.cuerpos.slice(1),
    uniones: tramo.uniones.slice(1),
    cms: cms.slice(1),
    pared: Math.max(0, tramo.anchoEspacio - cmDelRincon),
  }
}

/**
 * La barra de la Pared 1, sin el bloque del rincon: ya tiene su propia
 * tarjeta arriba, asi que volver a dibujarlo acá sería contarlo dos veces.
 *
 * La escala es la pared MENOS lo que el rincon ya ocupo, no la pared entera:
 * asi "lo libre" de esta barra es literal -lo que falta llenar EN ESTA
 * PARED, despues de lo que ya está resuelto arriba- y no un numero que
 * necesita la resta de cabeza.
 */
export function barraSinRincon(tramo: TramoGuardado, profundidad: number): BarraDeTramo {
  const { cuerpos, uniones, cms, pared } = restoTrasElRincon(tramo, profundidad)
  const ocupado = cms.reduce((a, c) => a + c, 0)
  const escala = Math.max(pared, ocupado)

  if (escala <= 0) return { bloques: [], uniones, escala: 0, pared: 0, libre: 0 }

  const bloques = cuerpos.map((cuerpo, i) => ({
    cuerpoId: cuerpo.id,
    tipo: cuerpo.tipo,
    cm: cms[i],
    porcentaje: (cms[i] / escala) * 100,
  }))

  return {
    bloques,
    uniones,
    escala,
    pared: (pared / escala) * 100,
    libre: (Math.max(0, pared - ocupado) / escala) * 100,
  }
}

/**
 * El estado de la Pared 1 para el contador, con la misma resta que
 * `barraSinRincon`: "pared" ya es lo que queda despues del rincon, y
 * "ocupado" es lo que ocupan las demas secciones. `sinPared` sigue mirando el
 * ancho CARGADO, no el restante -un rincon que ocupa la pared entera no es lo
 * mismo que una pared sin medida, y las dos merecen un mensaje distinto en
 * `contadorDeTramo`.
 */
export function estadoSinRincon(tramo: TramoGuardado, profundidad: number): EstadoDelTramo {
  const { cms, pared } = restoTrasElRincon(tramo, profundidad)
  const ocupado = cms.reduce((a, c) => a + c, 0)
  return { pared, ocupado, libre: pared - ocupado, sinPared: tramo.anchoEspacio <= 0 }
}

/** Las filas de la Pared 1, sin la fila del rincon: ya tiene su propia
 *  tarjeta arriba. Los extremos y las demas secciones quedan igual, con los
 *  mismos centimetros que `filasDeTramo` calcula sobre el tramo entero. */
export function filasSinRincon(tramo: TramoGuardado, profundidad: number): FilaDeLista[] {
  return filasDeTramo(tramo, profundidad).filter(
    (fila) => !(fila.clase === 'cuerpo' && esEsquinero(fila.cuerpo)),
  )
}

// ─────────────────────────────────────────────────────────────────────────────
// Agregar un cuerpo
//
// El ancho de un cuerpo nuevo sale de LO QUE QUEDA LIBRE, no de un numero fijo.
// Un ancho por defecto fijo es lo que rompe el tramo corto de la esquina: con 28
// cm de pared, un cuerpo que nace de 90 se pasa de entrada y obliga a Fernando a
// corregir a mano el primer numero que la app le puso. No es geometria —un
// cuerpo de 28 cm entra perfecto y deja 24,4 de interior util— es un valor por
// defecto mal elegido.
// ─────────────────────────────────────────────────────────────────────────────

/**
 * El ancho mas frecuente del cuaderno, y un tamano de mueble razonable.
 *
 * QTH: 120 + 60 + 90. Foto 3: se repite el 90. Con pared de sobra, un cuerpo que
 * nace de 90 deja lugar para los siguientes en vez de comerse la pared entera.
 */
export const ANCHO_HABITUAL = 90

/**
 * Por debajo de esto un cuerpo deja de ser un cuerpo.
 *
 * **Este numero no sale de ningun lado**: no esta en el cuaderno ni en los dos
 * PDF, y es una eleccion mia. El motor solo rechaza un ancho util menor o igual
 * a los dos espesores (3,6 cm), asi que geometricamente entraria un cuerpo de 5
 * cm; pero un cuerpo de 5 cm no es un modulo, es un tapajuntas, y ofrecerlo como
 * sugerencia seria peor que pasarse.
 *
 * Se usa en dos lugares: cuando lo que queda libre es tan poco que no alcanza
 * para un cuerpo, y cuando no queda nada. En los dos casos el cuerpo se agrega
 * igual y el contador muestra que se paso, porque la app no lo frena.
 *
 * Va a PREGUNTAS-FERNANDO.md: el sabe cual es el modulo mas angosto que hace.
 */
export const ANCHO_MINIMO = 20

/**
 * Con cuanto nace un cuerpo nuevo, segun lo que quede libre en el tramo.
 *
 * Con lugar de sobra, el ancho habitual y queda pared para el siguiente. Con
 * poco, exactamente lo que queda, que es lo que hace que el tramo corto de la
 * esquina funcione sin ningun caso especial. Sin lugar, el minimo: el cuerpo se
 * agrega igual y el contador dice por cuanto se paso.
 */
export function anchoSugerido(libre: number): number {
  if (libre >= ANCHO_HABITUAL) return ANCHO_HABITUAL
  if (libre >= ANCHO_MINIMO) return Math.floor(libre)
  return ANCHO_MINIMO
}

/**
 * El tipo con el que nace un cuerpo agregado desde esta pantalla.
 *
 * Es el mas frecuente de los dos presupuestos que tenemos y el unico que
 * ESPECIFICACION 6.5 define con dos defaults (2 puertas, 1 estante). Elegirlo de
 * verdad es la pantalla de contenido, que es la 3.6; hasta entonces esto es una
 * sugerencia como todas, y se corrige con un toque.
 */
export const TIPO_POR_DEFECTO: TipoCuerpo = 'puertas'

/**
 * El mueble con un cuerpo mas en el tramo que se le diga.
 *
 * Puro: el id entra por parametro, igual que en `tramosDeEsquina`.
 *
 * La union nueva es `doble` —dos cajas independientes— que es el valor por
 * defecto de todo el proyecto y el mismo que usa la pantalla 3 al insertar el
 * esquinero. Compartir un panel es una decision de Fernando y se toca en la
 * 3.5. Sin la union, `uniones.length` deja de ser `cuerpos.length − 1` y el
 * motor levanta `uniones_descuadradas`.
 */
export function conCuerpoAgregado(
  mueble: MuebleGuardado,
  indiceTramo: number,
  idNuevo: string,
): MuebleGuardado {
  const tramo = mueble.tramos[indiceTramo]
  if (!tramo) return mueble

  const { libre } = estadoDelTramo(
    tramo,
    profundidadVecina(mueble, indiceTramo),
    yaOcupadoPorElRincon(mueble, indiceTramo),
  )
  const cuerpo = cuerpoPorDefecto(idNuevo, TIPO_POR_DEFECTO, anchoSugerido(libre))

  const nuevo: TramoGuardado = {
    ...tramo,
    cuerpos: [...tramo.cuerpos, cuerpo],
    uniones: tramo.cuerpos.length > 0 ? [...tramo.uniones, 'doble'] : tramo.uniones,
  }

  return {
    ...mueble,
    tramos: mueble.tramos.map((t, i) => (i === indiceTramo ? nuevo : t)),
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// La hoja de un cuerpo
//
// ESPECIFICACION 6.4 dice que tocar un bloque abre la pantalla de contenido.
// Esa es la 3.6. Por ahora la hoja `?cuerpo=<id>` —el mecanismo del hito 0, que
// hasta hoy nunca se habia usado para lo que fue creado— tiene solo dos cosas:
// el ancho, editable, y borrar. En la 3.6 esa misma hoja crece hasta ser el
// contenido.
// ─────────────────────────────────────────────────────────────────────────────

export interface CuerpoUbicado {
  cuerpo: Cuerpo
  /** En que tramo esta. Con la cocina en L puede ser el segundo. */
  indiceTramo: number
  /** Que lugar ocupa adentro del tramo. */
  indiceCuerpo: number
}

/** Donde esta el cuerpo del id, o null si ya no esta: se lo acaban de borrar. */
export function ubicarCuerpo(mueble: MuebleGuardado, cuerpoId: string): CuerpoUbicado | null {
  for (const [indiceTramo, tramo] of mueble.tramos.entries()) {
    const indiceCuerpo = tramo.cuerpos.findIndex((c) => c.id === cuerpoId)
    if (indiceCuerpo >= 0) {
      return { cuerpo: tramo.cuerpos[indiceCuerpo], indiceTramo, indiceCuerpo }
    }
  }
  return null
}

/**
 * El mueble con otro ancho en uno de sus cuerpos.
 *
 * El esquinero no se toca: lo que ocupa sale del rincon ciego y de sus puertas
 * (`anchoUtilDe`, `medidasDelRincon`), y el `ancho` cargado no se usa para
 * nada. Ofrecer editar un numero que despues se ignora es peor que no
 * ofrecerlo: lo que se edita del rincon son sus dos puertas.
 */
export function conAnchoDeCuerpo(
  mueble: MuebleGuardado,
  cuerpoId: string,
  ancho: number,
): MuebleGuardado {
  return {
    ...mueble,
    tramos: mueble.tramos.map((tramo) => ({
      ...tramo,
      cuerpos: tramo.cuerpos.map((c) =>
        c.id === cuerpoId && !esEsquinero(c) ? { ...c, ancho } : c,
      ),
    })),
  }
}

/**
 * El mueble sin uno de sus cuerpos.
 *
 * Se lleva una union con el: sin eso `uniones.length` deja de ser
 * `cuerpos.length − 1` y el motor levanta `uniones_descuadradas`. La que se va
 * es la de su izquierda, salvo que sea el primero, que se lleva la de su
 * derecha: en los dos casos la union que desaparece es una de las suyas.
 *
 * El esquinero NO se borra, y devolver el mueble igual es a proposito: quien lo
 * pida tiene que enterarse de que no paso nada, no descubrirlo despues. La razon
 * esta en el texto de la hoja.
 */
export function conCuerpoBorrado(mueble: MuebleGuardado, cuerpoId: string): MuebleGuardado {
  const ubicado = ubicarCuerpo(mueble, cuerpoId)
  if (!ubicado || esEsquinero(ubicado.cuerpo)) return mueble

  const { indiceTramo, indiceCuerpo } = ubicado
  const nuevo = sinCuerpoEn(mueble.tramos[indiceTramo], indiceCuerpo)

  return {
    ...mueble,
    tramos: mueble.tramos.map((t, i) => (i === indiceTramo ? nuevo : t)),
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// El contenido de la sección
//
// ESPECIFICACION 6.5: una grilla de pictogramas, y elegir uno llena todo con
// los valores por defecto. Esos valores NO se escriben acá: viven en
// `cuerpoPorDefecto`, en el motor, porque son reglas del dominio y no una
// decisión de esta pantalla. La grilla los elige; no los define.
//
// **El esquinero no está en la grilla.** Convertir una sección en esquinero
// obligaría a crear un segundo tramo —un mueble en esquina tiene dos paredes—
// y eso es una decisión del mueble, que se toma en la pantalla 3. Esta grilla
// cambia el CONTENIDO de una sección, no la forma del mueble.
// ─────────────────────────────────────────────────────────────────────────────

/** Los cinco pictogramas de una sección normal, en el orden en que se muestran. */
export const PICTOGRAMAS: readonly TipoCuerpo[] = [
  'puertas',
  'cajones',
  'bajo_pileta',
  'hueco',
  'estanteria',
]

/**
 * Empezar sin valores puestos.
 *
 * No es un tipo, y ESPECIFICACION 6.5 es explícita: el cuerpo sigue siendo de
 * puertas, de cajones o de estantería, y por eso `TipoCuerpo` tiene seis valores
 * y no siete. Es una ACCION —poner todo en cero y cargarlo a mano— y en la
 * grilla se ve distinta de los cinco pictogramas: los cinco dicen qué ES la
 * sección, este dice qué HACER con ella.
 *
 * Como no es un tipo, tampoco se puede quedar "elegido": lo que la grilla marca
 * es siempre el tipo del cuerpo, incluso justo después de tocar este botón.
 */
export const PERSONALIZADO = 'personalizado'

export type EleccionDeContenido = TipoCuerpo | typeof PERSONALIZADO

/** El mueble con otro cuerpo en el lugar del que tenga ese id. */
export function conCuerpo(
  mueble: MuebleGuardado,
  cuerpoId: string,
  cambiar: (cuerpo: Cuerpo) => Cuerpo,
): MuebleGuardado {
  return {
    ...mueble,
    tramos: mueble.tramos.map((tramo) => ({
      ...tramo,
      cuerpos: tramo.cuerpos.map((c) => (c.id === cuerpoId ? cambiar(c) : c)),
    })),
  }
}

/**
 * El mueble después de elegir un pictograma.
 *
 * Se conserva el ancho —es la medida de la pared, no del contenido— y se pierde
 * todo lo demás, incluida la corrección de bisagras: elegir un pictograma es
 * empezar esa sección de nuevo, y una corrección vieja sobre un contenido que ya
 * no está sería un número que Fernando nunca puso.
 *
 * El esquinero no se cambia por ninguna otra cosa: lo puso la app al crear la
 * esquina, y su hoja no ofrece la grilla.
 */
export function conContenidoElegido(
  mueble: MuebleGuardado,
  cuerpoId: string,
  eleccion: EleccionDeContenido,
): MuebleGuardado {
  return conCuerpo(mueble, cuerpoId, (cuerpo) => {
    if (esEsquinero(cuerpo)) return cuerpo
    return eleccion === PERSONALIZADO
      ? cuerpoVacio(cuerpo.id, cuerpo.tipo, cuerpo.ancho)
      : cuerpoPorDefecto(cuerpo.id, eleccion, cuerpo.ancho)
  })
}

// ─────────────────────────────────────────────────────────────────────────────
// Una sola pregunta
//
// Es LA restricción de diseño de ESPECIFICACION 6.5 y es la que hace que la
// pantalla sirva: un pictograma y una pregunta, con la respuesta ya puesta en
// el valor más común. No un formulario de ocho campos, que es lo que Fernando
// no va a llenar parado en la casa de un cliente.
//
// Lo demás existe igual —fondo, bisagras, el ancho, y los estantes de un cuerpo
// de puertas— pero no reclama atención: va abajo, ya completo con lo que
// corresponde. Si el valor por defecto está bien elegido, no lo toca nunca, y
// esa es la idea.
// ─────────────────────────────────────────────────────────────────────────────

/** Los tres campos de contenido que se cuentan de a uno. */
export type CampoDeContenido = 'puertas' | 'cajones' | 'estantes'

const TODOS_LOS_CAMPOS: readonly CampoDeContenido[] = ['puertas', 'cajones', 'estantes']

/**
 * La única pregunta de seguimiento de cada tipo.
 *
 * **El hueco no tiene ninguna, y eso es el dato.** Un hueco de horno o de anafe
 * es un lugar vacío: no lleva piso, no lleva estante y no lleva frente, porque
 * lo que va adentro es el artefacto. Inventarle una pregunta para que la grilla
 * quede pareja sería agregar un toque que no decide nada.
 *
 * El bajo pileta pregunta por las puertas y no por los estantes: lo que lo
 * define es el fondo que no lleva —por el sifón— y eso ya lo puso el pictograma.
 */
export function preguntaDe(tipo: TipoCuerpo): CampoDeContenido | null {
  switch (tipo) {
    case 'puertas':
    case 'bajo_pileta':
      return 'puertas'
    case 'cajones':
      return 'cajones'
    case 'estanteria':
    case 'esquinero':
      return 'estantes'
    case 'hueco':
      return null
  }
}

/**
 * Lo que además tiene ese tipo, y va abajo sin reclamar atención.
 *
 * Un cuerpo de puertas lleva un estante por defecto (ESPECIFICACION 6.5) y el
 * estante no es la pregunta: la pregunta es cuántas puertas. Que el estante
 * exista y esté puesto no significa que tenga que discutirse.
 */
const SECUNDARIOS: Record<TipoCuerpo, readonly CampoDeContenido[]> = {
  puertas: ['estantes'],
  bajo_pileta: ['estantes'],
  cajones: [],
  estanteria: [],
  hueco: [],
  esquinero: [],
}

export interface CamposDeContenido {
  /** La pregunta, arriba y grande. Null cuando el tipo no tiene ninguna. */
  pregunta: CampoDeContenido | null
  /** Lo demás, abajo y ya completo. */
  secundarios: CampoDeContenido[]
}

/**
 * Qué campos muestra la hoja.
 *
 * Con `todo` en verdadero se muestran los tres, que es lo que hace
 * "personalizado": empezar sin valores puestos y cargarlos a mano.
 */
export function camposDeContenido(tipo: TipoCuerpo, todo: boolean): CamposDeContenido {
  const pregunta = preguntaDe(tipo)
  const candidatos = todo ? TODOS_LOS_CAMPOS : SECUNDARIOS[tipo]
  return { pregunta, secundarios: candidatos.filter((campo) => campo !== pregunta) }
}

/**
 * Si la hoja tiene que mostrar los tres campos en vez de uno.
 *
 * Dos motivos, y son el mismo: **que la hoja nunca esconda algo que el cuerpo
 * tiene cargado.** El primero es que Fernando tocó "Personalizado". El segundo
 * es que el cuerpo ya tiene cajones y puertas a la vez —el único estado que
 * rompe la regla de ESPECIFICACION 5.2— y ahí mostrar una sola pregunta le
 * escondería justo la mitad que tiene que corregir.
 */
export function muestraTodosLosCampos(cuerpo: Cuerpo, pidioPersonalizado: boolean): boolean {
  return pidioPersonalizado || (cuerpo.cajones > 0 && cuerpo.puertas > 0)
}

/** El mueble con otra cantidad en uno de los tres campos. Nunca negativa. */
export function conCantidad(
  mueble: MuebleGuardado,
  cuerpoId: string,
  campo: CampoDeContenido,
  cantidad: number,
): MuebleGuardado {
  return conCuerpo(mueble, cuerpoId, (cuerpo) => ({
    ...cuerpo,
    [campo]: Math.max(0, Math.round(cantidad)),
  }))
}

// ─────────────────────────────────────────────────────────────────────────────
// Las bisagras
//
// ESPECIFICACION 5.5: la app SUGIERE y él corrige con un toque. Es el principio
// de CLAUDE.md aplicado al caso más chico del proyecto — dos números — y por eso
// mismo es donde se ve si el principio se cumple de verdad.
//
// La sugerencia sale del motor (`bisagrasSugeridas`) y no se reescribe acá: si
// la pantalla sugiriera una cosa y el motor cobrara otra, el presupuesto diría
// un número y la puerta llevaría otro.
// ─────────────────────────────────────────────────────────────────────────────

/** Las dos cantidades que se ofrecen. Fernando pone dos o tres, nunca otra cosa. */
export const BISAGRAS_POSIBLES: readonly number[] = [2, 3]

/**
 * Cuántas bisagras por puerta lleva hoy este cuerpo.
 *
 * La corrección de Fernando si la hay, y la sugerencia si no. Es exactamente lo
 * que cuenta `bisagrasDe` al cotizar, dicho para una puerta sola.
 */
export function bisagrasPuestas(cuerpo: Cuerpo, altoPuerta: number): number {
  return cuerpo.bisagrasPorPuerta || bisagrasSugeridas(altoPuerta)
}

/** Si el número que se ve lo puso Fernando, y no la sugerencia. */
export function bisagrasCorregidas(cuerpo: Cuerpo): boolean {
  return !!cuerpo.bisagrasPorPuerta
}

/**
 * El mueble con otra cantidad de bisagras por puerta.
 *
 * `undefined` devuelve el cuerpo a la sugerencia, y no es lo mismo que escribir
 * el número que la sugerencia da hoy: sin corrección, cambiar el alto del mueble
 * en la pantalla 3 vuelve a mover las bisagras solo. Con corrección, no.
 */
export function conBisagras(
  mueble: MuebleGuardado,
  cuerpoId: string,
  porPuerta: number | undefined,
): MuebleGuardado {
  return conCuerpo(mueble, cuerpoId, (cuerpo) => {
    if (porPuerta !== undefined) return { ...cuerpo, bisagrasPorPuerta: porPuerta }
    // Se borra la clave en vez de ponerla en cero: `bisagrasDe` lee la
    // sugerencia justamente cuando no hay nada escrito.
    const sinCorregir = { ...cuerpo }
    delete sinCorregir.bisagrasPorPuerta
    return sinCorregir
  })
}

/** El mueble con o sin fondo en uno de sus cuerpos. */
export function conFondo(mueble: MuebleGuardado, cuerpoId: string, lleva: boolean): MuebleGuardado {
  return conCuerpo(mueble, cuerpoId, (cuerpo) => ({ ...cuerpo, llevaFondo: lleva }))
}

/**
 * El ancho de la puerta de la primera pared de la esquina.
 *
 * **Es de los números que la app no puede calcular.** Parte del frente del
 * esquinero queda tapado por el retorno del cuerpo vecino, y cuánto queda
 * tapado depende de cómo se arma la esquina: eso es carpintería y lo sabe
 * Fernando (ESPECIFICACION 5.2). Nace sin valor desde la 3.3, que es lo que
 * levanta `esquinero_sin_ancho_de_puerta`.
 *
 * `undefined` borra la clave y devuelve el cuerpo a ese estado, que es legítimo
 * y no un error: es el que hace que el aviso vuelva a aparecer.
 */
export function conAnchoDePuertaEsquinero(
  mueble: MuebleGuardado,
  cuerpoId: string,
  ancho: number | undefined,
): MuebleGuardado {
  return conCuerpo(mueble, cuerpoId, (cuerpo) => {
    if (!esEsquinero(cuerpo)) return cuerpo
    if (ancho !== undefined) return { ...cuerpo, anchoPuertaEsquinero: ancho }

    const sinPuerta = { ...cuerpo }
    delete sinPuerta.anchoPuertaEsquinero
    return sinPuerta
  })
}

/**
 * El ancho de la puerta de la SEGUNDA pared de la esquina. Mision L: las dos
 * hojas bi-fold tapan un brazo cada una, y los brazos pueden tener una
 * profundidad distinta, así que el ancho de la segunda ya no sale de partir
 * a la mitad el de la primera.
 *
 * `undefined` borra la clave, y no es un estado a evitar: el motor la hace
 * caer en el mismo ancho que la primera (motor.ts, `piezasDeTramo`), que es
 * el comportamiento de siempre para quien todavía no cargó las dos.
 */
export function conAnchoDePuertaEsquinero2(
  mueble: MuebleGuardado,
  cuerpoId: string,
  ancho: number | undefined,
): MuebleGuardado {
  return conCuerpo(mueble, cuerpoId, (cuerpo) => {
    if (!esEsquinero(cuerpo)) return cuerpo
    if (ancho !== undefined) return { ...cuerpo, anchoPuertaEsquinero2: ancho }

    const sinPuerta = { ...cuerpo }
    delete sinPuerta.anchoPuertaEsquinero2
    return sinPuerta
  })
}

// ─────────────────────────────────────────────────────────────────────────────
// Las medidas escritas a mano
//
// La hoja tiene dos campos de teclado y ninguno de los dos puede leerse del
// dato mientras se está tipeando: un campo a medio borrar no es un cero. La
// regla salió de un defecto de la 3.3 que encontró el navegador y no los tests,
// borrando un dígito de un brazo de la esquina.
//
// Los tres comparten el mismo hueco de estado porque nunca están abiertos a la
// vez: el rincón no tiene ancho editable, y ninguna otra sección tiene puerta
// de rincón.
// ─────────────────────────────────────────────────────────────────────────────

export type CampoDeMedida = 'ancho' | 'puertaEsquinero' | 'puertaEsquinero2'

/** Lo que hay TIPEADO en uno de los tres campos de medida de la hoja. */
export interface MedidaEscrita {
  cuerpoId: string
  campo: CampoDeMedida
  texto: string
}

/**
 * El mueble después de escribir una medida, y el texto que queda en el campo.
 *
 * **El ancho de una sección y el de las puertas del rincón tratan el vacío al
 * revés, y a propósito.** El ancho de una sección no puede no existir, así que
 * vacío y cero dejan el ancho como estaba: son estados de tránsito de alguien
 * tipeando, no una medida. El ancho de cada puerta del rincón sí puede no
 * existir —las dos nacen así— así que borrarlo lo devuelve a no tener valor;
 * en la primera el aviso vuelve a salir, y en la segunda cae en el ancho de la
 * primera (motor.ts), que son las dos la verdad.
 *
 * Un ancho por debajo de los dos espesores SÍ se aplica —la app no lo frena, que
 * es la regla de CLAUDE.md— y el aviso lo dice.
 */
export function alEscribirMedida(
  mueble: MuebleGuardado,
  cuerpoId: string,
  campo: CampoDeMedida,
  texto: string,
): { mueble: MuebleGuardado; escrito: MedidaEscrita } {
  const valor = interpretarMedida(texto)
  const escrito: MedidaEscrita = { cuerpoId, campo, texto }
  const hayNumero = valor !== null && valor > 0

  if (campo === 'puertaEsquinero' || campo === 'puertaEsquinero2') {
    const conAncho =
      campo === 'puertaEsquinero' ? conAnchoDePuertaEsquinero : conAnchoDePuertaEsquinero2
    return {
      mueble: conAncho(mueble, cuerpoId, hayNumero ? valor : undefined),
      escrito,
    }
  }

  return {
    mueble: hayNumero ? conAnchoDeCuerpo(mueble, cuerpoId, valor) : mueble,
    escrito,
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// Lo que el motor tiene para decir de esta sección
//
// `validarMueble` levanta problemas desde el hito 1 y hasta la 3.6 no los
// mostraba nadie: el ancho de la puerta del rincón quedaba en cero y el mueble
// se cotizaba por debajo del costo sin que la app dijera una palabra.
//
// La pantalla NO reescribe ninguna de esas reglas. Pregunta por el cuerpo que
// tiene abierto y traduce los códigos, que es lo único que el motor no hace:
// sus mensajes llevan el id del cuerpo adentro y están escritos para nosotros.
// ─────────────────────────────────────────────────────────────────────────────

/** Los códigos de `validarMueble` que le tocan a este cuerpo. */
export function avisosDelCuerpo(
  mueble: MuebleGuardado,
  acabados: Acabado[],
  cuerpoId: string,
): string[] {
  const { mueble: delMotor } = aMuebleDelMotor(mueble, acabados)
  return validarMueble(delMotor)
    .filter((problema) => problema.cuerpoId === cuerpoId)
    .map((problema) => problema.codigo)
}

/** Los que hablan del ancho de la puerta del rincón, que se dicen bajo el campo. */
export const AVISOS_DE_LA_PUERTA = ['esquinero_sin_ancho_de_puerta']

// ─────────────────────────────────────────────────────────────────────────────
// La lista de la pared
//
// La barra es para LEER y la lista es para TOCAR. Las dos hacen lo mismo al
// tocarlas, y existen las dos porque resuelven cosas distintas.
//
// La barra se queda exacta: que un bloque angosto se vea angosto es verdad, y
// agrandarlo rompería lo único que la hace útil, que es que lo que se ve libre a
// la derecha sea la pared que falta. Pero una sección de 20 cm en una pared de
// 300 mide 26 px, y 26 px no se tocan con el dedo. Eso lo encontró la 3.4
// usando la pantalla, no los tests.
//
// La lista, además, es donde viven los controles de las uniones y los extremos,
// porque leída de arriba abajo ES la pared: extremo, sección, unión, sección,
// unión, sección, extremo. Cada fila a ancho completo, ninguna por debajo de
// 44 px.
// ─────────────────────────────────────────────────────────────────────────────

export type LadoDelTramo = 'izq' | 'der'

export type FilaDeLista =
  | { clase: 'extremo'; lado: LadoDelTramo; estado: Extremo }
  | { clase: 'cuerpo'; cuerpo: Cuerpo; cm: number }
  | { clase: 'union'; indice: number; union: Union }

/**
 * El tramo leído de punta a punta.
 *
 * Los centímetros de cada cuerpo salen de `centimetrosDeCadaCuerpo`, o sea con
 * el descuento de las uniones compartidas ya repartido: la lista y la barra
 * muestran el mismo número porque salen de la misma cuenta.
 *
 * Un tramo sin cuerpos devuelve los dos extremos y nada en el medio. Es un
 * estado real —la pared recién cargada— y ahí la lista no aporta nada, así que
 * la pantalla no la dibuja.
 */
export function filasDeTramo(tramo: TramoGuardado, profundidad: number): FilaDeLista[] {
  const cms = centimetrosDeCadaCuerpo(tramo, profundidad)
  const filas: FilaDeLista[] = [{ clase: 'extremo', lado: 'izq', estado: tramo.extremoIzq }]

  tramo.cuerpos.forEach((cuerpo, i) => {
    if (i > 0) filas.push({ clase: 'union', indice: i - 1, union: tramo.uniones[i - 1] ?? 'doble' })
    filas.push({ clase: 'cuerpo', cuerpo, cm: cms[i] })
  })

  filas.push({ clase: 'extremo', lado: 'der', estado: tramo.extremoDer })
  return filas
}

// ─────────────────────────────────────────────────────────────────────────────
// Las uniones y los extremos, con lo que cuesta cada opción
//
// Es el corazón de la pantalla. ESPECIFICACION 5.2: los laterales pertenecen a
// la unión, no al cuerpo, así que compartir un panel ahorra un panel entero — y
// además hace que el tramo ocupe 1,8 cm menos de pared. Las dos cosas son
// consecuencias reales y las dos le importan a Fernando.
//
// Lo que la app sabe hacer es calcular lo que cuesta cada opción. Lo que no sabe
// es si esas dos secciones tienen que ser dos cajas independientes, y eso es
// carpintería, no aritmética. Por eso se muestran los dos precios y decide él:
// es el principio de CLAUDE.md en su forma más literal.
// ─────────────────────────────────────────────────────────────────────────────

/** Cuánto sale un mueble, o null si no se puede calcular. */
/** Lo que cuesta un mueble, y cuántas placas de cada material se compran. */
export interface Cotizacion {
  total: number
  placas: PlacasDeUnMaterial[]
}

export interface PlacasDeUnMaterial {
  material: Material
  placas: number
}

export type Cotizador = (mueble: MuebleGuardado) => Cotizacion | null

/** Cuántas placas de un material se compran de más (positivo) o de menos. */
export interface CambioDePlacas {
  material: Material
  placas: number
}

export interface OpcionConPrecio<T> {
  valor: T
  /** El total del presupuesto entero si se eligiera esta. Null si no cotiza. */
  total: number | null
  /**
   * Contra la opción que está puesta ahora. Negativo es más barato.
   *
   * Null cuando alguno de los dos no se puede calcular: una diferencia contra un
   * número que no existe sería un número inventado.
   */
  diferencia: number | null
  esActual: boolean
  /**
   * Qué placas se compran de más o de menos contra la opción puesta.
   *
   * Es la CAUSA de la diferencia, y hace falta porque el precio marginal de un
   * panel no es el panel: es el escalón de media placa que cruza o no cruza
   * (DEUDA-MOTOR 20). Sin esto, un número solo no se puede explicar.
   */
  placasQueCambian: CambioDePlacas[]
  /**
   * Si la diferencia contradice al material.
   *
   * O sea: la opción que usa la placa más cara —o más placa— sale más barata, o
   * al revés. Pasa de verdad y es la trampa de esta pantalla: en la cocina en L
   * de QTH, la punta revestida sale 127.875 menos que la blanca. Mostrado sin
   * explicar se lee como "la revestida es más barata", que es un consejo malo
   * en la mano de Fernando delante de un cliente.
   */
  enContraDelMaterial: boolean
}

export const UNIONES: readonly Union[] = ['doble', 'compartida']
export const EXTREMOS: readonly Extremo[] = ['visible', 'oculto', 'sin_lateral']

/**
 * Cuánto material se espera que gaste cada opción, de menos a más.
 *
 * No es el precio: es el orden que se deduce de ESPECIFICACION 5.2 y 5.3. Sin
 * panel no corta nada, oculto corta placa blanca, visible corta revestida, que
 * es la cara. Una unión compartida lleva un panel menos que una doble.
 *
 * Sirve para una sola cosa: darse cuenta de cuándo el precio dice lo contrario
 * de lo que dice el material, que es cuando hay que explicar por qué.
 */
export const GASTO_DE_UNION: Record<Union, number> = { compartida: 0, doble: 1 }
export const GASTO_DE_EXTREMO: Record<Extremo, number> = {
  sin_lateral: 0,
  oculto: 1,
  visible: 2,
}

/** El mueble con otra unión en el lugar que se le diga. */
export function conUnion(
  mueble: MuebleGuardado,
  indiceTramo: number,
  indiceUnion: number,
  union: Union,
): MuebleGuardado {
  return conTramo(mueble, indiceTramo, (tramo) => ({
    ...tramo,
    uniones: tramo.uniones.map((u, i) => (i === indiceUnion ? union : u)),
  }))
}

/** El mueble con otro estado en una de las puntas del tramo. */
export function conExtremo(
  mueble: MuebleGuardado,
  indiceTramo: number,
  lado: LadoDelTramo,
  estado: Extremo,
): MuebleGuardado {
  return conTramo(mueble, indiceTramo, (tramo) =>
    lado === 'izq' ? { ...tramo, extremoIzq: estado } : { ...tramo, extremoDer: estado },
  )
}

function conTramo(
  mueble: MuebleGuardado,
  indice: number,
  cambiar: (tramo: TramoGuardado) => TramoGuardado,
): MuebleGuardado {
  if (!mueble.tramos[indice]) return mueble
  return {
    ...mueble,
    tramos: mueble.tramos.map((t, i) => (i === indice ? cambiar(t) : t)),
  }
}

/**
 * Cada opción con su precio y su diferencia contra la que está puesta.
 *
 * Genérica sobre las dos: una unión tiene dos opciones y un extremo tres, y lo
 * único que cambia es cómo se aplica cada una al mueble.
 *
 * El precio es el del PRESUPUESTO entero, igual que el de la barra: es el número
 * que el cliente escucha, y mostrar acá el del mueble solo obligaría a Fernando
 * a hacer la resta de cabeza para saber qué le va a decir.
 */
export function opcionesConPrecio<T extends string>(
  opciones: readonly T[],
  actual: T,
  aplicar: (valor: T) => MuebleGuardado,
  cotizar: Cotizador,
  gasto: Record<T, number>,
): OpcionConPrecio<T>[] {
  const laPuesta = cotizar(aplicar(actual))

  return opciones.map((valor) => {
    const esActual = valor === actual
    const cotizacion = esActual ? laPuesta : cotizar(aplicar(valor))

    const diferencia =
      cotizacion === null || laPuesta === null ? null : cotizacion.total - laPuesta.total

    const placasQueCambian =
      cotizacion === null || laPuesta === null
        ? []
        : diferenciaDePlacas(laPuesta.placas, cotizacion.placas)

    return {
      valor,
      total: cotizacion?.total ?? null,
      diferencia,
      esActual,
      placasQueCambian,
      // Barata usando más material, o cara usando menos: las dos contradicen.
      enContraDelMaterial:
        diferencia !== null && diferencia !== 0 && diferencia < 0 === gasto[valor] > gasto[actual],
    }
  })
}

/** Qué placas cambian entre dos consumos, con signo y sin las que no se mueven. */
export function diferenciaDePlacas(
  antes: PlacasDeUnMaterial[],
  despues: PlacasDeUnMaterial[],
): CambioDePlacas[] {
  const materiales = [...new Set([...antes, ...despues].map((p) => p.material))]
  const cuantas = (lista: PlacasDeUnMaterial[], material: Material) =>
    lista.find((p) => p.material === material)?.placas ?? 0

  return materiales
    .map((material) => ({
      material,
      placas: cuantas(despues, material) - cuantas(antes, material),
    }))
    .filter((c) => c.placas !== 0)
}

// ─────────────────────────────────────────────────────────────────────────────
// Qué hoja está abierta
//
// El parámetro de la URL lleva el tramo adentro: con la cocina en L hay dos
// tramos y un índice solo no dice cuál.
// ─────────────────────────────────────────────────────────────────────────────

export interface UnionAbierta {
  indiceTramo: number
  indiceUnion: number
}

export interface ExtremoAbierto {
  indiceTramo: number
  lado: LadoDelTramo
}

export function claveDeUnion(indiceTramo: number, indiceUnion: number): string {
  return `${indiceTramo}-${indiceUnion}`
}

export function claveDeExtremo(indiceTramo: number, lado: LadoDelTramo): string {
  return `${indiceTramo}-${lado}`
}

/** Lee `0-1`. Devuelve null si el parámetro no apunta a una unión que exista. */
export function leerUnion(clave: string | null, mueble: MuebleGuardado): UnionAbierta | null {
  const partes = clave?.split('-')
  if (!partes || partes.length !== 2) return null

  const indiceTramo = Number(partes[0])
  const indiceUnion = Number(partes[1])
  if (!Number.isInteger(indiceTramo) || !Number.isInteger(indiceUnion)) return null

  const tramo = mueble.tramos[indiceTramo]
  if (!tramo || indiceUnion < 0 || indiceUnion >= tramo.uniones.length) return null

  return { indiceTramo, indiceUnion }
}

/** Lee `0-izq`. Devuelve null si el parámetro no apunta a un tramo que exista. */
export function leerExtremo(clave: string | null, mueble: MuebleGuardado): ExtremoAbierto | null {
  const partes = clave?.split('-')
  if (!partes || partes.length !== 2) return null

  const indiceTramo = Number(partes[0])
  const lado = partes[1]
  if (!Number.isInteger(indiceTramo)) return null
  if (lado !== 'izq' && lado !== 'der') return null
  if (!mueble.tramos[indiceTramo]) return null

  return { indiceTramo, lado }
}

/**
 * El mueble con la vista 3D recién capturada.
 *
 * A diferencia del resto de este archivo, no toca un cuerpo: es el único
 * campo del mueble que esta pantalla edita directo, así que no pasa por
 * `conCuerpo`. Pisa lo que hubiera antes — solo queda la última captura.
 */
export function conCapturaVista3D(mueble: MuebleGuardado, dataUrlPng: string): MuebleGuardado {
  return { ...mueble, capturaVista3D: dataUrlPng }
}
