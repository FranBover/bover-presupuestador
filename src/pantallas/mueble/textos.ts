import type { Confianza, Extremo } from '../../motor/motor.ts'
import type { OrientacionEsquina } from '../../datos/tipos.ts'
import type { AnchosDeEsquina, Esquina, FaltaEnElMueble, Ubicacion } from './logica.ts'
import {
  anchosDeEsquina,
  brazosQueNoEntran,
  profundidadesDe,
  puertasSugeridasDelRincon,
} from './logica.ts'

// Los textos de la pantalla 3. La regla de DECISIONES-TECNICAS 0: si un texto
// lleva una cantidad adentro, se arma en una funcion pura y se testea completo.

export const TITULO = 'Mueble'

export const ETIQUETAS = {
  arquetipo: '¿Qué mueble es?',
  nombre: 'Nombre del mueble',
  alto: 'Alto (cm)',
  profundidad: 'Profundidad (cm)',
  anchoEspacio: 'Ancho del espacio (cm)',
  ubicacion: '¿Dónde va?',
  ladoPared: '¿De qué lado está la pared?',
  izquierda: 'A la izquierda',
  derecha: 'A la derecha',
  brazoA: 'Brazo A (cm)',
  brazoB: 'Brazo B (cm)',
  profundidadBrazo2: 'Profundidad pared 2 (cm)',
  orientacionEsquina: '¿Hacia qué lado dobla el rincón?',
} as const

export const CONTINUAR = 'Continuar'

/** Lo que se lee abajo del boton mientras no eligio ninguna tarjeta. */
export const SIN_ARQUETIPO = 'Elegí qué mueble es y se crea solo. Después podés cambiar todo.'

/** Con la esquina elegida y algun brazo sin escribir. */
export const FALTAN_LOS_BRAZOS = 'Escribí los dos brazos de la esquina y la app la arma sola.'

/**
 * Con un brazo escrito que no alcanza.
 *
 * **No repite el numero.** `avisoDeEsquina` ya lo dice al lado del campo, con
 * los dos numeros y cual de los dos brazos falla, que es donde sirve. Escribir
 * la misma frase larga dos veces en la misma pantalla se probo en el navegador
 * y es exactamente lo que parece: la app repitiendose.
 */
export const BRAZO_QUE_NO_ALCANZA = 'Corregí el brazo que no alcanza y seguimos.'

/**
 * Por que no se puede continuar, dicho abajo del boton.
 *
 * Es el mismo lugar y el mismo tono que `SIN_ARQUETIPO` usaba desde la 3.3: el
 * boton se apaga y al lado dice que falta. Los brazos entraron a esta lista en
 * la 3.6, al sacar el boton de confirmar la esquina.
 */
export function motivoDeFalta(falta: FaltaEnElMueble): string {
  switch (falta) {
    case 'arquetipo':
      return SIN_ARQUETIPO
    case 'brazos_incompletos':
      return FALTAN_LOS_BRAZOS
    case 'brazos_cortos':
      return BRAZO_QUE_NO_ALCANZA
  }
}

/** El nombre viaja al PDF, y conviene decirlo donde se escribe. */
export const AYUDA_NOMBRE = 'Es el título con el que sale en el presupuesto.'

/**
 * La aclaracion del ancho del espacio.
 *
 * ESPECIFICACION 6.3 dice que es el ancho de la pared y no necesariamente el
 * del mueble, y vale la pena que la pantalla tambien lo diga: es la primera
 * medida que Fernando carga, y si pone el ancho del mueble, el contador de la
 * pantalla siguiente —cuanto se ocupo y cuanto falta— arranca diciendo que no
 * falta nada.
 */
export const AYUDA_ANCHO_ESPACIO =
  'Es el ancho de la pared, no el del mueble. En la pantalla siguiente se va descontando lo que ocupás.'

// ─────────────────────────────────────────────────────────────────────────────
// La ubicacion
// ─────────────────────────────────────────────────────────────────────────────

export const UBICACIONES: Record<Ubicacion, string> = {
  entre_paredes: 'Entre paredes',
  contra_pared: 'Contra una pared',
  suelto: 'Suelto',
  esquina: 'En esquina',
}

export function nombreDeUbicacion(ubicacion: Ubicacion): string {
  return UBICACIONES[ubicacion]
}

/**
 * Lo que se pregunta cuando eligio "contra una pared" y todavia no dijo cual.
 *
 * No bloquea: mientras no conteste quedan los dos extremos visibles, que es la
 * opcion cara. Lo que no puede pasar es que no se le pregunte.
 */
export const FALTA_EL_LADO = 'Decime de qué lado está la pared y el otro extremo queda a la vista.'

const NOMBRE_DE_EXTREMO: Record<Extremo, string> = {
  visible: 'a la vista',
  oculto: 'contra la pared',
  sin_lateral: 'sin lateral',
}

/**
 * Lo que quedan los dos extremos, dicho en castellano y no en el nombre del
 * campo. Es la unica forma de que Fernando pueda ver que se equivoco de lado
 * antes de llegar a la pantalla 4.
 */
export function resumenDeExtremos(izq: Extremo, der: Extremo): string {
  return `Lado izquierdo ${NOMBRE_DE_EXTREMO[izq]}, lado derecho ${NOMBRE_DE_EXTREMO[der]}. Se cambia tocando el extremo en la pantalla siguiente.`
}

// ─────────────────────────────────────────────────────────────────────────────
// La esquina
// ─────────────────────────────────────────────────────────────────────────────

/** Lo que ocupa el lugar del ancho del espacio cuando el mueble va en esquina. */
export const ANCHO_DESDE_LOS_BRAZOS =
  'En la esquina hay dos paredes, así que el ancho sale de los dos brazos.'

/** Como se miden los brazos. Es la mitad de la aritmetica de ESPECIFICACION 5.2. */
export const AYUDA_BRAZOS =
  'Los dos brazos se miden desde el rincón, cada uno por su pared. Se solapan en la esquina, así que la app descuenta esa parte una sola vez.'

/**
 * La profundidad de la pared 2 es opcional: casi siempre es la misma. El
 * campo vacio lo dice, para que no parezca un numero que falta.
 */
export const AYUDA_PROFUNDIDAD_BRAZO2 =
  'Solo si la pared 2 tiene otra profundidad. Vacía, es la misma del mueble.'

/**
 * Las dos opciones de hacia donde dobla el rincon (hito 5).
 *
 * No hay una "izquierda" geometrica unica —ningun plano de la casa dice cual
 * es—, asi que la ayuda de abajo (`AYUDA_ORIENTACION_ESQUINA`) manda a mirar
 * la vista 3D en vez de explicar la convencion en palabras.
 */
export const ORIENTACION_ESQUINA: Record<OrientacionEsquina, string> = {
  izquierda: 'Rincón a la izquierda',
  derecha: 'Rincón a la derecha',
}

/**
 * Por que esta pregunta no se parece a las demas de esta pantalla: no cambia
 * ningun numero del presupuesto, asi que no hay un numero que mostrar para
 * decidir cual esta bien. La unica forma de saberlo es mirando.
 */
export const AYUDA_ORIENTACION_ESQUINA =
  'Es solo para la vista 3D: no cambia ningún precio. Si al mirarla el rincón dobla para el lado que no es, tocá la otra opción.'

/**
 * El aviso del brazo que no entra, con el numero.
 *
 * El cuerpo esquinero ocupa un cuadrado de lado igual a la profundidad, o sea
 * que se come esa medida de los dos brazos. Un brazo mas corto que eso no lo
 * contiene, y decirlo con un mensaje generico obligaria a Fernando a adivinar
 * cual de los dos numeros esta mal.
 */
export function avisoDeEsquina(esquina: Esquina | null): string | null {
  if (!esquina) return null
  const fallan = brazosQueNoEntran(esquina)
  if (fallan.length === 0) return null

  const { brazoA, brazoB } = esquina
  const { pared1, pared2 } = profundidadesDe(esquina)
  // El rincon ciego mide, sobre cada pared, la profundidad de la OTRA: es lo
  // que tapan los muebles de enfrente. Con las dos iguales alcanza un numero.
  const cola =
    pared1 === pared2
      ? `El rincón ciego ocupa los ${pared1} cm de profundidad, así que cada brazo tiene que medir más de ${pared1}.`
      : `El rincón ciego mide ${pared2} sobre la pared 1 y ${pared1} sobre la pared 2, así que el brazo A tiene que medir más de ${pared2} y el B más de ${pared1}.`

  if (fallan.length === 2) {
    return `Los dos brazos, de ${brazoA} y ${brazoB} cm, son demasiado cortos. ${cola}`
  }
  const cual = fallan[0] === 'a' ? 'A' : 'B'
  const cuanto = fallan[0] === 'a' ? brazoA : brazoB
  return `El brazo ${cual} mide ${cuanto} cm y no alcanza. ${cola}`
}

/**
 * Que quedo armado con la esquina, en tres frases.
 *
 * La app creo dos tramos y un cuerpo que Fernando no puso, asi que se lo
 * muestra con los numeros hechos: es la unica forma de que vea que se equivoco
 * de brazo. Hasta la 3.6 esto salia ANTES de un boton "Crear la esquina"; el
 * boton se fue —elegir la esquina y dar las dos medidas ya es la decision— y el
 * resumen se quedo, que es la parte que informaba algo.
 */
export function resumenDeEsquina(esquina: Esquina): string[] {
  const anchos: AnchosDeEsquina = anchosDeEsquina(esquina)
  const { pared1, pared2 } = profundidadesDe(esquina)
  const puertas = puertasSugeridasDelRincon(esquina)
  // Lo que el rincon ocupa sobre cada pared: el rincon ciego mas su puerta,
  // la misma cuenta que `medidasDelRincon` en el motor.
  const ocupa1 = pared2 + puertas.puerta1
  const ocupa2 = pared1 + puertas.puerta2
  return [
    `Pared 1 · ${anchos.tramo1} cm desde el rincón. El rincón ocupa ${ocupa1} y quedan ${anchos.tramo1 - ocupa1} para el resto.`,
    `Pared 2 · ${esquina.brazoB} cm desde el rincón. El rincón ocupa ${ocupa2} y quedan ${esquina.brazoB - ocupa2}.`,
    `De punta a punta mide ${anchos.frenteUtil} cm por las paredes, con la esquina contada una sola vez.`,
  ]
}

/**
 * Lo que hay que decir de las puertas del rincon.
 *
 * El cuerpo nace con las dos hojas sugeridas —acotadas a lo que entra en cada
 * pared— y Fernando las corrige en la hoja del rincon. Es el principio de
 * CLAUDE.md: la app sugiere, el decide.
 */
export const ESQUINERO_CREADO =
  'El rincón queda creado con sus dos puertas sugeridas. Las corregís en la pantalla siguiente, tocando el rincón.'

// ─────────────────────────────────────────────────────────────────────────────
// Deshacer la esquina
//
// Cambiar de opinion sobre donde va el mueble es lo mas normal del mundo, y
// hasta la 3.5 no habia forma de hacerlo: el segundo tramo y el rincon se
// quedaban. Ahora salir de esquina la deshace, y cuando eso se lleva trabajo de
// Fernando por delante, se avisa ANTES.
// ─────────────────────────────────────────────────────────────────────────────

export const DESHACER_ESQUINA = 'Sí, sacar la esquina'
export const NO_DESHACER = 'No, dejarla'

/**
 * Que se va a perder al salir de esquina, con la cuenta.
 *
 * Solo aparece cuando hay algo que perder. El cuerpo del rincon no se nombra
 * como perdida: lo puso la app y sacarlo es justo lo que se esta pidiendo.
 */
export function avisoDeSalirDeEsquina(cuerpos: number, ubicacion: Ubicacion): string {
  const cuantos =
    cuerpos === 1 ? 'la sección que cargaste' : `las ${cuerpos} secciones que cargaste`
  return `El mueble deja de estar en esquina y pasa a estar ${UBICACIONES[ubicacion].toLowerCase()}. Se sacan el rincón y ${cuantos} en la segunda pared. Lo de la primera pared queda.`
}

// ─────────────────────────────────────────────────────────────────────────────
// El sello de los presets
//
// Mismo mecanismo que en la lista de precios: la palabra siempre, el color
// nunca solo, y tocarlo revela de donde salio la medida.
// ─────────────────────────────────────────────────────────────────────────────

const SELLO: Record<Confianza, string> = {
  confirmado: 'Medidas de un presupuesto real',
  inferido: 'Medidas sin confirmar',
  pendiente: 'Sin medidas',
}

const EXPLICACION: Record<Confianza, string> = {
  confirmado:
    'Estas medidas salen de un presupuesto que ya hiciste. Igual las podés cambiar para este mueble.',
  inferido: 'Estas medidas no las confirmó nadie. Si no son las tuyas, cambialas.',
  pendiente: 'Para este mueble no hay medidas de ningún lado: las ponés vos.',
}

export function selloDePreset(confianza: Confianza): string {
  return SELLO[confianza]
}

export function explicacionDePreset(confianza: Confianza): string {
  return EXPLICACION[confianza]
}
