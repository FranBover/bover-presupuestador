import { aMuebleDelMotor } from '../../datos/conversion.ts'
import { cotizarDesdeLineas, descripcionMueble, type Cotizacion } from '../../motor/motor.ts'
import {
  comoListaDelMotor,
  intentarCotizarMueble,
  type IntentoDeMueble,
} from '../../datos/totales.ts'
import type {
  Acabado,
  FallaDeCalculo,
  ListaPreciosGuardada,
  MuebleGuardado,
  Presupuesto,
} from '../../datos/tipos.ts'
import type { MueblePdf } from '../../pdf/datos.ts'
import { identificadorDeMueble } from './textos.ts'

// La logica pura de la pantalla 8. Nada de React y nada de base: recibe datos
// y devuelve datos, igual que el resto de las pantallas.

// ─────────────────────────────────────────────────────────────────────────────
// Cotizar cada mueble por separado
//
// calcularTotalEfectivo (datos/totales.ts) suma el efectivo de todos los
// muebles, pero esta pantalla necesita el desglose de CADA UNO: sus lineas,
// su multiplicador propio. Que un mueble no se pueda cotizar no puede tirar
// abajo la seccion de los demas, asi que se usa intentarCotizarMueble, que
// devuelve el motivo en vez de tirar.
// ─────────────────────────────────────────────────────────────────────────────

export interface CotizacionDeMueble {
  muebleId: string
  intento: IntentoDeMueble
}

export function cotizarCadaMueble(
  muebles: MuebleGuardado[],
  lista: ListaPreciosGuardada,
  acabados: Acabado[],
): CotizacionDeMueble[] {
  const delMotor = comoListaDelMotor(lista)
  return muebles.map((mueble) => ({
    muebleId: mueble.id,
    intento: intentarCotizarMueble(mueble, delMotor, acabados),
  }))
}

/**
 * `efectivoSinRedondear`: la suma de los efectivos de todos los muebles.
 *
 * null si falta alguno: sin poder cotizar un mueble no hay un total completo
 * del que partir, y mostrar una suma parcial seria mentir sobre cuanto sale
 * el presupuesto entero.
 */
export function efectivoSinRedondear(cotizaciones: CotizacionDeMueble[]): number | null {
  let total = 0
  for (const { intento } of cotizaciones) {
    if (!intento.ok) return null
    total += intento.cotizacion.efectivo
  }
  return Math.round(total)
}

/**
 * La falla del primer mueble que no se pudo cotizar, si hay alguno.
 *
 * Es lo que explica por que `efectivoSinRedondear` dio null: la franja fija
 * de arriba usa `avisoDeFalla` con esto, igual que el resto de las pantallas.
 */
export function primeraFalla(cotizaciones: CotizacionDeMueble[]): FallaDeCalculo | undefined {
  for (const { intento } of cotizaciones) {
    if (!intento.ok) return intento.falla
  }
  return undefined
}

// ─────────────────────────────────────────────────────────────────────────────
// Bancarizado y tarjeta a partir de un monto ya elegido
//
// No es el efectivo de UN mueble: es el campo de redondeo del presupuesto
// entero, que puede no coincidir con ningun efectivo real. cotizarDesdeLineas
// ya hace exactamente esta cuenta -bancarizado = efectivo x 1,21, tarjeta =
// bancarizado x 1,20- asi que se la reusa con un solo renglon sintetico y
// multiplicador 1, en vez de escribir los porcentajes de nuevo: los 21 % y
// 20 % son del motor y viven una sola vez, en dominio.ts, que esta pantalla
// no toca ni reimporta directo.
// ─────────────────────────────────────────────────────────────────────────────

export interface Cadena {
  bancarizado: number
  tarjeta: number
}

export function cadenaDesde(monto: number): Cadena {
  const { bancarizado, tarjeta } = cotizarDesdeLineas(
    [{ codigo: '_redondeo', cantidad: 1, precioUnitario: monto, subtotal: monto }],
    0,
    1,
  )
  return { bancarizado, tarjeta }
}

/** El monto del que salen los tres totales: lo que Fernando eligio, o si
 *  todavia no toco nada, la suma en vivo. */
export function valorElegido(
  totalCobrado: number | undefined,
  efectivo: number | null,
): number | null {
  return totalCobrado ?? efectivo
}

// ─────────────────────────────────────────────────────────────────────────────
// El redondeo desactualizado
//
// Si Fernando ya eligio un numero a mano y algo aguas arriba lo deja
// desactualizado -un multiplicador que cambio, un recalculo de precios- hay
// que avisar y no pisarlo en silencio. La comparacion es contra la suma EN
// VIVO, no contra el totalEfectivo persistido: tiene que reaccionar con la
// misma tecla que mueve el total, igual que en cuerpos y en terminaciones.
// ─────────────────────────────────────────────────────────────────────────────

export function redondeoDesactualizado(
  presupuesto: Pick<Presupuesto, 'totalCobrado' | 'totalCobradoBasadoEn'>,
  efectivo: number | null,
): boolean {
  if (presupuesto.totalCobrado === undefined) return false
  if (efectivo === null) return false
  return presupuesto.totalCobradoBasadoEn !== efectivo
}

// ─────────────────────────────────────────────────────────────────────────────
// Editar un mueble: descripcion y multiplicador
// ─────────────────────────────────────────────────────────────────────────────

export function conDescripcion(
  muebles: MuebleGuardado[],
  muebleId: string,
  texto: string,
): MuebleGuardado[] {
  return muebles.map((m) => (m.id === muebleId ? { ...m, descripcion: texto } : m))
}

/**
 * El multiplicador que se tipea, a numero. A diferencia de interpretarMedida
 * NO redondea a entero -2,5 es un multiplicador valido de verdad- y rechaza
 * cero y negativos: un multiplicador de cero cotiza el mueble gratis.
 */
export function interpretarMultiplicador(texto: string): number | null {
  // El signo se conserva hasta el final a proposito: si se descartara con el
  // resto de lo que no es digito, "-1" se leeria como 1 en vez de rechazarse.
  const limpio = texto.replace(/[^\d.,-]/g, '').trim()
  if (limpio === '' || limpio === '-') return null
  const valor = Number(limpio.replace(',', '.'))
  if (!Number.isFinite(valor) || valor <= 0) return null
  return valor
}

/** Lo que hay TIPEADO en el campo de multiplicador de un mueble. */
export interface MultiplicadorEscrito {
  muebleId: string
  texto: string
}

/**
 * Los muebles despues de escribir el multiplicador de UNO de ellos, y lo que
 * queda en el campo. Mismo patron que alEscribirAlturaZocalo en
 * terminaciones/logica.ts: un campo vacio o a medio borrar no es un numero
 * valido y no toca el multiplicador guardado, pero el campo tiene que seguir
 * mostrando lo que se tipeo.
 */
export function alEscribirMultiplicador(
  muebles: MuebleGuardado[],
  muebleId: string,
  texto: string,
): { muebles: MuebleGuardado[]; escrito: MultiplicadorEscrito } {
  const valor = interpretarMultiplicador(texto)
  const conElValor =
    valor === null
      ? muebles
      : muebles.map((m) => (m.id === muebleId ? { ...m, multiplicadorManoObra: valor } : m))
  return { muebles: conElValor, escrito: { muebleId, texto } }
}

/** El texto que va en el campo de multiplicador de un mueble. */
export function textoDeMultiplicador(
  muebles: MuebleGuardado[],
  muebleId: string,
  escrito: MultiplicadorEscrito | null,
): string {
  if (escrito !== null && escrito.muebleId === muebleId) return escrito.texto
  const mueble = muebles.find((m) => m.id === muebleId)
  return mueble ? String(mueble.multiplicadorManoObra) : ''
}

// ─────────────────────────────────────────────────────────────────────────────
// Los datos de cada mueble para el PDF (ESPECIFICACION 8, tarea 4.3)
//
// El PDF no importa un MuebleGuardado entero: solo lo que se imprime. Armarlo
// aca, en logica pura, en vez de en Resumen.tsx, es lo mismo que ya hace
// SeccionDeMueble para la descripcion generada -aMuebleDelMotor +
// descripcionMueble-, asi que no se duplica esa cuenta.
// ─────────────────────────────────────────────────────────────────────────────

/** El nombre de un acabado por su id, o un guion si no esta en el catalogo. */
function nombreDeAcabado(acabados: Acabado[], id: string): string {
  return acabados.find((a) => a.id === id)?.nombre ?? '—'
}

export function datosMuebleParaPdf(mueble: MuebleGuardado, acabados: Acabado[]): MueblePdf {
  const descripcionGenerada = descripcionMueble(aMuebleDelMotor(mueble, acabados).mueble)
  return {
    identificador: identificadorDeMueble(mueble),
    descripcion: mueble.descripcion ?? descripcionGenerada,
    acabadoInterior: nombreDeAcabado(acabados, mueble.acabadoInterior),
    acabadoExterior: nombreDeAcabado(acabados, mueble.acabadoExterior),
  }
}

export type { Cotizacion }
