import type { FallaDeCalculo } from './datos/tipos.ts'

/**
 * Los ayudantes de texto que usan todas las pantallas.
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

/**
 * Lo que se tipea en un campo de pesos, de vuelta a numero. Devuelve null si
 * no se entiende.
 *
 * Se interpreta a la argentina: el punto separa miles y la coma decimales. Los
 * precios van en pesos enteros (CLAUDE.md), asi que los decimales se
 * redondean.
 *
 * Nacio en `pantallas/precios/logica.ts`, que fue la primera pantalla que la
 * necesito. La pantalla de resumen necesita la misma lectura para el campo de
 * redondeo, y dos pantallas leyendo pesos con reglas distintas es exactamente
 * el problema que este archivo existe para evitar.
 */
export function interpretarPesos(texto: string): number | null {
  const limpio = texto.replace(/[^\d.,-]/g, '').trim()
  if (limpio === '' || limpio === '-') return null

  const negativo = limpio.startsWith('-')
  const sinSigno = limpio.replace(/-/g, '')
  // Punto = miles, coma = decimales.
  const normalizado = sinSigno.replace(/\./g, '').replace(',', '.')
  const valor = Number(normalizado)
  if (!Number.isFinite(valor)) return null

  return Math.round(negativo ? -valor : valor)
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

/**
 * Una fecha ISO (`YYYY-MM-DD`) mas una cantidad de dias, tambien ISO.
 *
 * Nace con el PDF de cliente Empresa (ESPECIFICACION 8): a diferencia del
 * Particular, que muestra la validez en dias, el Empresa la muestra como
 * fecha concreta. `T00:00:00` fija la hora local: sin eso, `new Date('2026-08-31')`
 * se interpreta en UTC y en el huso horario de Argentina cae un dia antes.
 */
export function fechaMasDias(fechaIso: string, dias: number): string {
  const fecha = new Date(`${fechaIso}T00:00:00`)
  fecha.setDate(fecha.getDate() + dias)
  return fecha.toISOString().slice(0, 10)
}

// ─────────────────────────────────────────────────────────────────────────────
// Cuando el total no se puede calcular
//
// Nacio en la pantalla 1 con la tarea 3.1. La pantalla 4 muestra el total en
// vivo y necesita decir exactamente lo mismo cuando el calculo falla; escribir
// otro texto seria que la app diga dos cosas distintas del mismo hecho.
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Lo que se dice en la fila de un presupuesto que el motor no pudo cotizar.
 *
 * Pesa mas que "los precios cambiaron" y lo tapa: ahi el numero es viejo, aca
 * no corresponde a ningun precio real, y eso es mas urgente. Por eso el titulo
 * dice que el total NO ES el del presupuesto, en vez de explicar el error: lo
 * que Fernando necesita saber es que no puede confiar en ese numero.
 *
 * La accion es lo unico que cambia segun el motivo, porque es lo unico que
 * cambia para el: si falta un precio, hay algo que hacer y la fila lo lleva
 * ahi. Si es otra cosa, no hay ninguna pantalla que lo arregle y prometerle una
 * seria mentirle.
 */
export function avisoDeFalla(falla: FallaDeCalculo | undefined): {
  titulo: string
  accion: string
} | null {
  if (!falla) return null
  return {
    titulo: 'No se puede calcular.',
    accion:
      falla.motivo === 'falta_precio'
        ? 'Falta cargar un precio en la lista'
        : 'El total es el de la última vez que se pudo',
  }
}
