import { formatearPesos } from '../../formato.ts'
import type { MuebleGuardado } from '../../datos/tipos.ts'

// Los textos de la pantalla 8. Regla de DECISIONES-TECNICAS 0: si un texto
// lleva una cantidad adentro, se arma en una funcion pura y se testea entero.

export const TITULO = 'Resumen'

export const ETIQUETAS = {
  descripcion: 'Descripción',
  multiplicador: 'Multiplicador de mano de obra',
  modoCliente: 'Modo cliente',
  redondeo: 'Efectivo',
  sinRedondear: 'Sin redondear',
  efectivo: 'Efectivo',
  bancarizado: 'Bancarizado',
  tarjeta: 'Tarjeta en cuotas',
  totalEnEfectivo: 'Total en efectivo',
} as const

export const COLUMNAS_DE_MATERIALES = {
  item: 'Material',
  cantidad: 'Cant.',
  precioUnitario: 'Precio unit.',
  subtotal: 'Subtotal',
} as const

/**
 * Nombre/descripción corta del mueble: lo que ya lo identifica en el resto
 * del flujo. `mueble.nombre` es el mismo título que sale en el PDF
 * (ESPECIFICACION 8) y por defecto es el del arquetipo elegido en la
 * pantalla 3; al lado va el alto y la profundidad, la misma medida que
 * muestra la tarjeta de esa pantalla.
 */
export function identificadorDeMueble(
  mueble: Pick<MuebleGuardado, 'nombre' | 'alto' | 'profundidad'>,
): string {
  const nombre = mueble.nombre.trim() || 'Módulo'
  return `${nombre} · ${mueble.alto} × ${mueble.profundidad} cm`
}

/**
 * El aviso de que el redondeo quedó desactualizado.
 *
 * Mismo patrón que "los precios cambiaron" de la pantalla 1
 * (`preciosMovidos`): dice de cuánto a cuánto, porque "el redondeo cambió" a
 * secas no distingue mil pesos de cien mil. No lo pisa en silencio: informa y
 * deja que Fernando decida si vuelve a redondear.
 */
export function avisoDeRedondeoDesactualizado(basadoEn: number, ahora: number): string {
  return `El redondeo quedó desactualizado · la cuenta pasó de $${formatearPesos(basadoEn)} a $${formatearPesos(ahora)}`
}

/** Botón de cada sugerencia de redondeo: el número, formateado. */
export function textoDeSugerencia(monto: number): string {
  return `$${formatearPesos(monto)}`
}

/**
 * El efectivo de UN mueble, debajo de su desglose.
 *
 * Sin esto no se puede ver a simple vista que cambiar el multiplicador de un
 * mueble movió justo a ESE mueble: el único número visible sería el total del
 * presupuesto entero.
 */
export function efectivoDeMueble(monto: number): string {
  return `Efectivo de este mueble: $${formatearPesos(monto)}`
}

export const SIN_MUEBLES = 'Todavía no hay muebles cargados en este presupuesto.'

export const AYUDA_MULTIPLICADOR =
  'Multiplica el total de materiales. Cambiarlo mueve el total de este mueble y, con él, el del presupuesto entero.'

export const AYUDA_REDONDEO =
  'Bancarizado y tarjeta se calculan a partir de este número, redondeado o no.'

// ─────────────────────────────────────────────────────────────────────────────
// El botón de compartir (tareas 4.3 y 4.4)
//
// Un solo botón: genera la variación de PDF que corresponde al tipo de
// cliente y la comparte con navigator.share (ESPECIFICACION 7.4). La
// congelación del presupuesto (estado 'enviado' + snapshot) pasa antes, en
// silencio: es lo que hace que compartirlo de nuevo mande siempre los mismos
// números.
// ─────────────────────────────────────────────────────────────────────────────

export const PDF = {
  boton: 'Compartir',
  generando: 'Generando…',
  errorGenerico: 'No se pudo generar el PDF.',
} as const

/**
 * El aviso de que el presupuesto ya se compartió: los números de las secciones
 * de arriba pueden seguir moviéndose si Fernando edita algo, pero el PDF que
 * ya salió no cambia, porque lee del snapshot y no de acá.
 */
export function avisoDeEnviado(fecha: string): string {
  return `Presupuesto enviado el ${fecha}. El PDF ya compartido no cambia aunque seguí editando.`
}

// ─────────────────────────────────────────────────────────────────────────────
// La salida de la pantalla
//
// Hasta ahora esta pantalla no tenia ninguna: se llegaba y no habia adonde
// seguir salvo "Compartir". Mismo motivo que resolvio la trampa de la
// pantalla 4 en el hito 5 (DECISIONES-TECNICAS §7), pero acá con tres
// caminos en vez de dos: el presupuesto puede tener mas de un mueble.
// ─────────────────────────────────────────────────────────────────────────────

export const VOLVER_AL_INICIO = 'Volver al inicio'
export const AGREGAR_OTRO_MUEBLE = 'Agregar otro mueble'

/**
 * Con un solo mueble dice "editar" a secas: hay un solo lugar adonde ir. Con
 * mas de uno aclara que cualquiera de las secciones de arriba tambien lleva a
 * SU pantalla 4 -son la lista-, porque el boton solo puede llevar a una.
 */
export function textoDeEditarMuebles(cuantos: number): string {
  return cuantos > 1 ? 'Editar el primer mueble' : 'Editar el mueble'
}
