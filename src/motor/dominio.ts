export const ESPESOR = 1.8
export const PLACA_ANCHO = 183
export const PLACA_ALTO = 275

// Se suma a cada pieza al planificar el corte. Vivia en corte.ts, pero figura
// en la tabla de constantes de CLAUDE.md y de la especificacion 5.1, donde el
// resto esta aca.
export const KERF = 0.4

export const MARGEN_VARIOS = 0.1
export const MULTIPLICADOR_MANO_OBRA = 2.5
export const RECARGO_BANCARIZADO = 0.21
export const RECARGO_TARJETA = 0.2

// PROVISIONAL. En el PDF de Daniela Jerez el contado total adelantado sale
// 2.000.000 y el 50 % y 50 % sale 2.100.000, exactamente un 5 % mas. Fernando
// cree que es redondeo, pero los dos numeros ya son redondos, asi que no hay
// nada que redondear entre uno y otro. ESPECIFICACION 9, item 4, lo lista como
// pendiente de confirmar.
//
// OJO: no se acumula. mitadYMitad sale de efectivo x 1,05 y ahi termina. No
// entra en bancarizado ni en tarjeta, que siguen saliendo de efectivo. Es una
// rama aparte de la cadena, no un escalon. La prueba esta en
// ANALISIS-CUADERNO 7: 2.100.000 x 1,21 no da 2.420.000.
export const RECARGO_50_50 = 0.05

// PROVISIONAL, en cero hasta que Fernando lo diga. Es la luz entre dos frentes
// vecinos: entre dos puertas del mismo cuerpo, y entre el frente de un cuerpo y
// el del cuerpo de al lado. En la realidad hay unos milimetros, pero el numero
// no esta relevado. Va en cero a proposito: el hito 6 calibra el consumo de
// placas contra el cuaderno, y si metemos ahora una medida inventada en el
// ancho de cada frente, calibramos contra una suposicion nuestra y queda
// cocida adentro. La formula ya la contempla, asi que el dia que de la medida
// es tocar esta constante y nada mas.
export const HOLGURA_FRENTE = 0

// PROVISIONAL. La especificacion 9 lo lista como pendiente de confirmar con
// Fernando: dice que "generalmente" pone tres bisagras cuando la puerta es
// grande, sin dar el numero. Los 100 cm son una suposicion para que el motor
// sugiera algo, no un dato del cuaderno.
export const ALTO_PUERTA_TRES_BISAGRAS = 100

// PROVISIONAL. Fernando contesto las dos preguntas que hacian falta para
// modelar el zocalo —lo saca de la misma placa y corre solo por el frente— pero
// no dijo cuanto mide de alto, y no aparece en ninguna hoja del cuaderno ni en
// los dos PDF. Diez centimetros es lo habitual en un bajo mesada, pero es una
// suposicion nuestra y esta marcada como tal, igual que las medidas de la
// alacena y de la comoda. Va a PREGUNTAS-FERNANDO.
//
// A diferencia de HOLGURA_FRENTE, esta NO puede ir en cero: un zocalo de cero
// no genera pieza y volveriamos a cotizar por debajo del costo, que es
// justamente lo que DEUDA-MOTOR 16 vino a arreglar. Entre inventar diez y
// perder la pieza, diez.
export const ALTURA_ZOCALO = 10

// PROVISIONAL. Con cuanto nacen las dos hojas de la puerta del rincon. No
// sale de ningun presupuesto: es una sugerencia para que el rincon nazca con
// brazos y con puerta en vez de como una caja ciega, y Fernando la corrige con
// un toque en la hoja del rincon. Es el principio de CLAUDE.md: la app sugiere
// y el decide. Va a PREGUNTAS-FERNANDO.
export const ANCHO_PUERTA_RINCON_SUGERIDO = 45

export type Material = 'blanca' | 'revestida' | 'fondo'

export type TipoPieza =
  | 'lateral'
  | 'piso'
  | 'techo'
  | 'estante'
  | 'frente_puerta'
  | 'frente_cajon'
  | 'fondo'
  | 'zocalo'
  | 'faja_superior'
  | 'lateral_cajon'
  | 'contrafrente_cajon'
  | 'contrafondo_cajon'
  | 'fondo_cajon'

export type Eje = 'x' | 'y' | 'z'

export interface Caja {
  x: number
  y: number
  z: number
  w: number
  h: number
  d: number
}

export interface Pieza {
  tipo: TipoPieza
  visible: boolean
  material: Material
  cuerpoId: string
  caja: Caja
  espesorEje: Eje
  vetaVertical: boolean
}

export function medidasCorte(p: Pieza): [number, number] {
  const { w, h, d } = p.caja
  if (p.espesorEje === 'x') return [d, h]
  if (p.espesorEje === 'y') return [w, d]
  return [w, h]
}

export function areaCorte(p: Pieza): number {
  const [a, b] = medidasCorte(p)
  return a * b
}

export type TipoCuerpo =
  'puertas' | 'cajones' | 'estanteria' | 'bajo_pileta' | 'hueco' | 'esquinero'

export interface Cuerpo {
  id: string
  tipo: TipoCuerpo
  ancho: number
  estantes: number
  cajones: number
  puertas: number
  llevaFondo: boolean
  llevaPiso: boolean
  llevaTecho: boolean
  /**
   * El ancho de la hoja de la PRIMERA pared de la esquina, y con el, cuanto
   * sobresale el brazo del rincon del rincon ciego sobre esa pared.
   *
   * El rincon es un solo modulo en L: el rectangulo ciego del vertice
   * (profundidad de la pared 2 x profundidad de la pared 1) mas un brazo
   * sobre cada pared. La hoja va del vertice de adentro hasta la punta del
   * brazo, tapando el lateral de esa punta, asi que su ancho ES el brazo.
   * Ver `medidasDelRincon` en motor.ts. Sin cargar, el rincon no tiene brazo
   * ni puerta sobre esa pared: es una caja ciega.
   */
  anchoPuertaEsquinero?: number
  /**
   * Lo mismo sobre la SEGUNDA pared de la esquina. Los dos brazos pueden no
   * medir lo mismo, asi que no se reparte un total a la mitad. Sin cargar,
   * cae en el mismo ancho que `anchoPuertaEsquinero`.
   */
  anchoPuertaEsquinero2?: number
  bisagrasPorPuerta?: number
}

export type Union = 'doble' | 'compartida'

export type Extremo = 'visible' | 'oculto' | 'sin_lateral'

export interface Tramo {
  cuerpos: Cuerpo[]
  uniones: Union[]
  extremoIzq: Extremo
  extremoDer: Extremo
  /**
   * La profundidad de este tramo. Antes vivia solo en `Mueble`, pero un
   * esquinero real tiene dos paredes de profundidad distinta -un brazo de
   * 60 cm y otro de 57, por ejemplo-, y con una sola profundidad por mueble
   * ese caso no se podia representar. La fuente de verdad geometrica es esta,
   * no `Mueble.profundidad`.
   */
  profundidad: number
}

export interface Mueble {
  nombre: string
  alto: number
  /**
   * Transitoria: la fuente de verdad geometrica ahora es `Tramo.profundidad`.
   * Queda aca para no romper a quien todavia arma un `Mueble` sin pasar por
   * el puente de datos/conversion.ts.
   */
  profundidad: number
  tramos: Tramo[]
  exteriorRevestido: boolean
  cierreSuavePuertas: boolean
  cierreSuaveCajones: boolean
  llevaManijas: boolean
  // Editable por mueble, ESPECIFICACION 5.6. Si no viene, manda
  // MULTIPLICADOR_MANO_OBRA.
  multiplicadorManoObra?: number
  /**
   * El zocalo, que no es una linea de precio: es una pieza mas del despiece.
   *
   * Fernando lo corta de la misma placa y corre solo por el frente, asi que su
   * largo es el ancho ocupado del tramo y no el perimetro. Sale al plan de
   * corte con las demas y cambia el conteo de placas. DEUDA-MOTOR 16.
   */
  llevaZocalo?: boolean
  /** Si no viene, manda ALTURA_ZOCALO, que es una suposicion sin confirmar. */
  alturaZocalo?: number
  /**
   * Que mueble es. Opcional para no romper a quien construye un `Mueble` sin
   * saberlo: sin este dato, el mueble se sigue comportando como hasta ahora.
   *
   * El unico valor que el motor mira es 'bajo_mesada': ese mueble no lleva
   * techo, lleva dos `faja_superior` (ver `piezasDeTramo` en motor.ts).
   */
  arquetipo?: Arquetipo
}

export type Gravedad = 'error' | 'aviso'

// El motor informa, no bloquea. Devuelve la lista de problemas y se acabo:
// quien decide si avisa, si impide seguir o si no hace nada es la interfaz.
// Es el principio de diseno de CLAUDE.md: donde Fernando tiene criterio, la
// app sugiere y el decide.
export interface Problema {
  codigo: string
  gravedad: Gravedad
  mensaje: string
  tramo?: number
  cuerpoId?: string
}

export interface Herrajes {
  bisagras: number
  correderas: number
  manijas: number
}

export interface ConsumoPlacas {
  material: Material
  areaCm2: number
  placas: number
  placasEnteras: number
  aprovechamiento: number
}

export function cuerpoVacio(id: string, tipo: TipoCuerpo, ancho: number): Cuerpo {
  return {
    id,
    tipo,
    ancho,
    estantes: 0,
    cajones: 0,
    puertas: 0,
    llevaFondo: true,
    llevaPiso: true,
    llevaTecho: true,
  }
}

// Los valores por defecto de cada tipo de cuerpo. Viven en el motor y no en la
// interfaz porque son reglas del dominio, y asi quedan testeadas.
//
// Los cuatro primeros salen de ESPECIFICACION 6.5. Los dos ultimos NO estan en
// ningun documento: son una suposicion razonable para que la pantalla no
// arranque vacia, y hay que confirmarlos con Fernando.
//
// El esquinero nace con la puerta en ANCHO_PUERTA_RINCON_SUGERIDO —la segunda
// hoja sin cargar, que cae en la primera— para que ya tenga brazos y puerta en
// vez de ser una caja ciega. Es una sugerencia marcada como provisional:
// Fernando la corrige con un toque en la hoja del rincon, y si la borra,
// validarMueble levanta esquinero_sin_ancho_de_puerta. Un estante y no dos: es
// lo que se ve en el rincon armado de la foto de Fernando, y un bajo mesada de
// 74 no lleva mas. Y sin fondo, que el motor igual ignora: se amura a las dos
// paredes.
export function cuerpoPorDefecto(id: string, tipo: TipoCuerpo, ancho: number): Cuerpo {
  const base = cuerpoVacio(id, tipo, ancho)
  switch (tipo) {
    case 'puertas':
      return { ...base, puertas: 2, estantes: 1 }
    case 'cajones':
      return { ...base, cajones: 3 }
    case 'bajo_pileta':
      return { ...base, llevaFondo: false, estantes: 0 }
    case 'hueco':
      return { ...base, llevaPiso: false, estantes: 0 }
    // Los dos que siguen no salen de la especificacion.
    case 'estanteria':
      return { ...base, estantes: 3, puertas: 0 }
    case 'esquinero':
      return {
        ...base,
        estantes: 1,
        puertas: 0,
        llevaFondo: false,
        anchoPuertaEsquinero: ANCHO_PUERTA_RINCON_SUGERIDO,
      }
  }
}

export const FONDO_ESPESOR = 0.4

// Un bajo mesada no lleva techo: arriba va el marmol, apoyado sobre los
// laterales, y lo que da escuadra y tope a las puertas son dos fajas
// estructurales, una al frente y otra al fondo. Van de canto, no acostadas:
// hacen de tope para las puertas y de apoyo para el marmol, así que el que
// importa es su ALTO, no su profundidad -que es la del canto de la placa,
// ESPESOR, fija sin importar la del mueble.
export const ALTO_FAJA_SUPERIOR = 10

// Que mueble es. Vive tambien en datos/tipos.ts (Arquetipo) sin que el motor
// importe de aca: el motor es puro y no accede a datos (CLAUDE.md), asi que es
// una segunda declaracion estructuralmente igual, no una dependencia. Al
// motor solo le hace falta distinguir 'bajo_mesada' para saber que no lleva
// techo.
export type Arquetipo = 'placard' | 'bajo_mesada' | 'alacena' | 'comoda' | 'cajonera' | 'estanteria'
