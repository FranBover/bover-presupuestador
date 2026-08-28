import type { Gravedad, Mueble } from '../motor/motor.ts'
import type { Acabado, MuebleGuardado } from './tipos.ts'

// El puente entre el mueble que se guarda y el que entiende el motor.
//
// Funciones puras: reciben el catalogo de acabados como parametro en vez de ir
// a buscarlo a la base. Asi se testean sin tocar IndexedDB y la regla queda en
// un solo lugar.

export interface AvisoConversion {
  codigo: string
  gravedad: Gravedad
  mensaje: string
  muebleId: string
}

export interface Conversion {
  mueble: Mueble
  avisos: AvisoConversion[]
}

// ─────────────────────────────────────────────────────────────────────────────
// El acabado interior no llega al calculo, y conviene decirlo en voz alta.
//
// El motor elige el material con `visible && exteriorRevestido`, asi que todo lo
// oculto se cobra como placa blanca, siempre. El acabado interior se guarda, se
// muestra y se imprime, pero no mueve el precio. Si Fernando alguna vez hace el
// interior de un color, el motor lo cobraria como blanco y el presupuesto
// saldria por debajo del costo.
//
// La regla del motor NO se toca. El interior blanco es la base del modelo:
// ANALISIS-CUADERNO 5 lo llama la base de toda la logica de visible contra
// oculto, y es lo que le permite al cliente abaratar el mueble sin perder el
// aspecto. Cambiar algo verificado por un caso que todavia no vimos seria
// cambiar un hecho por una hipotesis.
//
// Lo que si: que falle fuerte en vez de en silencio. Si el acabado interior no
// es blanco, sale un aviso. Quien decide que hacer con el es la interfaz, igual
// que con validarMueble.
//
// El aviso vive aca y no dentro de validarMueble porque el motor no conoce los
// acabados y no los tiene que conocer.
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Si el exterior del mueble va en placa revestida.
 *
 * Sale de `aMuebleDelMotor` para no escribir la regla dos veces, incluida la
 * parte importante: sin acabado conocido se asume revestida, que es la opcion
 * cara. Lo necesita la pantalla 4 para poder explicar por que un extremo a la
 * vista y uno contra la pared pueden costar exactamente lo mismo: con el
 * exterior blanco salen los dos de la misma placa (ESPECIFICACION 5.3), y sin
 * decirlo la pantalla parece rota.
 */
export function exteriorEsRevestido(guardado: MuebleGuardado, acabados: Acabado[]): boolean {
  const exterior = acabados.find((a) => a.id === guardado.acabadoExterior)
  return exterior ? !exterior.esBlanco : true
}

export function aMuebleDelMotor(guardado: MuebleGuardado, acabados: Acabado[]): Conversion {
  const avisos: AvisoConversion[] = []
  const porId = new Map(acabados.map((a) => [a.id, a]))

  const exterior = porId.get(guardado.acabadoExterior)
  if (!exterior) {
    avisos.push({
      codigo: 'acabado_exterior_desconocido',
      gravedad: 'error',
      mensaje: `El mueble "${guardado.nombre}" tiene un acabado exterior que no esta en el catalogo. Se cobra como placa revestida, que es la opcion cara: mejor pasarse de mas que cotizar por debajo del costo.`,
      muebleId: guardado.id,
    })
  }

  // Sin acabado exterior conocido se asume revestida. Es la opcion cara a
  // proposito: equivocarse de mas es un presupuesto que se discute, y de menos
  // es un mueble que se hace perdiendo plata.
  const exteriorRevestido = exteriorEsRevestido(guardado, acabados)

  const interior = porId.get(guardado.acabadoInterior)
  if (!interior) {
    avisos.push({
      codigo: 'acabado_interior_desconocido',
      gravedad: 'aviso',
      mensaje: `El mueble "${guardado.nombre}" tiene un acabado interior que no esta en el catalogo.`,
      muebleId: guardado.id,
    })
  } else if (!interior.esBlanco) {
    avisos.push({
      codigo: 'acabado_interior_no_se_cobra',
      gravedad: 'aviso',
      mensaje: `El interior del mueble "${guardado.nombre}" es ${interior.nombre}, pero todo lo que queda oculto se cobra como placa blanca. Ese acabado no se esta cobrando.`,
      muebleId: guardado.id,
    })
  }

  const mueble: Mueble = {
    nombre: guardado.nombre,
    alto: guardado.alto,
    profundidad: guardado.profundidad,
    tramos: guardado.tramos,
    exteriorRevestido,
    cierreSuavePuertas: guardado.cierreSuavePuertas,
    cierreSuaveCajones: guardado.cierreSuaveCajones,
    llevaManijas: guardado.llevaManijas,
    multiplicadorManoObra: guardado.multiplicadorManoObra,
    // El zocalo ya no es un aviso de perdida silenciosa: desde M1 es una pieza
    // del despiece, entra al plan de corte y cambia el conteo de placas.
    // DEUDA-MOTOR 16. `alturaZocalo` puede no estar; el motor pone la suya.
    llevaZocalo: guardado.llevaZocalo,
    alturaZocalo: guardado.alturaZocalo,
  }

  return { mueble, avisos }
}

export function aMueblesDelMotor(
  guardados: MuebleGuardado[],
  acabados: Acabado[],
): { muebles: Mueble[]; avisos: AvisoConversion[] } {
  const convertidos = guardados.map((g) => aMuebleDelMotor(g, acabados))
  return {
    muebles: convertidos.map((c) => c.mueble),
    avisos: convertidos.flatMap((c) => c.avisos),
  }
}

/**
 * El codigo de precio de placa revestida que corresponde al acabado exterior.
 * Es lo que hay que pasarle a cotizarMueble como opciones.codigoRevestida para
 * que la gama del acabado llegue al precio.
 */
export function codigoRevestidaDe(
  guardado: MuebleGuardado,
  acabados: Acabado[],
): string | undefined {
  const exterior = acabados.find((a) => a.id === guardado.acabadoExterior)
  if (!exterior || exterior.esBlanco) return undefined
  return exterior.codigoPrecio
}
