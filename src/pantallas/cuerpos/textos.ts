import type { TipoCuerpo } from '../../motor/motor.ts'
import type { EstadoDelTramo } from './logica.ts'

// Los textos de la pantalla 4. La regla de DECISIONES-TECNICAS 0: si un texto
// lleva una cantidad adentro, se arma en una funcion pura y se testea completo.
//
// ─────────────────────────────────────────────────────────────────────────────
// Por que la interfaz dice "seccion" y el codigo dice "cuerpo"
//
// CLAUDE.md fija el vocabulario del proyecto —`cuerpo` es uno de los ocho
// terminos— y en el mismo parrafo hace una excepcion explicita: "No exponer la
// palabra 'cuerpo' en la interfaz si suena raro — el agrega secciones a lo largo
// de una pared". Esta es la pantalla donde eso se decide, porque es la primera
// en la que la palabra tendria que aparecer en un boton.
//
// "Modulo", que es lo que Fernando dice, no sirve: CLAUDE.md aclara que el le
// dice modulo a un mueble entero o a un grupo de cuerpos, asi que usarlo para
// uno solo significaria otra cosa que lo que el entiende.
//
// Queda "seccion", que es la palabra que el propio CLAUDE.md pone en su boca. En
// codigo, comentarios y documentos sigue siendo `cuerpo`, sin mezclar.
// Confirmarlo con el es una pregunta de PREGUNTAS-FERNANDO.md.
// ─────────────────────────────────────────────────────────────────────────────

export const TITULO = 'Secciones'

export const AGREGAR = 'Agregar sección'
export const CONTINUAR = 'Continuar'

/**
 * El boton de agregar cuando hay dos paredes.
 *
 * Con la cocina en L hay dos barras y un solo "Agregar sección" no podria decir
 * a cual de las dos va. Un boton por pared, nombrada igual que su barra.
 */
export function agregarEnLaPared(indice: number): string {
  return `Agregar en la pared ${indice + 1}`
}

/** Los seis tipos, dichos como se los nombra en la pantalla. */
export const NOMBRE_DE_TIPO: Record<TipoCuerpo, string> = {
  puertas: 'Puertas',
  cajones: 'Cajones',
  estanteria: 'Estantería',
  bajo_pileta: 'Bajo pileta',
  hueco: 'Hueco',
  esquinero: 'Rincón',
}

// ─────────────────────────────────────────────────────────────────────────────
// El titulo de cada barra
//
// Con un solo tramo alcanza con decir cuanto mide la pared. Con dos —la cocina
// en L— hay que decir ademas cual es cual, porque las dos barras son iguales y
// nada en el dibujo distingue un brazo del otro.
//
// ESPECIFICACION 10 es explicita sobre no construir una herramienta de dibujo:
// no hay perspectiva, no hay angulo y no hay plano. Dos barras honestas, una
// arriba de la otra, cada una con su ancho de pared y su contador. Lo que las
// distingue es el rincon, que es de donde arrancan las dos.
// ─────────────────────────────────────────────────────────────────────────────

export interface TituloDeTramo {
  titulo: string
  /** Cual de los dos brazos es. Null con un solo tramo, que no necesita aclaracion. */
  aclaracion: string | null
}

export function tituloDeTramo(indice: number, cantidad: number, pared: number): TituloDeTramo {
  const medida = pared > 0 ? `${enCentimetros(pared)} cm de pared` : 'sin ancho de pared'

  if (cantidad === 1) return { titulo: `La pared · ${medida}`, aclaracion: null }

  return {
    titulo: `Pared ${indice + 1} · ${medida}`,
    aclaracion:
      indice === 0
        ? 'Arranca en el rincón, con la sección del rincón puesta.'
        : 'Sigue por la otra pared, del otro lado del rincón.',
  }
}

/**
 * Una medida en centimetros, para leer.
 *
 * Enteros donde se pueda, como pide CLAUDE.md. El unico decimal que puede
 * aparecer es el que dejan las uniones compartidas —medio espesor de cada
 * lado— y se muestra con coma, que es como se escribe aca.
 */
export function enCentimetros(cm: number): string {
  const redondeado = Math.round(cm * 10) / 10
  return Number.isInteger(redondeado) ? String(redondeado) : String(redondeado).replace('.', ',')
}

/** Lo que se lee adentro de un bloque de la barra. */
export function etiquetaDeBloque(tipo: TipoCuerpo, cm: number): string {
  return `${NOMBRE_DE_TIPO[tipo]}, ${enCentimetros(cm)} cm`
}

// ─────────────────────────────────────────────────────────────────────────────
// El contador
//
// ESPECIFICACION 6.4: debajo de cada barra, cuanto se ocupo del ancho disponible
// y cuanto falta. Sale de `anchoOcupado`, que es del motor y ya tiene en cuenta
// las uniones compartidas y el ancho util del esquinero.
//
// Siempre con el numero concreto, en centimetros, de los dos lados: "queda
// lugar" no le sirve a nadie parado frente a una pared. "Quedan 210" es lo que
// le dice si entra otro modulo o no.
// ─────────────────────────────────────────────────────────────────────────────

export interface Contador {
  texto: string
  /** Se pinta en rojo cuando los cuerpos se pasaron de la pared. */
  esAviso: boolean
}

export function contadorDeTramo(estado: EstadoDelTramo): Contador {
  const { pared, ocupado, libre, sinPared } = estado

  // Sin ancho de pared no hay contra que contar. Es un estado alcanzable: la
  // pantalla 3 no obliga a cargar el ancho del espacio, asi que se puede llegar
  // aca sin el. Decirlo es mejor que mostrar "90 de 0 cm".
  if (sinPared) {
    return {
      texto:
        ocupado > 0
          ? `Ocupaste ${enCentimetros(ocupado)} cm y esta pared no tiene ancho cargado. Cargalo en la pantalla anterior.`
          : 'Esta pared no tiene ancho cargado. Cargalo en la pantalla anterior.',
      esAviso: true,
    }
  }

  if (ocupado <= 0) {
    return { texto: `Todavía no cargaste nada. Entran ${enCentimetros(pared)} cm.`, esAviso: false }
  }

  const cabecera = `Ocupaste ${enCentimetros(ocupado)} de ${enCentimetros(pared)} cm.`

  if (libre > 0) {
    return { texto: `${cabecera} Quedan ${enCentimetros(libre)}.`, esAviso: false }
  }
  if (libre === 0) {
    return { texto: `${cabecera} No queda lugar.`, esAviso: false }
  }
  return { texto: `${cabecera} Te pasaste ${enCentimetros(-libre)}.`, esAviso: true }
}
