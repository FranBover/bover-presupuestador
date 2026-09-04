import {
  ALTO_PUERTA_TRES_BISAGRAS,
  bisagrasSugeridas,
  cuerpoPorDefecto,
  ESPESOR,
  type Cuerpo,
  type Extremo,
  type Material,
  type MedidasDelRincon,
  type TipoCuerpo,
  type Union,
} from '../../motor/motor.ts'
import type { MuebleGuardado } from '../../datos/tipos.ts'
import { contar, formatearPesos, interpretarMedida } from '../../formato.ts'
import {
  preguntaDe,
  type CampoDeContenido,
  type EstadoDelTramo,
  type LadoDelTramo,
} from './logica.ts'

/** Lo que se comen los dos laterales. Es el minimo que pide `validarMueble`. */
const INTERIOR_MINIMO = 2 * ESPESOR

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

// CONTINUAR se fue en la 3.6, con el boton: llevaba a Terminaciones, que
// estaba vacia, y el resumen tambien. Terminaciones y el resumen ya existen
// desde el hito 4, y sin una salida de esta pantalla Fernando quedaba
// atrapado en las secciones sin poder cerrar el presupuesto. Vuelve en el
// hito 5, como "Ir al resumen" — DECISIONES-TECNICAS §7, "La barra de la
// pantalla 4 se parte en dos".

/** El escape de la pantalla, para cuando no hay nada mas que cargar aca. */
export const IR_AL_RESUMEN = 'Ir al resumen'

/** La salida de emergencia: no arregla nada, solo saca a Fernando de aca. */
export const VOLVER_AL_INICIO = 'Volver al inicio'

// ─────────────────────────────────────────────────────────────────────────────
// El modo inspección
//
// Mision 2: el 3D es el fondo permanente de la pantalla y estos dos textos son
// del unico boton que sigue vivo cuando el resto de los paneles se esconde —
// sin el no habria forma de volver. "Edicion" y no "controles", que ya usa el
// panel propio de Escena3D (despiece, aislar, puertas): son paneles distintos,
// y las dos etiquetas confundirian a quien usa un lector de pantalla si dicen
// lo mismo.
// ─────────────────────────────────────────────────────────────────────────────

export const OCULTAR_EDICION = 'Ocultar edición'
export const MOSTRAR_EDICION = 'Volver a mostrar controles'

// ─────────────────────────────────────────────────────────────────────────────
// Las hojas de medidas y de terminaciones
//
// Mision 3: la navegacion de tunel a la pantalla 3 y a la pantalla 6 se
// reemplaza por dos hojas sobre esta misma pantalla —HojaDeMedidas.tsx,
// HojaDeTerminaciones.tsx—, mismo mecanismo que ya usan las hojas de cuerpo,
// union y extremo.
// ─────────────────────────────────────────────────────────────────────────────

export const TITULO_HOJA_MEDIDAS = 'Medidas y ubicación'
export const TITULO_HOJA_TERMINACIONES = 'Terminaciones'

/** El boton que abre la hoja de terminaciones, en la fila de acciones. */
export const TERMINACIONES = 'Terminaciones'

/** El encabezado editable de arriba: que mueble es, en una linea, con el
 *  lapiz de "esto se toca" al lado. "Bajo mesada · 74 × 56 cm". */
export function resumenDelMueble(mueble: MuebleGuardado): string {
  return `${mueble.nombre} · ${enCentimetros(mueble.alto)} × ${enCentimetros(mueble.profundidad)} cm`
}

/** El nombre accesible del encabezado, para quien no ve el lapiz. */
export function editarResumenDelMueble(mueble: MuebleGuardado): string {
  return `Editar medidas y ubicación. Ahora: ${resumenDelMueble(mueble)}.`
}

/**
 * El boton de agregar cuando hay dos paredes.
 *
 * Con la cocina en L hay dos barras y un solo "Agregar sección" no podria decir
 * a cual de las dos va. Un boton por pared, nombrada igual que su barra.
 */
export function agregarEnLaPared(indice: number): string {
  return `Agregar en la pared ${indice + 1}`
}

// ─────────────────────────────────────────────────────────────────────────────
// La tarjeta del rincón, Mision L
//
// Antes el rincón era el primer bloque de la Pared 1, igual que cualquier otra
// sección. Con dos brazos que pueden tener profundidades distintas, mezclarlo
// ahí ya no alcanza: hace falta un lugar propio, arriba de las dos paredes, que
// diga las dos medidas de una vez. Estructuralmente nada cambió — sigue siendo
// tramo[0].cuerpos[0] — esto es solo cómo se lo nombra en la tarjeta.
// ─────────────────────────────────────────────────────────────────────────────

/** Las dos profundidades del rincón, una por pared. */
export function profundidadesDelRincon(
  profundidadPared1: number,
  profundidadPared2: number,
): string {
  return `Profundidad pared 1: ${enCentimetros(profundidadPared1)} cm · Profundidad pared 2: ${enCentimetros(profundidadPared2)} cm`
}

/** El nombre accesible de la tarjeta del rincón, para quien no ve el dibujo. */
export function etiquetaDeLaTarjetaDelRincon(
  profundidadPared1: number,
  profundidadPared2: number,
): string {
  return `Editar el rincón. ${profundidadesDelRincon(profundidadPared1, profundidadPared2)}.`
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
        ? 'Arranca donde termina el rincón, que se configura arriba.'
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

// ─────────────────────────────────────────────────────────────────────────────
// La hoja de un cuerpo
// ─────────────────────────────────────────────────────────────────────────────

export const ETIQUETA_ANCHO = 'Ancho (cm)'
export const BORRAR = 'Borrar esta sección'

/** El titulo de la hoja: que seccion es y en que pared esta. */
export function tituloDeLaHoja(
  tipo: TipoCuerpo,
  indiceTramo: number,
  cantidadTramos: number,
): string {
  const nombre = NOMBRE_DE_TIPO[tipo]
  return cantidadTramos === 1 ? nombre : `${nombre} · pared ${indiceTramo + 1}`
}

/**
 * Lo que el rincon ocupa sobre cada pared, y de donde sale cada numero.
 *
 * El rincon no tiene ancho editable: lo que ocupa es el rincon ciego —que
 * mide la profundidad de la OTRA pared— mas su puerta (`medidasDelRincon`).
 * Las profundidades vienen de la pantalla anterior; las puertas se editan en
 * los dos campos de abajo.
 */
export function loQueOcupaElRincon(m: MedidasDelRincon): string {
  return (
    `El rincón ocupa ${enCentimetros(m.pared1)} cm de la pared 1 (${enCentimetros(m.profundidadPared2)} del rincón ciego más la puerta de ${enCentimetros(m.puerta1)}) ` +
    `y ${enCentimetros(m.pared2)} cm de la pared 2 (${enCentimetros(m.profundidadPared1)} más ${enCentimetros(m.puerta2)}). ` +
    'Las profundidades salen de la pantalla anterior; las puertas se cambian acá abajo.'
  )
}

/**
 * Cuando el rincon no entra en una pared, o en las dos. Null si entra: no se
 * dice nada. Con el numero, en rojo, en la tarjeta del rincon y en su hoja.
 */
export function avisoDelRinconQueSePasa(
  exceso: { pared1: number; pared2: number } | null,
): string | null {
  if (!exceso) return null
  const { pared1, pared2 } = exceso
  if (pared1 > 0 && pared2 > 0) {
    return `El rincón se pasa ${enCentimetros(pared1)} cm de la pared 1 y ${enCentimetros(pared2)} de la pared 2. Achicá las puertas o revisá los brazos.`
  }
  if (pared1 > 0)
    return `El rincón se pasa ${enCentimetros(pared1)} cm de la pared 1. Achicá la puerta 1 o revisá el brazo.`
  if (pared2 > 0)
    return `El rincón se pasa ${enCentimetros(pared2)} cm de la pared 2. Achicá la puerta 2 o revisá el brazo.`
  return null
}

/** La segunda linea de la tarjeta del rincon: lo que ocupa, con sus puertas. */
export function ocupacionDelRincon(m: MedidasDelRincon): string {
  return `Ocupa ${enCentimetros(m.pared1)} cm de la pared 1 y ${enCentimetros(m.pared2)} de la pared 2. Puertas de ${enCentimetros(m.puerta1)} y ${enCentimetros(m.puerta2)} cm.`
}

/**
 * Por que el rincon no se borra desde esta pantalla.
 *
 * La esquina se creo en la pantalla 3 eligiendo la ubicacion, asi que ahi es
 * donde tendria que deshacerse. Borrarlo aca dejaria el mueble con dos paredes y
 * ningun rincon, que es un estado que nada mas produce y que el motor no tiene
 * como distinguir de un mueble mal cargado.
 *
 * Se dice cuando lo intenta, no se esconde el boton: un boton que no esta no
 * explica nada.
 */
export const RINCON_NO_SE_BORRA =
  'El rincón no se saca desde acá: lo puso la app al crear la esquina en la pantalla anterior. Si se borrara, el mueble quedaría con dos paredes y ningún rincón, que es un estado que no produce nada más.'

/** Lo que se lee abajo del ancho mientras el campo esta vacio. */
export const ANCHO_VACIO = 'Sin un número, el ancho queda como estaba.'

// ─────────────────────────────────────────────────────────────────────────────
// El cuerpo esquinero
//
// La hoja del rincón muestra las dos puertas, que son los dos números del
// rincón que la app sugiere en vez de calcular: cada hoja va desde el rincón
// de adentro hasta la punta de su brazo, y cuánto sobresale ese brazo lo
// decide Fernando (ESPECIFICACION 5.2). Nacen en ANCHO_PUERTA_RINCON_SUGERIDO,
// acotadas a lo que entra en cada pared, y él las corrige.
//
// Por eso la explicación no es opcional: dos números ya puestos que no
// vienen de ninguna medida parecen calculados, y Fernando los dejaría como
// están creyendo que la app los sacó de algún lado.
// ─────────────────────────────────────────────────────────────────────────────

/** Que esta sección es el rincón, y que no se cambia por otra. */
export const ES_EL_RINCON =
  'Esta sección es el rincón de la esquina. No se cambia por otra: la puso la app al crear la esquina, en la pantalla anterior.'

// El frente del rincón es una puerta plegable de dos hojas, una por cada
// pared de la esquina, que se encuentran en el rincón de adentro. Cada hoja
// se pregunta por separado: los dos brazos pueden no medir lo mismo.
export const ETIQUETA_PUERTA_RINCON_1 = 'Ancho puerta pared 1 (cm)'
export const ETIQUETA_PUERTA_RINCON_2 = 'Ancho puerta pared 2 (cm)'

/** Por qué se lo estamos preguntando. Va arriba de los dos campos. */
export const POR_QUE_LA_PUERTA_DEL_RINCON =
  'Cada hoja va desde el rincón de adentro hasta la punta de su brazo, y cuánto sobresale ese brazo lo decidís vos. Los anchos que ves son una sugerencia nuestra, no salen de ningún presupuesto: corregilos con lo que hacés en el taller.'

/**
 * Lo que el motor tiene para decir de esta sección, dicho para Fernando.
 *
 * Los mensajes de `validarMueble` llevan el id del cuerpo adentro y están
 * escritos para nosotros. Traducirlos acá es lo único que la pantalla agrega:
 * las reglas siguen siendo las del motor, sin una segunda copia.
 *
 * Devuelve null para los códigos que esta hoja no muestra —los que ya se dicen
 * en otro lado, como el ancho sin interior— para que agregar un problema nuevo
 * al motor no haga aparecer un texto crudo en la pantalla.
 */
export function avisoDelCuerpo(codigo: string): string | null {
  switch (codigo) {
    case 'esquinero_sin_ancho_de_puerta':
      return 'Sin este número el rincón queda como una caja ciega, sin brazos ni puerta, y el mueble se cotiza sin esas piezas.'
    case 'cajones_y_puertas':
      return 'Esta sección tiene cajones y puertas a la vez. Si un cuerpo lleva cajones, no lleva puertas: dejá una de las dos en cero.'
    default:
      return null
  }
}

/**
 * Que pasa con lo que hay escrito en el campo de ancho.
 *
 * Los tres estados de transito de alguien tipeando —vacio, cero, y un numero
 * que no deja interior— tienen que decir cada uno lo suyo. Devolver null
 * significa que el ancho escrito es un ancho y no hay nada que aclarar.
 *
 * El tercero no bloquea: el ancho se aplica igual y el aviso dice por que no va
 * a servir. Es el mismo `ancho_insuficiente` del motor, dicho antes.
 */
export function avisoDelAncho(texto: string): string | null {
  const valor = interpretarMedida(texto)
  if (valor === null) return 'Sin un número, el ancho queda en el último que escribiste.'
  if (valor === 0) return 'Un ancho de 0 no es una sección. Queda el último que escribiste.'
  if (valor <= INTERIOR_MINIMO) {
    return `Con ${enCentimetros(valor)} cm no queda nada adentro: los dos laterales se comen ${enCentimetros(INTERIOR_MINIMO)} cm.`
  }
  return null
}

// ─────────────────────────────────────────────────────────────────────────────
// La grilla de contenido
//
// ESPECIFICACION 6.5. Seis botones: los cinco tipos de una seccion normal y
// "personalizado", que no es un tipo sino empezar sin valores puestos.
//
// Lo que cada pictograma DEJA no se escribe a mano en ningun texto: sale de
// `cuerpoPorDefecto`, que es donde viven esos valores desde el hito 1. Una
// frase escrita aparte diria la verdad el dia que se escribe y mentiria el dia
// que alguien toque el motor.
// ─────────────────────────────────────────────────────────────────────────────

export const TITULO_DE_LA_GRILLA = '¿Qué lleva?'

export const PERSONALIZADO_NOMBRE = 'Personalizado'

/**
 * Que hace el boton de personalizado, dicho en la propia grilla.
 *
 * Es el unico de los seis que no describe una seccion sino una accion, y tiene
 * que leerse asi: los otros cinco contestan "que es", este contesta "que hago".
 */
export const PERSONALIZADO_QUE = 'Todo en cero y lo cargás vos'

/**
 * Lo que tiene una seccion, en una linea.
 *
 * Las cantidades primero y las piezas que faltan despues, que es el orden en
 * que se mira un mueble: cuantas puertas tiene, y despues si le falta el fondo.
 * Una seccion sin nada no dice una lista vacia: dice que esta vacia.
 */
export function resumenDeContenido(cuerpo: Cuerpo): string {
  const partes: string[] = []
  if (cuerpo.puertas > 0) partes.push(contar(cuerpo.puertas, 'puerta', 'puertas'))
  if (cuerpo.cajones > 0) partes.push(contar(cuerpo.cajones, 'cajón', 'cajones'))
  if (cuerpo.estantes > 0) partes.push(contar(cuerpo.estantes, 'estante', 'estantes'))
  if (!cuerpo.llevaFondo) partes.push('sin fondo')
  if (!cuerpo.llevaPiso) partes.push('sin piso')
  if (!cuerpo.llevaTecho) partes.push('sin techo')

  if (partes.length === 0) return 'Vacía'
  const texto = partes.join(' · ')
  return texto.charAt(0).toUpperCase() + texto.slice(1)
}

/** Con que queda la seccion si toca este pictograma. Sale del motor, no de acá. */
export function loQueDejaElPictograma(tipo: TipoCuerpo): string {
  return resumenDeContenido(cuerpoPorDefecto('pictograma', tipo, 0))
}

/**
 * Como se nombra un pictograma para quien no ve el dibujo.
 *
 * El dibujo va con `aria-hidden` y el nombre visible es una palabra sola, asi
 * que sin esto el boton no dice que hace: "Puertas" no cuenta que deja dos
 * puertas y un estante.
 */
export function etiquetaDePictograma(tipo: TipoCuerpo): string {
  return `${NOMBRE_DE_TIPO[tipo]}: ${loQueDejaElPictograma(tipo)}`
}

// ─────────────────────────────────────────────────────────────────────────────
// La pregunta de seguimiento, y lo demás
// ─────────────────────────────────────────────────────────────────────────────

/** La pregunta, tal como se lee arriba del contador. */
export const PREGUNTA_DE_CAMPO: Record<CampoDeContenido, string> = {
  puertas: '¿Cuántas puertas?',
  cajones: '¿Cuántos cajones?',
  estantes: '¿Cuántos estantes?',
}

/** El mismo campo dicho abajo, donde ya no es una pregunta sino un dato puesto. */
export const ETIQUETA_DE_CAMPO: Record<CampoDeContenido, string> = {
  puertas: 'Puertas',
  cajones: 'Cajones',
  estantes: 'Estantes',
}

/** Lo que dicen los dos botones del contador, para quien no ve el + ni el −. */
export const UNO_MAS: Record<CampoDeContenido, string> = {
  puertas: 'Una puerta más',
  cajones: 'Un cajón más',
  estantes: 'Un estante más',
}

export const UNO_MENOS: Record<CampoDeContenido, string> = {
  puertas: 'Una puerta menos',
  cajones: 'Un cajón menos',
  estantes: 'Un estante menos',
}

/**
 * La única pregunta de este tipo, o null si no tiene ninguna.
 *
 * El hueco no tiene: lo que va adentro es el horno o el anafe, así que no hay
 * nada que contar. Ver `preguntaDe` en logica.ts.
 */
export function preguntaDeSeguimiento(tipo: TipoCuerpo): string | null {
  const campo = preguntaDe(tipo)
  return campo ? PREGUNTA_DE_CAMPO[campo] : null
}

/** Lo que se lee en el lugar de la pregunta cuando el tipo no tiene ninguna. */
export const HUECO_VA_VACIO =
  'El hueco va vacío: lo que entra ahí es el horno o el anafe. Por eso no lleva piso ni estante, y no hay nada que contar.'

/**
 * El título de lo que va abajo.
 *
 * "Ya resuelto" no es una promesa vacía: los cuatro campos de abajo nacen
 * completos con lo que corresponde al pictograma. Si el valor por defecto está
 * bien elegido, Fernando no los toca nunca.
 */
export const TITULO_DE_LO_DEMAS = 'Lo demás, ya resuelto'

export const ETIQUETA_FONDO = 'Fondo'
export const CON_FONDO = 'Lleva'
export const SIN_FONDO = 'No lleva'

// ─────────────────────────────────────────────────────────────────────────────
// Las bisagras
//
// ESPECIFICACION 5.5: la app sugiere y él corrige con un toque. Lo que la hoja
// tiene que decir es que ES una sugerencia, y por qué. El umbral de
// `ALTO_PUERTA_TRES_BISAGRAS` está en 100 cm y está marcado como provisional
// desde el hito 1: Fernando dijo que "generalmente" pone tres cuando la puerta
// es grande y nunca dio el número.
//
// Un número que se presenta como calculado no se corrige: se acepta. Por eso la
// nota no es un adorno — es lo que le da permiso a Fernando de tocarlo.
// ─────────────────────────────────────────────────────────────────────────────

export const ETIQUETA_BISAGRAS = 'Bisagras por puerta'

/** Por qué la app dice ese número, y por qué él puede decir otro. */
export function notaDeBisagras(altoPuerta: number): string {
  return `Sugeridas ${bisagrasSugeridas(altoPuerta)} porque la puerta mide ${enCentimetros(altoPuerta)} cm. Es una sugerencia, no un cálculo: los ${enCentimetros(ALTO_PUERTA_TRES_BISAGRAS)} cm a partir de los cuales van tres son una suposición nuestra, sin confirmar.`
}

/** Lo que dice el botón para deshacer la corrección. */
export function volverALaSugerencia(altoPuerta: number): string {
  return `Volver a la sugerencia (${bisagrasSugeridas(altoPuerta)})`
}

/**
 * Las bisagras del rincón, en vez del selector de siempre.
 *
 * El rincón no sugiere ni corrige: `bisagrasDe` (motor.ts) fija 4 en total,
 * sin importar el alto ni `bisagrasPorPuerta` -es el herraje de plegado del
 * rincón, no el de una puerta común- así que ofrecer "2 o 3 por puerta" acá
 * estaría preguntando algo que el motor ya no escucha.
 */
export const BISAGRAS_DEL_RINCON =
  'Este rincón lleva 4 bisagras bi-fold, ya incluidas en el cálculo.'

// ─────────────────────────────────────────────────────────────────────────────
// El total en vivo
//
// ESPECIFICACION 6.4, textualmente: "el total en efectivo, visible y
// actualizandose con cada toque. Ese es el motivo de toda la pantalla: convierte
// el presupuesto de una entrega en una negociacion asistida".
//
// Es el total del PRESUPUESTO, no el del mueble. Es el numero que el cliente
// escucha, y si Fernando esta cargando el segundo mueble de una cocina, el del
// mueble solo no es ese numero.
// ─────────────────────────────────────────────────────────────────────────────

export const ETIQUETA_TOTAL = 'Total en efectivo'

/**
 * Que se lee abajo del total cuando el mueble todavia no cuesta nada.
 *
 * Un presupuesto sin ningun cuerpo cotiza cero, y un cero sin explicar parece un
 * precio. Con el primer cuerpo el numero se mueve solo: un cuerpo vacio ya tiene
 * laterales, piso, techo y fondo.
 */
export const TOTAL_EN_CERO = 'Agregá la primera sección y el número se mueve.'

// ─────────────────────────────────────────────────────────────────────────────
// Las filas de la lista
//
// Leída de arriba abajo, la lista es la pared. Cada fila dice qué es y en qué
// estado está, sin abreviar: "Dos paneles" y "Un panel compartido" son cosas
// distintas y tienen que leerse distintas de un vistazo.
// ─────────────────────────────────────────────────────────────────────────────

export const TITULO_DE_LA_LISTA = 'De punta a punta'

/** Cómo se llama cada punta del tramo. */
export const NOMBRE_DE_LADO: Record<LadoDelTramo, string> = {
  izq: 'Punta izquierda',
  der: 'Punta derecha',
}

/**
 * Los tres estados de un extremo, dichos en una línea.
 *
 * ESPECIFICACION 5.2 y 5.3. El material va aparte del nombre porque es la
 * consecuencia, no el estado: `sin_lateral` no tiene material porque no genera
 * pieza.
 */
export const ESTADO_DE_EXTREMO: Record<Extremo, { nombre: string; que: string }> = {
  visible: {
    nombre: 'A la vista',
    que: 'Se ve la punta del mueble. Va en placa revestida.',
  },
  oculto: {
    nombre: 'Contra la pared',
    que: 'La punta queda contra una pared y no se ve. Va en placa blanca.',
  },
  sin_lateral: {
    nombre: 'Sin panel',
    que: 'No lleva panel: se resuelve con el fondo. No se corta ninguna placa.',
  },
}

/** Los dos estados de una unión. §6.4: la línea entre cuerpos ES el panel. */
export const ESTADO_DE_UNION: Record<Union, { nombre: string; que: string }> = {
  doble: {
    nombre: 'Dos paneles',
    que: 'Dos cajas independientes, cada una con su lateral. Es lo habitual.',
  },
  compartida: {
    nombre: 'Un panel compartido',
    que: 'Las dos secciones comparten el mismo lateral: es una caja sola dividida, no dos cajas pegadas. Lleva un panel menos y ocupa 1,8 cm menos de pared.',
  },
}

/**
 * Cómo se nombra la línea de la barra para quien no la ve.
 *
 * La línea es un dibujo de 4 u 8 px: sin esto, el botón no tiene ningún nombre.
 */
export const ETIQUETA_DE_UNION: Record<Union, string> = {
  doble: 'El panel del medio: dos paneles',
  compartida: 'El panel del medio: un panel compartido',
}

/** Cómo se nombra la punta en la barra, donde es un dibujo de 8 px. */
export function etiquetaDeExtremo(lado: LadoDelTramo, estado: Extremo): string {
  return `${NOMBRE_DE_LADO[lado]}: ${ESTADO_DE_EXTREMO[estado].nombre.toLowerCase()}`
}

/** Lo que se lee en la fila de una unión, que está entre dos secciones. */
export function tituloDeUnion(indice: number): string {
  return `Entre la ${indice + 1} y la ${indice + 2}`
}

// ─────────────────────────────────────────────────────────────────────────────
// Las hojas de la unión y del extremo
//
// Las dos muestran lo mismo: cada opción con su precio y con la diferencia
// contra la que está puesta. Eso es lo que le permite a Fernando decidir, y sin
// eso ESPECIFICACION 5.3 —"esto es lo que le permite al cliente abaratar el
// mueble sin perder el aspecto"— es una frase que no se puede aprovechar.
// ─────────────────────────────────────────────────────────────────────────────

export const AHORA = 'Ahora'
export const IGUAL_PRECIO = 'Igual precio'
export const SIN_PRECIO = 'Sin precio'

/**
 * La diferencia de precio de una opción contra la que está puesta.
 *
 * Con signo, siempre: `−$68.200` y `+$168.025` se leen en un vistazo y
 * `$68.200 menos` no. Cuando la diferencia es cero no se escribe `$0`, que
 * parecería un precio: se dice que cuesta lo mismo, que es lo que significa.
 *
 * Cero pasa seguido y no es un defecto: las placas se cobran de a media, así que
 * ahorrar un panel puede no bajar de media placa y no mover un peso.
 */
export function diferenciaDePrecio(diferencia: number | null): string {
  if (diferencia === null) return SIN_PRECIO
  if (diferencia === 0) return IGUAL_PRECIO
  return `${diferencia < 0 ? '−' : '+'}$${formatearPesos(Math.abs(diferencia))}`
}

const NOMBRE_DE_MATERIAL: Record<Material, string> = {
  blanca: 'blanca',
  revestida: 'revestida',
  fondo: 'de fondo',
}

const CUANTAS = ['cero', 'una', 'dos', 'tres', 'cuatro', 'cinco', 'seis']

/**
 * Una cantidad de placas, dicha como se dice.
 *
 * Se compran de a media (ESPECIFICACION 5.4), así que `0,5` es "media placa" y
 * `1,5` es "una placa y media". De seis para arriba en dígitos, que es donde la
 * palabra estorba más de lo que ayuda.
 */
export function enPlacas(cantidad: number): string {
  const enteras = Math.floor(cantidad)
  const conMedia = cantidad - enteras >= 0.5

  if (enteras === 0) return conMedia ? 'media placa' : 'ninguna placa'

  const numero = enteras < CUANTAS.length ? CUANTAS[enteras] : String(enteras)
  const sustantivo = enteras === 1 ? 'placa' : 'placas'
  return conMedia ? `${numero} ${sustantivo} y media` : `${numero} ${sustantivo}`
}

/**
 * Qué placas se compran de más o de menos, dicho en una frase.
 *
 * "media placa blanca menos", "una placa revestida más". Es la causa de la
 * diferencia de precio, no un adorno: el precio marginal de un panel no es el
 * panel, es el escalón de media placa que cruza o que no cruza.
 */
export function cambioDePlacas(cambios: { material: Material; placas: number }[]): string {
  const partes = cambios.map(
    (c) =>
      `${enPlacas(Math.abs(c.placas))} ${NOMBRE_DE_MATERIAL[c.material]} ${c.placas < 0 ? 'menos' : 'más'}`,
  )
  if (partes.length === 0) return ''
  if (partes.length === 1) return partes[0]
  return `${partes.slice(0, -1).join(', ')} y ${partes[partes.length - 1]}`
}

/**
 * Lo que se lee debajo de una opción: cuánto cambia el precio y, cuando hace
 * falta, POR QUÉ.
 *
 * El "por qué" no es opcional cuando **la diferencia va en contra del
 * material**: la opción que usa la placa cara sale más barata, o la que usa
 * menos placa sale más cara. Pasa de verdad —en la cocina en L de QTH la punta
 * revestida sale 127.875 menos que la blanca— y mostrado como un número pelado
 * se lee como *"la revestida es más barata"*, que es un consejo malo en la mano
 * de Fernando delante de un cliente. Lo que pasa en realidad es que ese lateral,
 * sacado de la pila blanca, la hace caer por debajo de un escalón de media
 * placa. Eso es lo que hay que decir. Ver DEUDA-MOTOR 20.
 *
 * Cuando la diferencia va A FAVOR del material, el número solo alcanza: nadie
 * necesita que le expliquen por qué sacar un panel sale más barato.
 */
export function textoDeDiferencia(opcion: {
  diferencia: number | null
  placasQueCambian: { material: Material; placas: number }[]
  enContraDelMaterial: boolean
}): string {
  const numero = diferenciaDePrecio(opcion.diferencia)
  if (!opcion.enContraDelMaterial) return numero

  const causa = cambioDePlacas(opcion.placasQueCambian)
  return causa ? `${numero} porque se compra ${causa}` : numero
}

/** El total de una opción, o el guion cuando no se puede calcular. */
export function totalDeOpcion(total: number | null): string {
  return total === null ? '—' : `$${formatearPesos(total)}`
}

export const TITULO_HOJA_UNION = 'El panel del medio'
export const TITULO_HOJA_EXTREMO = 'La punta del mueble'

/**
 * De qué se está hablando, arriba de las opciones de una unión.
 *
 * §6.4 dice que la línea entre dos cuerpos ES el panel, literalmente. Vale la
 * pena decirlo con palabras también: es la idea que hace que la pantalla se
 * entienda, y no se deduce sola de mirar dos rayas.
 */
export function encabezadoDeUnion(indice: number): string {
  return `El panel que va entre la sección ${indice + 1} y la ${indice + 2}. Podés poner uno para cada una o compartir el mismo.`
}

/** De qué se está hablando, arriba de las opciones de un extremo. */
export function encabezadoDeExtremo(lado: LadoDelTramo): string {
  const punta = lado === 'izq' ? 'izquierda' : 'derecha'
  return `El panel de la punta ${punta} del mueble. Lo que cambia es de qué placa sale, y si hace falta.`
}

// ─────────────────────────────────────────────────────────────────────────────
// El pie de las hojas
//
// Estas dos hojas NO son una forma de abaratar el mueble, y el texto no puede
// sugerir que lo sean. Medidas cuarenta combinaciones, la mayoría da diferencia
// cero: las placas se compran de a media (ESPECIFICACION 5.4), media placa son
// 25.162 cm² y un lateral de 56 × 74 son 4.144, así que un panel solo casi nunca
// mueve el escalón.
//
// La palanca grande del precio es el acabado exterior, que se elige en
// Terminaciones. Acá se decide **cómo se arma la caja** y **qué se ve**, y el
// precio es la consecuencia. Prometer un ahorro que nueve de cada diez veces no
// aparece es la forma más rápida de que Fernando deje de mirar el número.
// ─────────────────────────────────────────────────────────────────────────────

/** De qué se trata la decisión de la unión, más allá del precio. */
export const MOTIVO_DE_LA_UNION =
  'Es una decisión de cómo se arma la caja, no de precio: muchas veces el número no cambia.'

/** De qué se trata la decisión del extremo. */
export const MOTIVO_DEL_EXTREMO =
  'Es una decisión de qué se ve, no de precio: muchas veces el número no cambia. Lo que lo mueve de verdad es el acabado de afuera, que se elige en Terminaciones.'

/**
 * Por qué todas las opciones cuestan lo mismo, cuando cuestan lo mismo.
 *
 * Sin esta línea, dos o tres precios idénticos hacen parecer que la app no
 * calculó nada. Con ella dicen algo cierto: que el escalón de media placa no se
 * movió.
 *
 * Devuelve null cuando sí hay diferencia, que es cuando el número habla solo.
 */
export function notaDeIgualPrecio(opciones: { diferencia: number | null }[]): string | null {
  if (opciones.length < 2) return null
  if (!opciones.every((o) => o.diferencia === 0)) return null

  const cuantas = opciones.length === 2 ? 'Las dos' : 'Las tres'
  return `${cuantas} cuestan lo mismo: este panel solo no llega a mover media placa, que es como se compran.`
}

/**
 * Por qué "a la vista" y "contra la pared" pueden costar igual.
 *
 * ESPECIFICACION 5.3: el material sale de `visible && exterior revestido`. Con
 * el exterior blanco, las dos salen de la misma placa y la diferencia de precio
 * es exactamente cero — no por redondeo, sino porque son lo mismo.
 */
export const EXTERIOR_BLANCO =
  'Este mueble es blanco por fuera, así que a la vista y contra la pared salen de la misma placa.'

/**
 * Lo que va al pie de la hoja de la unión: primero de qué se trata, después lo
 * que haya que aclarar de los números.
 */
export function pieDeLaUnion(opciones: { diferencia: number | null }[]): string[] {
  return [MOTIVO_DE_LA_UNION, notaDeIgualPrecio(opciones)].filter((l): l is string => l !== null)
}

/**
 * Lo mismo para el extremo, con la aclaración del exterior blanco cuando toca.
 *
 * Con el exterior blanco la nota de igual precio sobra: la razón por la que dos
 * de las tres cuestan lo mismo no es el escalón, es que son la misma placa.
 */
export function pieDelExtremo(
  opciones: { diferencia: number | null }[],
  exteriorRevestido: boolean,
): string[] {
  const lineas = [MOTIVO_DEL_EXTREMO]
  if (!exteriorRevestido) lineas.push(EXTERIOR_BLANCO)
  else {
    const nota = notaDeIgualPrecio(opciones)
    if (nota) lineas.push(nota)
  }
  return lineas
}

/**
 * Cuanto tiempo queda a la vista lo que se movio el total.
 *
 * Tres segundos: lo suficiente para que Fernando termine el gesto y levante la
 * vista, y poco para que no quede colgado de una decision vieja mientras toca
 * la siguiente. No sale de ningun lado, es una eleccion nuestra.
 */
export const SEGUNDOS_DEL_MOVIMIENTO = 3000
