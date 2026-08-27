import { cotizarMueble, type ListaPrecios } from '../motor/motor.ts'
import { aMuebleDelMotor, codigoRevestidaDe, type AvisoConversion } from './conversion.ts'
import type { Acabado, ListaPreciosGuardada, Presupuesto } from './tipos.ts'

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
