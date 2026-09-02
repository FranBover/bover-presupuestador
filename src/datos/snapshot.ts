import {
  consumoPlacas,
  contarHerrajes,
  cotizarMueble,
  descripcionMueble,
  piezasDeMueble,
  MARGEN_VARIOS,
  MULTIPLICADOR_MANO_OBRA,
  RECARGO_50_50,
  RECARGO_BANCARIZADO,
  RECARGO_TARJETA,
  type ListaPrecios,
} from '../motor/motor.ts'
import { aMuebleDelMotor, codigoRevestidaDe } from './conversion.ts'
import type { Acabado, MuebleGuardado, Presupuesto, SnapshotCalculo, SnapshotMueble } from './tipos.ts'

// Congela la cotizacion de un presupuesto al emitirlo (ESPECIFICACION 4.2, 8;
// DEUDA-MOTOR "Huecos de los documentos"). Pura: recibe datos y devuelve el
// snapshot, no toca la base -eso lo hace repositorios.ts, que es quien la
// llama desde emitirPresupuesto-. Vive suelta de totales.ts porque ese archivo
// calcula UN numero en vivo; esto arma el documento entero que despues no se
// vuelve a recalcular.

function snapshotDeMueble(
  guardado: MuebleGuardado,
  lista: ListaPrecios,
  acabados: Acabado[],
): SnapshotMueble {
  const { mueble } = aMuebleDelMotor(guardado, acabados)
  const cotizacion = cotizarMueble(mueble, lista, {
    codigoRevestida: codigoRevestidaDe(guardado, acabados),
  })
  return {
    muebleId: guardado.id,
    nombre: guardado.nombre,
    descripcion: guardado.descripcion ?? descripcionMueble(mueble),
    cotizacion,
    consumo: consumoPlacas(piezasDeMueble(mueble)),
    herrajes: contarHerrajes(mueble),
  }
}

const sumar = (numeros: number[]) => numeros.reduce((a, b) => a + b, 0)

/**
 * Arma el `SnapshotCalculo` del presupuesto en este instante: por cada
 * mueble, la cotizacion, el consumo de placas, los herrajes y la descripcion
 * -editada o generada-; mas los totales del presupuesto entero y las
 * constantes vigentes. Es lo que despues lee el PDF en vez de recalcular, para
 * que un cambio de precios, de multiplicador o de acabado posterior no
 * reescriba en silencio un presupuesto que ya se mando.
 */
export function construirSnapshot(
  presupuesto: Pick<Presupuesto, 'muebles' | 'totalCobrado'>,
  lista: ListaPrecios,
  acabados: Acabado[],
  generadoEn: string = new Date().toISOString(),
): SnapshotCalculo {
  const muebles = presupuesto.muebles.map((m) => snapshotDeMueble(m, lista, acabados))

  const subtotalMateriales = sumar(muebles.map((m) => m.cotizacion.subtotalMateriales))
  const varios = sumar(muebles.map((m) => m.cotizacion.varios))
  const totalMateriales = sumar(muebles.map((m) => m.cotizacion.totalMateriales))
  const efectivo = Math.round(sumar(muebles.map((m) => m.cotizacion.efectivo)))

  // Lo que realmente se cobra: lo que Fernando redondeo, o si no toco nada, la
  // suma de arriba. Bancarizado, tarjeta y el 50 y 50 salen de ESE numero y no
  // del efectivo sin redondear -mismo criterio que resumen/logica.ts
  // (cadenaDesde) y el PDF de Particular-, porque es el numero que Fernando
  // efectivamente decidio mostrarle al cliente al mandar el presupuesto.
  //
  // Se redondea a entero en cada escalon -no se reusa cotizarDesdeLineas, que
  // deja los tres numeros con decimales para que la pantalla los formatee al
  // vuelo- porque esto es lo que queda escrito: "precios en pesos, sin
  // decimales" (CLAUDE.md) aplica mas todavia a un numero que no se vuelve a
  // tocar. Tarjeta sale de bancarizado YA redondeado, igual que la pantalla
  // de Resumen (ver Resumen.test.tsx, "elegir una sugerencia...").
  const montoElegido = presupuesto.totalCobrado ?? efectivo
  const mitadYMitad = Math.round(montoElegido * (1 + RECARGO_50_50))
  const bancarizado = Math.round(montoElegido * (1 + RECARGO_BANCARIZADO))
  const tarjeta = Math.round(bancarizado * (1 + RECARGO_TARJETA))

  return {
    generadoEn,
    listaPreciosId: lista.id,
    muebles,
    subtotalMateriales,
    varios,
    totalMateriales,
    efectivo,
    mitadYMitad,
    bancarizado,
    tarjeta,
    totalCobrado: presupuesto.totalCobrado,
    constantes: {
      margenVarios: MARGEN_VARIOS,
      multiplicadorManoObra: MULTIPLICADOR_MANO_OBRA,
      recargoMitadYMitad: RECARGO_50_50,
      recargoBancarizado: RECARGO_BANCARIZADO,
      recargoTarjeta: RECARGO_TARJETA,
    },
  }
}
