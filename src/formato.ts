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
