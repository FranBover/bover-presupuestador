// Los tipos que se guardan. Salen de ESPECIFICACION 4.2, 4.4 y 4.5.
//
// Esta capa importa del motor; el motor nunca importa de aca. El motor es puro
// y no accede a datos, y esa regla de CLAUDE.md no se toca.

import type { Cotizacion, ConsumoPlacas, Herrajes, ItemPrecio, Tramo } from '../motor/motor.ts'

export type { ItemPrecio }

export type TipoCliente = 'particular' | 'empresa'

export interface Cliente {
  id: string
  nombre: string
  telefono?: string
  direccion?: string
  tipo: TipoCliente
  razonSocial?: string
  cuit?: string
  creadoEn: string
}

export type Arquetipo = 'placard' | 'bajo_mesada' | 'alacena' | 'comoda' | 'cajonera' | 'estanteria'

/**
 * Hacia qué lado dobla el rincón, en un mueble de dos tramos.
 *
 * Puramente visual: no mueve ningún precio ni ningún corte, así que el motor
 * no la conoce (CLAUDE.md, el motor es puro). La usa la vista 3D para dibujar
 * la L hacia el lado que corresponde —`planta` en superpuestas/planta.ts:
 * "derecha" es el espejo del conjunto— y solo tiene sentido cuando
 * `tramos.length > 1`.
 */
export type OrientacionEsquina = 'izquierda' | 'derecha'

/**
 * El tramo como lo guarda la aplicacion: el del motor mas el ancho de la pared.
 *
 * `anchoEspacio` estaba en el mueble (ESPECIFICACION 4.2) y estaba mal. Un
 * mueble en esquina tiene DOS paredes con dos anchos distintos, y la pantalla 4
 * muestra cuanto se ocupo del ancho disponible y cuanto falta, que es una
 * cuenta por tramo. Con un ancho por mueble, ese contador no se puede escribir
 * para la cocina en L, que es el caso mas comun del cuaderno.
 *
 * Vive aca y no en el `Tramo` del motor porque el motor no lo usa para nada:
 * calcula el ancho OCUPADO —`anchoOcupado`— y el de la pared es un dato de la
 * aplicacion. Meterselo al motor seria empezar a mezclar la aplicacion adentro,
 * que es justo lo que DECISIONES-TECNICAS 5 evita con el puente entre `Mueble`
 * y `MuebleGuardado`. Un `TramoGuardado` es un `Tramo` valido, asi que la
 * conversion sigue pasando los tramos tal cual, sin traducir nada.
 *
 * Entro sin migracion, igual que `totalEfectivo`: es un campo sin indexar, y
 * `stores()` de Dexie declara indices, no la forma de los objetos.
 */
export interface TramoGuardado extends Tramo {
  /** Ancho de la pared disponible para este tramo, no el ocupado. */
  anchoEspacio: number
}

// El mueble como lo guarda la aplicacion. No es el Mueble del motor: este tiene
// id, arquetipo, los anchos de pared y los acabados por codigo, y el del motor
// tiene exteriorRevestido. La unificacion de esos dos modelos esta abierta y es
// de la tarea 2.2; ver DECISIONES-TECNICAS 5.
export interface MuebleGuardado {
  id: string
  nombre: string
  arquetipo: Arquetipo
  alto: number
  profundidad: number
  /**
   * La profundidad del segundo brazo, solo en esquina (`tramos.length > 1`).
   * Un esquinero real puede tener dos paredes de profundidad distinta -un
   * brazo de 60 cm y otro de 57, por ejemplo-, y `profundidad` sola no
   * alcanza para representarlo. Si no viene, `aMuebleDelMotor` usa
   * `profundidad` tambien para el segundo tramo, que es el comportamiento de
   * siempre.
   */
  profundidadBrazo2?: number
  tramos: TramoGuardado[]
  acabadoInterior: string
  acabadoExterior: string
  cierreSuavePuertas: boolean
  cierreSuaveCajones: boolean
  llevaManijas: boolean
  tipoManija?: string
  llevaZocalo: boolean
  alturaZocalo?: number
  multiplicadorManoObra: number
  /**
   * Solo con `tramos.length > 1`, es decir, en esquina. Ver `OrientacionEsquina`.
   * `undefined` fuera de esquina, y también en muebles en esquina creados
   * antes de que este campo existiera —la pantalla 3 y la vista 3D lo tratan
   * como "derecha" cuando falta.
   */
  orientacionEsquina?: OrientacionEsquina
  /**
   * La descripción larga, editada a mano en la pantalla de resumen.
   *
   * `descripcionMueble(mueble)` (motor.ts) genera el valor inicial, pero
   * ESPECIFICACION 8 la quiere editable para el PDF. Mientras este campo no
   * esté, la pantalla sigue mostrando la generada; en cuanto Fernando la
   * toca, queda esto y no se vuelve a generar — así una reapertura trae lo
   * que él escribió, no lo que el motor volvería a armar.
   */
  descripcion?: string
  /**
   * La vista 3D capturada, como PNG en base64 (`data:image/png;base64,...`).
   * ESPECIFICACION del hito 5: "Captura del canvas a PNG para meter en el
   * PDF". Vive acá y no en el `SnapshotCalculo` congelado —a diferencia de
   * `descripcion`, esta va al PDF sin pasar por el snapshot— por el mismo
   * motivo que las medidas y los nombres de acabado (DECISIONES-TECNICAS
   * §6, "Al cerrar la tarea 4.3"): no es un número que el motor pueda
   * mover, así que congelarlo no suma nada. Se pisa cada vez que Fernando
   * toca "Adjuntar al PDF" en la vista 3D.
   */
  capturaVista3D?: string
}

/**
 * Por que el motor no pudo cotizar el presupuesto.
 *
 * Se guarda en el presupuesto, no se tira ni se loguea: un presupuesto que no
 * se puede calcular se queda con el total de antes, que ya no corresponde a
 * ningun precio real. Si eso no se dice, Fernando abre un numero inventado.
 *
 * `motivo` esta separado de `detalle` porque la interfaz decide con el primero
 * —falta un precio se arregla en la pantalla 9, y ahi hay que llevarlo— y el
 * segundo es para entender lo que no previmos.
 */
export interface FallaDeCalculo {
  motivo: 'falta_precio' | 'otro'
  /** El codigo del item que la lista no tiene, cuando el motivo es ese. */
  codigoItem?: string
  /** El mensaje del motor, tal cual vino. */
  detalle: string
  /** Cuando fallo. Sirve para saber si es de recien o quedo de hace meses. */
  ocurrioEn: string
}

export type EstadoPresupuesto = 'borrador' | 'enviado' | 'aceptado' | 'rechazado'

// Solo un borrador se recalcula con la lista vigente. Enviado, aceptado y
// rechazado quedan congelados con la lista que usaron.
export const ESTADOS_CONGELADOS: readonly EstadoPresupuesto[] = ['enviado', 'aceptado', 'rechazado']

export function estaCongelado(estado: EstadoPresupuesto): boolean {
  return ESTADOS_CONGELADOS.includes(estado)
}

/** Un requisito que el presupuesto todavia no cumple. */
export type Requisito = 'cliente' | 'muebles'

export interface Falta {
  requisito: Requisito
  /** Como se lo nombra adentro de una frase: "no se puede sin el cliente". */
  texto: string
}

/**
 * Que le falta al presupuesto para poder dejar de ser borrador.
 *
 * Pura y en plural: si manana aparece otro requisito, entra aca y la interfaz
 * no cambia. Vacio significa que puede emitirse.
 *
 * El ORDEN importa y no es alfabetico: es el del flujo de ESPECIFICACION 6,
 * cliente y despues muebles. Lo primero que falta es adonde hay que llevarlo,
 * y de eso vive `dondeQuedo` en rutas.ts. La misma funcion dice que falta y
 * adonde seguir; si se ordenara distinto, tocar una fila llevaria a una
 * pantalla que todavia no puede completarse.
 */
export function faltaParaEmitir(presupuesto: Presupuesto): Falta[] {
  const falta: Falta[] = []
  if (!presupuesto.clienteId) falta.push({ requisito: 'cliente', texto: 'el cliente' })
  // Un presupuesto sin muebles no es un presupuesto: no tiene que cotizar. El
  // total sale en cero y emitirlo seria mandarle al cliente una hoja vacia.
  if (presupuesto.muebles.length === 0) falta.push({ requisito: 'muebles', texto: 'los muebles' })
  return falta
}

// Lo que hay que congelar al emitir para poder reproducir el presupuesto meses
// despues sin recalcular nada. Es el hueco que DEUDA-MOTOR tenia fichado:
// Presupuesto lo referenciaba y no estaba definido en ningun lado.
//
// La regla para decidir que entra: si un cambio posterior en otra tabla o en
// una constante del motor podria mover el numero, el numero va guardado.
export interface SnapshotMueble {
  muebleId: string
  nombre: string
  /** El texto del PDF. ESPECIFICACION 8 lo quiere editable, asi que se guarda. */
  descripcion: string
  cotizacion: Cotizacion
  consumo: ConsumoPlacas[]
  herrajes: Herrajes
}

export interface SnapshotCalculo {
  generadoEn: string
  /** La version de lista con la que se calculo. Redundante con
   *  Presupuesto.listaPreciosId a proposito: el snapshot tiene que poder
   *  leerse solo. */
  listaPreciosId: string
  muebles: SnapshotMueble[]

  subtotalMateriales: number
  varios: number
  totalMateriales: number
  efectivo: number
  mitadYMitad: number
  bancarizado: number
  tarjeta: number

  /** Lo que Fernando decidio cobrar. Criterio comercial, no redondeo, asi que
   *  no se puede recalcular: si no se guarda, se pierde. */
  totalCobrado?: number

  /** Las constantes vigentes al congelar. Si manana cambia el IVA o el
   *  multiplicador por defecto, un presupuesto viejo tiene que seguir
   *  explicandose con los numeros con los que se hizo. */
  constantes: {
    margenVarios: number
    multiplicadorManoObra: number
    recargoMitadYMitad: number
    recargoBancarizado: number
    recargoTarjeta: number
  }
}

export interface Presupuesto {
  id: string
  /**
   * Nulo mientras es borrador, obligatorio para dejar de serlo.
   *
   * Es el mismo patron que listaPreciosId y sale de ESPECIFICACION 6.2: solo el
   * nombre del cliente es obligatorio, y no tener sus datos en ese momento no
   * puede frenar a Fernando. Un presupuesto sin cliente es trabajo empezado, no
   * un error: se muestra en la lista diciendo que le falta el cliente.
   */
  clienteId: string | null
  fecha: string
  estado: EstadoPresupuesto
  /** Con que version de la lista se calculo por ultima vez. Se congela cuando
   *  el presupuesto deja de ser borrador. */
  listaPreciosId: string
  muebles: MuebleGuardado[]
  diasEntrega: number
  diasValidez: number
  notas?: string
  snapshot?: SnapshotCalculo
  version: number
  /** Suma del efectivo de todos los muebles, recalculada al guardar.
   *
   *  La pantalla 1 lista nombre, fecha, total y estado. Recalcular el total de
   *  cada presupuesto cada vez que se pinta la lista es correr el motor entero
   *  N veces por scroll, con el plan de corte adentro.
   *
   *  Es un campo sin indexar, asi que entro sin migracion: stores() de Dexie
   *  declara indices y no la forma de los objetos. Ver el comentario de db.ts. */
  totalEfectivo: number
  /** El total que Fernando vio la ultima vez, cuando los precios se movieron
   *  abajo del presupuesto.
   *
   *  Lo escribe `guardarVersion` al recalcular los borradores, y se limpia al
   *  abrir el presupuesto: para entonces ya lo vio. Mientras esta, la fila de
   *  la pantalla 1 puede decir de cuanto a cuanto, que es la unica forma de que
   *  el aviso informe algo.
   *
   *  Si los precios se mueven dos veces seguidas sin que lo abra, se conserva
   *  el PRIMERO: lo que importa es el numero que el vio, no el intermedio que
   *  nunca existio para el. */
  totalAnterior?: number
  /** Por que el ultimo recalculo no se pudo hacer.
   *
   *  Mientras esta, `totalEfectivo` es el de antes y `listaPreciosId` sigue
   *  apuntando a la lista con la que se calculo, que puede no ser la vigente:
   *  las dos cosas son ciertas y por eso no se tocan. Se limpia sola en cuanto
   *  el calculo vuelve a funcionar. */
  fallaDeCalculo?: FallaDeCalculo
  /**
   * Lo que Fernando decidió cobrar: el campo de redondeo de la pantalla de
   * resumen (ESPECIFICACION 6.8, 5.6). Arranca en la suma de los efectivos de
   * cada mueble y es editable a mano — puede quedar igual a esa suma o más
   * abajo, nunca por arriba (ESPECIFICACION 5.6: "Fernando resigna dinero
   * según el caso"). Es el mismo campo que `SnapshotCalculo.totalCobrado`
   * congela al emitir: criterio comercial, no se recalcula solo, y si no se
   * guarda se pierde.
   */
  totalCobrado?: number
  /**
   * La suma de los efectivos en el momento en que se guardó `totalCobrado`.
   *
   * Sirve para detectar cuando el redondeo quedó desactualizado: si el
   * efectivo en vivo ya no coincide con este número —cambió un multiplicador,
   * se actualizaron los precios— hay que avisar, no pisar `totalCobrado` en
   * silencio ni dejarlo mostrando un número que ya no corresponde a la cuenta
   * de abajo (mismo patrón que `totalAnterior`).
   */
  totalCobradoBasadoEn?: number
}

// ESPECIFICACION 4.4. La fila es la lista entera, no un diff contra la
// anterior: son trece items y unas pocas actualizaciones por ano, asi que
// guardar todo cuesta unos kilobytes y reproducir un presupuesto viejo es leer
// una fila.
export interface ListaPreciosGuardada {
  id: string
  /** Numero de version. La vigente es la de mayor numero: no hay puntero a la
   *  vigente en ningun lado, porque es un dato que se puede desincronizar y
   *  que ya se puede deducir. */
  version: number
  vigenteDesde: string
  /** De donde salio esta version. Es lo que hace navegable el historial. */
  nota: string
  items: Record<string, ItemPrecio>
}

// ESPECIFICACION 4.5.
export interface Acabado {
  id: string
  nombre: string
  colorHex: string
  texturaUrl?: string
  /** Apunta a un item de la lista de precios. */
  codigoPrecio: string
  /** Si es true, la veta no importa y la pieza puede rotar en el plan de corte. */
  esBlanco: boolean
  /** Que tan seguro es codigoPrecio. Mientras no sepamos a que gama pertenece
   *  cada acabado es una suposicion, y CLAUDE.md pide que eso se vea en el
   *  dato y no solo en un comentario. */
  confianzaPrecio: 'confirmado' | 'inferido' | 'pendiente'
  /** De donde salio el acabado. */
  origen: string
}
