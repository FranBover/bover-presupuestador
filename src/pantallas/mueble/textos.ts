import type { Confianza, Extremo } from '../../motor/motor.ts'
import type { Ubicacion } from './logica.ts'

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
} as const

export const CONTINUAR = 'Continuar'

/** Lo que se lee abajo del boton mientras no eligio ninguna tarjeta. */
export const SIN_ARQUETIPO = 'Elegí qué mueble es y se crea solo. Después podés cambiar todo.'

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
