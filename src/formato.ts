/**
 * Los dos ayudantes de texto que usan todas las pantallas.
 *
 * Vivian en `pantallas/precios/`, que fue la primera que los necesito. Con la
 * pantalla 1 quedo una importacion cruzada entre pantallas; con la 2, cuatro.
 * Una pantalla importando de otra es una dependencia que no deberia existir:
 * mañana se borra la de precios y se lleva puestas a las demas.
 *
 * Van sueltos en `src/` y no en `src/datos/` ni en un componente porque no son
 * ni datos ni interfaz: son funciones puras de dar forma a un texto. Lo que
 * es de una pantalla sola —`DIAS_PARA_VENCER`, `estaVencido`— se queda donde
 * esta: eso es una regla de precios, no formato.
 */

/**
 * 93000 -> "93.000". A la argentina, que es como los lee el.
 *
 * Agrupado a mano en vez de toLocaleString para que no dependa de que datos de
 * idioma tenga el dispositivo: el mismo numero se ve igual en todos lados.
 */
export function formatearPesos(n: number): string {
  const entero = Math.round(Math.abs(n))
  const conPuntos = entero.toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.')
  return n < 0 ? `-${conPuntos}` : conPuntos
}

/** "1 cambio" / "3 cambios". */
export function contar(n: number, singular: string, plural: string): string {
  return `${n} ${n === 1 ? singular : plural}`
}

// ─────────────────────────────────────────────────────────────────────────────
// Las medidas escritas
//
// Nacieron en la pantalla 3, que fue la primera en tener campos de medida. La
// pantalla 4 edita el ancho de un cuerpo con las mismas dos reglas, y una
// pantalla importando de otra es la dependencia que ya se saco dos veces, con
// `contar` y con `Campo`. Son puras y son formato, asi que van aca.
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Lo que hay escrito en un campo de medida, en centimetros.
 *
 * Devuelve null si no hay un numero, y NUNCA un negativo: un alto de -74 no es
 * un mueble, es un campo a medio escribir con un signo colado.
 *
 * Se redondea a enteros. CLAUDE.md pide centimetros enteros donde se pueda, y
 * ninguna medida del cuaderno tiene decimales: los unicos decimales del dominio
 * son los espesores, que son constantes y no se escriben acá.
 */
export function interpretarMedida(texto: string): number | null {
  const limpio = texto.replace(/[^\d,.]/g, '').trim()
  if (limpio === '') return null
  // Coma o punto, los dos como decimal: en un teclado numerico de iPhone salen
  // los dos y Fernando no tiene por que saber cual espera la app.
  const valor = Number(limpio.replace(',', '.'))
  if (!Number.isFinite(valor)) return null
  return Math.round(valor)
}

/** El texto de un campo de medida a partir de un numero guardado. */
export function textoDeMedida(valor: number | null): string {
  return valor === null || valor === 0 ? '' : String(valor)
}
