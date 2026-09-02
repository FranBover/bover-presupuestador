import { aMueblesDelMotor, type AvisoConversion } from './conversion.ts'
import { nuevoId, type BaseBover } from './db.ts'
import { listaVigente } from './listasPrecios.ts'
import { construirSnapshot } from './snapshot.ts'
import { contiene } from './texto.ts'
import { comoListaDelMotor, intentarTotalEfectivo } from './totales.ts'
import {
  estaCongelado,
  faltaParaEmitir,
  type Acabado,
  type Cliente,
  type EstadoPresupuesto,
  type FallaDeCalculo,
  type Falta,
  type ListaPreciosGuardada,
  type Presupuesto,
} from './tipos.ts'

export { calcularTotalEfectivo } from './totales.ts'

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
 * La lista con la que corresponde calcular este presupuesto.
 *
 * Exportada porque la pantalla 4 la necesita: ahi el total se recalcula en
 * memoria con cada tecla, y tiene que salir de la MISMA lista con la que despues
 * lo escribe `guardarPresupuesto`. Con dos reglas distintas, el numero que
 * Fernando le muestra al cliente y el que queda guardado podrian no ser el
 * mismo, y justo en un presupuesto congelado, que es donde mas duele.
 */
export async function listaDelPresupuesto(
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
    throw new Error(`No se puede pasar de borrador sin ${falta.map((f) => f.texto).join(' ni ')}.`)
  }

  const [lista, acabados] = await Promise.all([
    listaDelPresupuesto(db, presupuesto),
    db.acabados.toArray(),
  ])

  let guardado = presupuesto
  let avisos: AvisoConversion[] = []

  if (lista) {
    const intento = intentarTotalEfectivo(presupuesto, comoListaDelMotor(lista), acabados)

    if (intento.ok) {
      avisos = intento.avisos
      guardado = { ...presupuesto, listaPreciosId: lista.id, totalEfectivo: intento.total }
      // El calculo funciono: la falla de antes, si habia, ya no es cierta.
      delete guardado.fallaDeCalculo
    } else {
      // Emitir con un total que no se pudo recalcular seria mandarle al cliente
      // un numero que no corresponde a ningun precio real. Adentro del borrador
      // se puede seguir trabajando; salir de borrador, no.
      if (presupuesto.estado !== 'borrador') {
        throw new Error(`No se puede emitir sin poder calcularlo: ${intento.falla.detalle}`)
      }
      // Guardar tiene que guardar lo que Fernando escribio, aunque el motor no
      // pueda cotizarlo todavia: el guardado es automatico y en cada cambio, y
      // perder el mueble a medio cargar seria peor que no saber el total. El
      // total y la lista se quedan como estaban —siguen siendo ciertos— y el
      // motivo va al lado.
      guardado = { ...presupuesto, fallaDeCalculo: intento.falla }
    }
  }

  await db.presupuestos.put(guardado)
  return { presupuesto: guardado, avisos }
}

/**
 * Emite el presupuesto: pasa de `borrador` a `enviado` y congela el
 * `SnapshotCalculo` (ESPECIFICACION 4.2, 8; DEUDA-MOTOR "Huecos de los
 * documentos"). Es lo que corre al tocar "Compartir" en la pantalla de
 * resumen, justo antes de generar el PDF.
 *
 * Uno que ya esta congelado -enviado, aceptado o rechazado- no se vuelve a
 * congelar: compartirlo de nuevo reusa el mismo snapshot, no genera uno nuevo
 * con precios que pudieron moverse desde entonces. Esa es la frontera entre
 * "congelar al emitir", que es esta funcion, y "editar genera version nueva"
 * (BACKLOG hito 4), que todavia no existe.
 */
export async function emitirPresupuesto(
  db: BaseBover,
  presupuesto: Presupuesto,
  lista: ListaPreciosGuardada,
  acabados: Acabado[],
): Promise<{ presupuesto: Presupuesto; avisos: AvisoConversion[] }> {
  if (estaCongelado(presupuesto.estado)) return { presupuesto, avisos: [] }

  const falta = faltaParaEmitir(presupuesto)
  if (falta.length > 0) {
    throw new Error(`No se puede emitir sin ${falta.map((f) => f.texto).join(' ni ')}.`)
  }

  const snapshot = construirSnapshot(presupuesto, comoListaDelMotor(lista), acabados)
  return guardarPresupuesto(db, { ...presupuesto, estado: 'enviado', snapshot })
}

export async function borrarPresupuesto(db: BaseBover, id: string): Promise<void> {
  await db.presupuestos.delete(id)
}

/**
 * Tira los borradores que no tienen nada adentro: sin cliente Y sin muebles.
 *
 * Aparecen solos. El boton de la pantalla 1 crea el presupuesto de verdad antes
 * de navegar a la pantalla de cliente, asi que cada vez que Fernando lo toca y
 * se vuelve —o lo interrumpe el cliente, que es el caso normal— queda una fila
 * "Falta el cliente · Sin muebles" que no contiene ni un dato. Con tres o cuatro
 * la lista deja de ser la lista de sus presupuestos.
 *
 * Borrarlos no pierde nada, y por eso este es el UNICO borrado automatico del
 * proyecto: no hay ningun estado del mundo que reconstruir. Un presupuesto de
 * verdad que no prospero no se borra, se marca `rechazado`; para eso existe el
 * estado. Mientras eso alcance, no hace falta un borrado explicito en la
 * interfaz, que en un telefono y al lado de un cliente es un gesto peligroso.
 *
 * Devuelve cuantos tiro, que es lo que hace testeable la regla.
 */
export async function descartarBorradoresVacios(db: BaseBover): Promise<number> {
  const borradores = await db.presupuestos.where('estado').equals('borrador').toArray()
  const vacios = borradores.filter((p) => !p.clienteId && p.muebles.length === 0)
  if (vacios.length === 0) return 0
  await db.presupuestos.bulkDelete(vacios.map((p) => p.id))
  return vacios.length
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
  /** Que le falta para poder emitirse. Se calcula aca, donde el presupuesto
   *  entero esta en la mano, porque la fila lo necesita para dos cosas: saber
   *  adonde llevarlo al tocarla y saber que decir. */
  falta: Falta[]
  /** El total de antes, cuando los precios se movieron y todavia no lo abrio. */
  totalAnterior?: number
  /** Por que no se pudo recalcular. Pesa mas que todo lo demas en la fila: un
   *  presupuesto que no se puede calcular muestra un total que ya no
   *  corresponde a ningun precio real. */
  fallaDeCalculo?: FallaDeCalculo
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
      falta: faltaParaEmitir(p),
      totalAnterior: p.totalAnterior,
      fallaDeCalculo: p.fallaDeCalculo,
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
 * Son los dos números y nada más: de cuánto a cuánto. Los identificadores de
 * las dos listas estaban acá y se sacaron, porque nadie los mostraba y desde
 * que el recálculo pasa al guardar la versión —y no al abrir— la lista anterior
 * ya no se puede nombrar sin guardar un campo más para eso solo.
 */
export interface AvisoRecalculo {
  presupuestoId: string
  totalAnterior: number
  totalNuevo: number
}

/**
 * Abre un presupuesto y avisa si los precios se movieron abajo de él.
 *
 * El recálculo en sí ya pasó: lo hace `guardarVersion` sobre todos los
 * borradores en el momento en que se guarda la versión nueva, y deja escrito el
 * total de antes en `totalAnterior`. Acá se lo lee, se avisa, y se lo limpia:
 * Fernando ya lo vio, y si vuelve a la lista el aviso no tiene que seguir ahí.
 *
 * Queda además la red de seguridad: si por lo que sea el borrador se quedó con
 * una lista vieja, se recalcula acá. Un borrador no es una promesa, y cotizar
 * por debajo del costo es peor que un número que se mueve.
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

  let actual = presupuesto
  let totalAnterior = presupuesto.totalAnterior

  // La red de seguridad. Con guardarVersion recalculando, esto no deberia
  // dispararse nunca; si se dispara es que un borrador quedo atras, y abrirlo
  // con precios viejos seria el error que esto existe para evitar.
  const vigente = await listaVigente(db)
  if (vigente && presupuesto.listaPreciosId !== vigente.id) {
    totalAnterior ??= presupuesto.totalEfectivo
    actual = (await guardarPresupuesto(db, presupuesto)).presupuesto
  }

  // Si no se pudo calcular, el total sigue siendo el de antes: no hay ningun
  // movimiento del que avisar, y el motivo ya quedo guardado en el presupuesto.
  if (actual.fallaDeCalculo) return { presupuesto: actual, avisos }

  if (totalAnterior === undefined) return { presupuesto: actual, avisos }

  // Se limpia al abrirlo: el aviso es para la vez que lo abre, no para siempre.
  const limpio: Presupuesto = { ...actual }
  delete limpio.totalAnterior
  await db.presupuestos.put(limpio)

  // Un recalculo que no movio el numero no es una noticia.
  if (totalAnterior === limpio.totalEfectivo) return { presupuesto: limpio, avisos }

  return {
    presupuesto: limpio,
    avisos,
    aviso: {
      presupuestoId: limpio.id,
      totalAnterior,
      totalNuevo: limpio.totalEfectivo,
    },
  }
}
