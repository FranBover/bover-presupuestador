import type { Gravedad, Mueble } from '../motor/motor.ts'
import type { Acabado, MuebleGuardado, OrientacionEsquina } from './tipos.ts'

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

/**
 * La profundidad de cada tramo del mueble guardado.
 *
 * El tramo[0] tiene la del mueble; el tramo[1] —la pared 2 de una esquina—
 * tiene `profundidadBrazo2` si esta cargada, y si no la misma: es lo mas
 * comun y el comportamiento de siempre para los muebles que no son en L.
 *
 * Es la UNICA fuente: `TramoGuardado.profundidad` tambien se persiste, pero
 * los muebles en esquina guardados antes de la Mision L no lo tienen —queda
 * `undefined` o `0` en la fila real— y leerlo de ahi es lo que mostraba
 * "Profundidad pared 1: 0 cm" en la pantalla 4. El motor y la pantalla leen
 * de aca, asi que nunca se contradicen.
 */
export function profundidadDelTramo(
  guardado: Pick<MuebleGuardado, 'profundidad' | 'profundidadBrazo2'>,
  indiceTramo: number,
): number {
  if (indiceTramo === 0) return guardado.profundidad
  return guardado.profundidadBrazo2 || guardado.profundidad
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

  // La profundidad es del tramo, no del mueble (Mision L), y sale de
  // `profundidadDelTramo`: la misma regla que usa la pantalla 4 para mostrarla.
  const tramos = guardado.tramos.map((tramo, i) => ({
    ...tramo,
    profundidad: profundidadDelTramo(guardado, i),
  }))

  const mueble: Mueble = {
    nombre: guardado.nombre,
    arquetipo: guardado.arquetipo,
    alto: guardado.alto,
    profundidad: guardado.profundidad,
    tramos,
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

// ─────────────────────────────────────────────────────────────────────────────
// El giro del segundo tramo, para la vista 3D
//
// ESPECIFICACION 10 decidio no construir una herramienta de dibujo para la
// pantalla 4 -dos barras planas alcanzan-, y por eso el motor nunca supo de
// geometria real: cada tramo arranca en su propio x=0 y `piezasDeMueble` los
// concatena sin ningun offset entre ellos (motor.ts). La vista 3D si necesita
// esa geometria para no dibujar el mueble en L como una linea recta, y
// agregarsela al motor violaria la regla de CLAUDE.md -el motor es puro, y
// esto no mueve ningun precio ni ningun corte-, asi que el angulo se calcula
// aca, en el puente, y lo aplica quien de verdad tiene los objetos:
// Escena3D.tsx.
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Cuanto gira el segundo tramo de un mueble en esquina, en radianes, para que
 * la vista 3D arme una L de verdad.
 *
 * Los dos tramos arrancan en el mismo vertice -el cuerpo esquinero, que solo
 * vive en el primero (mueble/logica.ts, `tramosDeEsquina`)-, asi que alcanza
 * con un giro de 90 grados sin ninguna traslacion: el primer tramo sigue
 * extendiendose en +X sin tocarse, y el segundo gira sobre ese mismo origen
 * hacia el lado que corresponda.
 *
 * "Izquierda" y "derecha" no tienen una definicion geometrica unica -no hay
 * ningun plano de la casa del lado de aca-, asi que es una convencion y no una
 * medida: lo que importa es que las dos opciones sean consistentes y opuestas
 * entre si, no cual es "la" izquierda de verdad. Fernando prueba una, mira la
 * vista 3D, y si el rincon dobla para el lado que no es, toca la otra.
 *
 * Sin orientacion elegida —muebles en esquina de antes de este campo— gira
 * "derecha": el mismo default que usa la pantalla 3 al releer el formulario.
 */
export function anguloDelSegundoTramo(orientacion: OrientacionEsquina | undefined): number {
  const signo = orientacion === 'izquierda' ? -1 : 1
  return signo * (Math.PI / 2)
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
