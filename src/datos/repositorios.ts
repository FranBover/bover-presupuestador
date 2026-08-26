import { cotizarMueble, type ListaPrecios } from '../motor/motor.ts'
import {
  aMuebleDelMotor,
  aMueblesDelMotor,
  codigoRevestidaDe,
  type AvisoConversion,
} from './conversion.ts'
import { nuevoId, type BaseBover } from './db.ts'
import { listaVigente } from './listasPrecios.ts'
import { contiene } from './texto.ts'
import {
  estaCongelado,
  faltaParaEmitir,
  type Acabado,
  type Cliente,
  type EstadoPresupuesto,
  type ListaPreciosGuardada,
  type Presupuesto,
} from './tipos.ts'

// ─────────────────────────────────────────────────────────────────────────────
// Clientes
// ─────────────────────────────────────────────────────────────────────────────

export async function crearCliente(
  db: BaseBover,
  datos: Omit<Cliente, 'id' | 'creadoEn'> & { creadoEn?: string },
): Promise<Cliente> {
  const cliente: Cliente = {
    id: nuevoId(),
    creadoEn: datos.creadoEn ?? new Date().toISOString(),
    ...datos,
  }
  await db.clientes.add(cliente)
  return cliente
}

export async function obtenerCliente(db: BaseBover, id: string): Promise<Cliente | undefined> {
  return db.clientes.get(id)
}

export async function listarClientes(db: BaseBover): Promise<Cliente[]> {
  return db.clientes.orderBy('nombre').toArray()
}

export async function guardarCliente(db: BaseBover, cliente: Cliente): Promise<void> {
  await db.clientes.put(cliente)
}

/**
 * Borra un cliente. Se niega si tiene presupuestos: borrarlo los dejaria
 * huerfanos y la pantalla 1 no podria ni mostrar su nombre. Si hay que borrar
 * de verdad, primero se borran los presupuestos.
 */
export async function borrarCliente(db: BaseBover, id: string): Promise<void> {
  const cuantos = await db.presupuestos.where('clienteId').equals(id).count()
  if (cuantos > 0) {
    throw new Error(
      `El cliente tiene ${cuantos} presupuesto${cuantos === 1 ? '' : 's'}. Borralos primero.`,
    )
  }
  await db.clientes.delete(id)
}

// ─────────────────────────────────────────────────────────────────────────────
// Presupuestos
// ─────────────────────────────────────────────────────────────────────────────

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

function comoListaDelMotor(fila: ListaPreciosGuardada): ListaPrecios {
  return { id: fila.id, vigenteDesde: fila.vigenteDesde, items: fila.items }
}

/** La lista con la que corresponde calcular este presupuesto. */
async function listaAUsar(
  db: BaseBover,
  presupuesto: Presupuesto,
): Promise<ListaPreciosGuardada | undefined> {
  // Congelado: la suya, la que uso cuando se emitio. Borrador: la vigente.
  // La regla de que estados estan congelados vive en tipos.ts y no se escribe
  // de nuevo aca.
  if (estaCongelado(presupuesto.estado)) return db.listasPrecios.get(presupuesto.listaPreciosId)
  return listaVigente(db)
}

export async function crearPresupuesto(
  db: BaseBover,
  clienteId: string | null = null,
  extra: Partial<Presupuesto> = {},
): Promise<Presupuesto> {
  const vigente = await listaVigente(db)
  if (!vigente) throw new Error('No hay lista de precios: falta sembrar la base')

  const presupuesto: Presupuesto = {
    id: nuevoId(),
    clienteId,
    fecha: new Date().toISOString().slice(0, 10),
    estado: 'borrador',
    listaPreciosId: vigente.id,
    muebles: [],
    diasEntrega: 25,
    diasValidez: 5,
    version: 1,
    totalEfectivo: 0,
    ...extra,
  }
  await db.presupuestos.add(presupuesto)
  return presupuesto
}

export async function obtenerPresupuesto(
  db: BaseBover,
  id: string,
): Promise<Presupuesto | undefined> {
  return db.presupuestos.get(id)
}

/**
 * Guarda y recalcula totalEfectivo. Un borrador se recalcula con la lista
 * vigente y se queda con ella; uno congelado, con la suya y sin tocarla.
 */
export async function guardarPresupuesto(
  db: BaseBover,
  presupuesto: Presupuesto,
): Promise<{ presupuesto: Presupuesto; avisos: AvisoConversion[] }> {
  // Un borrador puede no tener cliente. Dejar de ser borrador, no: sin cliente
  // no hay a quien emitirle. La regla vive en tipos.ts y no se escribe de nuevo.
  const falta = faltaParaEmitir(presupuesto)
  if (presupuesto.estado !== 'borrador' && falta.length > 0) {
    throw new Error(`No se puede pasar de borrador sin ${falta.join(' ni ')}.`)
  }

  const [lista, acabados] = await Promise.all([listaAUsar(db, presupuesto), db.acabados.toArray()])

  let guardado = presupuesto
  let avisos: AvisoConversion[] = []

  if (lista) {
    const { total, avisos: suyos } = calcularTotalEfectivo(
      presupuesto,
      comoListaDelMotor(lista),
      acabados,
    )
    avisos = suyos
    guardado = {
      ...presupuesto,
      listaPreciosId: lista.id,
      totalEfectivo: total,
    }
  }

  await db.presupuestos.put(guardado)
  return { presupuesto: guardado, avisos }
}

export async function borrarPresupuesto(db: BaseBover, id: string): Promise<void> {
  await db.presupuestos.delete(id)
}

// ─────────────────────────────────────────────────────────────────────────────
// La pantalla 1
// ─────────────────────────────────────────────────────────────────────────────

/** Lo que la pantalla 1 lista: nombre, fecha, total y estado. */
export interface ResumenPresupuesto {
  id: string
  clienteId: string | null
  clienteNombre: string | null
  fecha: string
  estado: EstadoPresupuesto
  totalEfectivo: number
}

async function aResumenes(db: BaseBover, presupuestos: Presupuesto[]) {
  // Solo los clientes que aparecen, no la tabla entera.
  const ids = [...new Set(presupuestos.map((p) => p.clienteId).filter((id) => id !== null))]
  const clientes = await db.clientes.bulkGet(ids)
  const nombres = new Map(clientes.filter((c) => !!c).map((c) => [c.id, c.nombre]))

  return presupuestos
    .slice()
    .sort((a, b) => b.fecha.localeCompare(a.fecha))
    .map((p): ResumenPresupuesto => ({
      id: p.id,
      clienteId: p.clienteId,
      // null cuando todavia no tiene cliente. Que se muestra lo decide la
      // pantalla, no el repositorio.
      clienteNombre: p.clienteId ? (nombres.get(p.clienteId) ?? null) : null,
      fecha: p.fecha,
      estado: p.estado,
      totalEfectivo: p.totalEfectivo,
    }))
}

export async function listarPresupuestos(
  db: BaseBover,
  limite?: number,
): Promise<ResumenPresupuesto[]> {
  const todos = await db.presupuestos.orderBy('fecha').reverse().toArray()
  const recortados = limite === undefined ? todos : todos.slice(0, limite)
  return aResumenes(db, recortados)
}

/**
 * Buscador de la pantalla 1: por nombre de CLIENTE, no de presupuesto.
 *
 * Filtra en memoria a proposito. Fernando va a tener unos doscientos clientes
 * despues de un ano: recorrerlos es medio milisegundo, y permite buscar por
 * cualquier parte del nombre, sin tildes y sin distinguir mayusculas. Con un
 * indice de prefijo, "norma" no encontraria "Milla Norma", y para que ademas
 * ignorara mayusculas y tildes habria que guardar un campo normalizado al lado
 * y mantenerlo sincronizado.
 *
 * Si alguna vez hay tantos clientes que se note, se revisa.
 */
export async function buscarPresupuestosPorCliente(
  db: BaseBover,
  texto: string,
): Promise<ResumenPresupuesto[]> {
  const busqueda = texto.trim()
  if (!busqueda) return listarPresupuestos(db)

  const clientes = await db.clientes.toArray()
  const idsCliente = clientes.filter((c) => contiene(c.nombre, busqueda)).map((c) => c.id)
  if (idsCliente.length === 0) return []

  // Un presupuesto sin cliente no tiene con que matchear, asi que no entra en
  // una busqueda por nombre. Que no queden invisibles lo resuelve la pantalla,
  // que dice cuantos quedaron afuera.
  const presupuestos = await db.presupuestos.where('clienteId').anyOf(idsCliente).toArray()
  return aResumenes(db, presupuestos)
}

// ─────────────────────────────────────────────────────────────────────────────
// Abrir un presupuesto
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Lo que pasó al abrir un borrador cuyos precios se habían movido.
 *
 * La interfaz lo muestra en el hito 3. Acá solo tiene que quedar disponible.
 */
export interface AvisoRecalculo {
  presupuestoId: string
  listaAnterior: string
  listaNueva: string
  totalAnterior: number
  totalNuevo: number
}

/**
 * Abre un presupuesto, recalculándolo si hace falta.
 *
 * Un borrador se recalcula con la lista vigente y se queda con ella. La
 * decisión está tomada: un borrador no es una promesa, y cotizar por debajo del
 * costo es peor que un número que se mueve.
 *
 * La condición con la que se tomó esa decisión era que se avise, así que cuando
 * el recálculo pasa se devuelve el aviso con el total anterior y el nuevo.
 *
 * Un presupuesto que ya no es borrador no se recalcula ni se toca.
 */
export async function abrirPresupuesto(
  db: BaseBover,
  id: string,
): Promise<
  { presupuesto: Presupuesto; aviso?: AvisoRecalculo; avisos: AvisoConversion[] } | undefined
> {
  const presupuesto = await db.presupuestos.get(id)
  if (!presupuesto) return undefined

  // Los avisos de conversion se calculan siempre, haya recalculo o no. Que el
  // acabado interior no se cobre no depende de los precios: es permanente, y si
  // solo saliera cuando la lista se movio, un presupuesto con la lista al dia
  // no avisaria nunca. Es puro y no escribe nada.
  const acabados = await db.acabados.toArray()
  const { avisos } = aMueblesDelMotor(presupuesto.muebles, acabados)

  // Congelado: ni se recalcula ni se toca. La regla de que estados lo estan
  // vive en tipos.ts y no se escribe de nuevo aca.
  if (estaCongelado(presupuesto.estado)) return { presupuesto, avisos }

  const vigente = await listaVigente(db)
  if (!vigente || presupuesto.listaPreciosId === vigente.id) {
    return { presupuesto, avisos }
  }

  const listaAnterior = presupuesto.listaPreciosId
  const totalAnterior = presupuesto.totalEfectivo

  const { presupuesto: recalculado } = await guardarPresupuesto(db, presupuesto)

  return {
    presupuesto: recalculado,
    avisos,
    aviso: {
      presupuestoId: recalculado.id,
      listaAnterior,
      listaNueva: recalculado.listaPreciosId,
      totalAnterior,
      totalNuevo: recalculado.totalEfectivo,
    },
  }
}
