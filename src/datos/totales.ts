import {
  cotizarMueble,
  PiezaQueNoEntra,
  PrecioFaltante,
  type Cotizacion,
  type ListaPrecios,
} from '../motor/motor.ts'
import { aMuebleDelMotor, codigoRevestidaDe, type AvisoConversion } from './conversion.ts'
import type {
  Acabado,
  FallaDeCalculo,
  ListaPreciosGuardada,
  MuebleGuardado,
  Presupuesto,
} from './tipos.ts'

// El total de un presupuesto. Puro: recibe el presupuesto, la lista y el
// catalogo de acabados, y devuelve un numero.
//
// Vive aca y no en repositorios.ts porque lo necesitan los dos lados: el
// repositorio al guardar un presupuesto, y listasPrecios.ts al recalcular los
// borradores cuando se guarda una version nueva. Si viviera en cualquiera de
// los dos, los dos archivos se importarian entre si.

/**
 * El total en efectivo del presupuesto entero.
 *
 * Se cotiza mueble por mueble y se suma, no se juntan todos los materiales en
 * una sola cadena. Tiene que ser asi porque el multiplicador de mano de obra es
 * editable POR MUEBLE (ESPECIFICACION 5.6): con una sola cadena no habria donde
 * aplicar dos multiplicadores distintos.
 */
export function calcularTotalEfectivo(
  presupuesto: Presupuesto,
  lista: ListaPrecios,
  acabados: Acabado[],
): { total: number; avisos: AvisoConversion[] } {
  let total = 0
  const avisos: AvisoConversion[] = []

  for (const guardado of presupuesto.muebles) {
    const { mueble, avisos: suyos } = aMuebleDelMotor(guardado, acabados)
    avisos.push(...suyos)
    total += cotizarMueble(mueble, lista, {
      codigoRevestida: codigoRevestidaDe(guardado, acabados),
    }).efectivo
  }

  return { total: Math.round(total), avisos }
}

/** La fila guardada, vista como la lista que entiende el motor. */
export function comoListaDelMotor(fila: ListaPreciosGuardada): ListaPrecios {
  return { id: fila.id, vigenteDesde: fila.vigenteDesde, items: fila.items }
}

export type Intento =
  { ok: true; total: number; avisos: AvisoConversion[] } | { ok: false; falla: FallaDeCalculo }

/**
 * El mismo calculo, pero devolviendo el motivo en vez de tirar.
 *
 * Todo lo que escribe un presupuesto pasa por aca, y ninguno de esos caminos
 * puede romperse porque un mueble no se pueda cotizar: guardar tiene que
 * guardar lo que Fernando escribio, y actualizar los precios no puede quedar
 * bloqueado por un presupuesto roto. Lo que NO puede pasar es que la falla sea
 * silenciosa, y por eso el motivo sale tipado y se guarda.
 */
export function intentarTotalEfectivo(
  presupuesto: Presupuesto,
  lista: ListaPrecios,
  acabados: Acabado[],
  ahora: string = new Date().toISOString(),
): Intento {
  try {
    const { total, avisos } = calcularTotalEfectivo(presupuesto, lista, acabados)
    return { ok: true, total, avisos }
  } catch (error) {
    return { ok: false, falla: comoFalla(error, ahora) }
  }
}

export type IntentoDeMueble =
  { ok: true; cotizacion: Cotizacion } | { ok: false; falla: FallaDeCalculo }

/**
 * `cotizarMueble` para UN mueble del presupuesto, con el motivo en vez de
 * tirar.
 *
 * La pantalla de resumen (4.2) necesita el desglose de CADA mueble por
 * separado —líneas, subtotal, multiplicador propio— y no solo la suma que da
 * `calcularTotalEfectivo`. Que un mueble no se pueda cotizar no puede tirar
 * abajo la sección de los demás: se guarda el motivo, igual que
 * `intentarTotalEfectivo`, y esta función reusa la misma `comoFalla` para no
 * traducir el error dos veces.
 */
export function intentarCotizarMueble(
  guardado: MuebleGuardado,
  lista: ListaPrecios,
  acabados: Acabado[],
  ahora: string = new Date().toISOString(),
): IntentoDeMueble {
  try {
    const { mueble } = aMuebleDelMotor(guardado, acabados)
    const cotizacion = cotizarMueble(mueble, lista, {
      codigoRevestida: codigoRevestidaDe(guardado, acabados),
    })
    return { ok: true, cotizacion }
  } catch (error) {
    return { ok: false, falla: comoFalla(error, ahora) }
  }
}

function comoFalla(error: unknown, ocurrioEn: string): FallaDeCalculo {
  if (error instanceof PrecioFaltante) {
    // El unico motivo que la interfaz sabe adonde llevar: a la pantalla 9.
    return {
      motivo: 'falta_precio',
      codigoItem: error.codigo,
      detalle: error.message,
      ocurrioEn,
    }
  }

  // Una pieza que no sale de la placa. Se distingue con instanceof —no
  // leyendole el mensaje— pero el motivo sigue siendo `otro`, y es a proposito:
  // `motivo` existe para decidir ADONDE llevarlo, y esto no se arregla en
  // ninguna otra pantalla. Se arregla en el mueble, partiendo la seccion, o sea
  // donde ya esta parado. El `detalle` lleva el mensaje del motor con las dos
  // medidas y que hacer, que es lo unico que hace falta mostrar.
  if (error instanceof PiezaQueNoEntra) {
    return { motivo: 'otro', detalle: error.message, ocurrioEn }
  }
  return {
    motivo: 'otro',
    detalle: error instanceof Error ? error.message : String(error),
    ocurrioEn,
  }
}
