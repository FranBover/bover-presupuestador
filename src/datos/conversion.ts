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
  const exteriorRevestido = exterior ? !exterior.esBlanco : true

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

  // ───────────────────────────────────────────────────────────────────────────
  // El zocalo se guarda, se va a imprimir, y no esta en la cuenta.
  //
  // llevaZocalo y alturaZocalo estan en MuebleGuardado y Fernando los va a poder
  // marcar en la pantalla de terminaciones, pero cotizarMueble no cotiza el
  // zocalo por ningun lado: ni como linea de precio ni como pieza del plan de
  // corte. Un mueble con zocalo sale mas barato de lo que cuesta, en silencio.
  //
  // Fernando ya contesto las dos preguntas que faltaban: lo corta de la misma
  // placa y corre solo por el frente. O sea que no es una linea de precio: es
  // una Pieza de anchoOcupado x alturaZocalo que entra al plan de corte y
  // cambia el conteo de placas. Eso es trabajo de motor y va aparte, apenas
  // cierre el hito 3 y antes de la calibracion del hito 6: calibrar el conteo
  // contra el cuaderno sin el zocalo seria calibrar contra un despiece
  // incompleto. Esta en DEUDA-MOTOR 16.
  //
  // Mientras tanto el aviso corta la perdida silenciosa: sale del mismo
  // mecanismo que el acabado interior que no se cobra, que es exactamente el
  // mismo problema.
  // ───────────────────────────────────────────────────────────────────────────
  if (guardado.llevaZocalo) {
    avisos.push({
      codigo: 'zocalo_no_se_cobra',
      gravedad: 'aviso',
      mensaje: `El mueble "${guardado.nombre}" lleva zócalo y el zócalo no se está cobrando: sale de la misma placa y todavía no entra en el plan de corte, así que las placas están contadas de menos.`,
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
