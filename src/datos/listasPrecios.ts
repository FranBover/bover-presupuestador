import type { ItemPrecio } from '../motor/motor.ts'
import { nuevoId, type BaseBover } from './db.ts'
import { comoListaDelMotor, intentarTotalEfectivo } from './totales.ts'
import { estaCongelado, type ListaPreciosGuardada, type Presupuesto } from './tipos.ts'

// Versionado de la lista de precios. Dos decisiones que ya estan tomadas y que
// conviene tener a la vista antes de tocar nada de aca:
//
// 1. Una version por SESION DE EDICION, no por campo. Fernando entra a la
//    pantalla, toca lo que toca, sale, y eso es una version. El ajuste general
//    tambien cuenta como una sola. Si cada campo creara una version, tocar los
//    trece precios dejaria trece versiones y el historial no serviria para
//    nada. En esta capa eso significa que la version se crea al GUARDAR, no al
//    editar: la pantalla trabaja sobre una copia y al confirmar llama a
//    guardarVersion una sola vez.
//
// 2. Cada version es una fila completa, no un diff contra la anterior. Son
//    trece items y unas pocas actualizaciones por ano: la lista entera cuesta
//    unos kilobytes y reproducir un presupuesto viejo es leer una fila.

/** Devuelve la lista vigente, que es la de mayor numero de version. */
export async function listaVigente(db: BaseBover): Promise<ListaPreciosGuardada | undefined> {
  return db.listasPrecios.orderBy('version').last()
}

export async function historial(db: BaseBover): Promise<ListaPreciosGuardada[]> {
  const listas = await db.listasPrecios.orderBy('version').toArray()
  return listas.reverse()
}

/**
 * Escribe una version nueva con los items que le pasen, y deja los borradores
 * al dia con ella. Se llama una vez por sesion de edicion, al confirmar.
 */
export async function guardarVersion(
  db: BaseBover,
  items: Record<string, ItemPrecio>,
  nota: string,
  vigenteDesde: string = hoy(),
): Promise<ListaPreciosGuardada> {
  // La transaccion es lo que evita que dos guardados simultaneos calculen el
  // mismo numero de version. El indice unico de version lo atrapa igual, pero
  // mejor no llegar hasta ahi.
  //
  // Los borradores entran en la MISMA transaccion: una version nueva y los
  // borradores al dia son una sola escritura o no son ninguna. Si quedaran
  // afuera, un fallo en el medio dejaria la lista nueva vigente y los
  // presupuestos apuntando a la vieja, que es exactamente el estado que el
  // recalculo existe para que no pase.
  return db.transaction('rw', db.listasPrecios, db.presupuestos, db.acabados, async () => {
    const ultima = await db.listasPrecios.orderBy('version').last()
    const fila: ListaPreciosGuardada = {
      id: nuevoId(),
      version: (ultima?.version ?? 0) + 1,
      vigenteDesde,
      nota,
      items: structuredClone(items),
    }
    await db.listasPrecios.add(fila)
    await recalcularBorradores(db, fila)
    return fila
  })
}

/**
 * Recalcula todos los borradores con la lista recien guardada y les deja
 * escrito el total que tenian antes.
 *
 * Se hace ACA y no al abrir cada presupuesto porque el aviso de la pantalla 1
 * tiene que decir de cuanto a cuanto, y ese numero no existe hasta que alguien
 * corre el motor. Correrlo por fila al pintar la lista serian N planes de corte
 * por scroll; correrlo una vez por actualizacion de precios son unos pocos
 * borradores, con Fernando parado en el taller y no adelante de un cliente.
 *
 * Dos reglas que no se negocian:
 *
 * - **Solo borradores.** Un presupuesto congelado se quedo con su lista porque
 *   asi se decidio, y tocarle el total seria cambiarle el precio a algo que ya
 *   esta en la calle.
 * - **`listaPreciosId` queda apuntando a la version nueva.** Si no, el
 *   presupuesto sigue figurando como desactualizado y el aviso vuelve a
 *   aparecer al abrirlo, sobre un total que ya esta bien.
 * - **El que no se puede calcular no bloquea, pero tampoco se saltea en
 *   silencio.** Se guarda el motivo en el presupuesto y la fila lo muestra. Un
 *   borrador que quedo con el total de antes y apuntando a una lista que ya no
 *   es la vigente es, si nadie lo dice, un numero que no corresponde a ningun
 *   precio real.
 */
async function recalcularBorradores(db: BaseBover, nueva: ListaPreciosGuardada): Promise<number> {
  const borradores = await db.presupuestos.where('estado').equals('borrador').toArray()
  const pendientes = borradores.filter((p) => p.listaPreciosId !== nueva.id)
  if (pendientes.length === 0) return 0

  const acabados = await db.acabados.toArray()
  const lista = comoListaDelMotor(nueva)

  const actualizados: Presupuesto[] = []
  for (const p of pendientes) {
    const intento = intentarTotalEfectivo(p, lista, acabados)

    // Un presupuesto que el motor no puede cotizar no bloquea la actualizacion
    // de precios, pero tampoco se saltea en silencio: se queda con el total y
    // la lista que tenia —las dos cosas siguen siendo ciertas— y con el motivo
    // guardado al lado, que es lo que la fila muestra.
    if (!intento.ok) {
      actualizados.push({ ...p, fallaDeCalculo: intento.falla })
      continue
    }

    // Si los precios se movieron dos veces sin que lo abra, se conserva el
    // primero: el numero que el vio es ese, no el intermedio.
    const totalAnterior = p.totalAnterior ?? p.totalEfectivo
    const actualizado: Presupuesto = {
      ...p,
      listaPreciosId: nueva.id,
      totalEfectivo: intento.total,
    }
    // El calculo volvio a funcionar: la falla de la vez pasada ya no es cierta.
    delete actualizado.fallaDeCalculo
    // Un cambio que no movio el numero no es una noticia, y un aviso que dice
    // "de $0 a $0" es ruido: sin diferencia no se guarda nada.
    if (totalAnterior === intento.total) delete actualizado.totalAnterior
    else actualizado.totalAnterior = totalAnterior
    actualizados.push(actualizado)
  }

  await db.presupuestos.bulkPut(actualizados)
  return actualizados.length
}

/**
 * Sube todos los precios un porcentaje y guarda UNA version nueva.
 *
 * Los items en 0 no se tocan y no cambian su actualizadoEn. Multiplicarlos da 0
 * igual, pero lo que importa es que sigan apareciendo como pendientes y en rojo
 * en la pantalla 9: un aumento general no los convierte en datos frescos.
 */
export async function ajustarPorcentaje(
  db: BaseBover,
  porcentaje: number,
  fecha: string = hoy(),
): Promise<ListaPreciosGuardada> {
  const vigente = await listaVigente(db)
  if (!vigente) throw new Error('No hay ninguna lista de precios para ajustar')

  const items: Record<string, ItemPrecio> = {}
  for (const [codigo, item] of Object.entries(vigente.items)) {
    items[codigo] =
      item.precio === 0
        ? { ...item }
        : {
            ...item,
            // Precios en pesos y sin decimales, como pide CLAUDE.md. Entero y
            // nada mas: no se redondea a la centena, que seria un criterio
            // inventado. Si Fernando los quiere mas redondos, los edita.
            //
            // La confianza NO se toca, y es a proposito: subirle 15 % a un
            // numero inferido lo deja inferido. Solo escribir un precio a mano
            // lo vuelve confirmado, que es la regla de DECISIONES-TECNICAS 7.
            precio: Math.round(item.precio * (1 + porcentaje / 100)),
            actualizadoEn: fecha,
          }
  }

  return guardarVersion(db, items, `Ajuste general ${formatearPorcentaje(porcentaje)}`, fecha)
}

/**
 * Si el presupuesto se calculo con una lista que ya no es la vigente.
 *
 * Es una funcion y no un boolean guardado a proposito: un campo se desactualiza
 * en cuanto aparece una version nueva, y nadie se acuerda de recorrer los
 * presupuestos para actualizarlo.
 *
 * Un presupuesto congelado nunca esta desactualizado: se quedo con su lista
 * porque asi se decidio, no por descuido.
 */
export async function precioDesactualizado(
  db: BaseBover,
  presupuesto: Presupuesto,
): Promise<boolean> {
  if (estaCongelado(presupuesto.estado)) return false
  const vigente = await listaVigente(db)
  if (!vigente) return false
  return presupuesto.listaPreciosId !== vigente.id
}

/** Los borradores que hay que recalcular porque los precios se movieron. */
export async function borradoresDesactualizados(db: BaseBover): Promise<Presupuesto[]> {
  const vigente = await listaVigente(db)
  if (!vigente) return []
  const borradores = await db.presupuestos.where('estado').equals('borrador').toArray()
  return borradores.filter((p) => p.listaPreciosId !== vigente.id)
}

function hoy(): string {
  return new Date().toISOString().slice(0, 10)
}

function formatearPorcentaje(p: number): string {
  const signo = p >= 0 ? '+' : '−'
  const abs = Math.abs(p)
  const texto = Number.isInteger(abs) ? String(abs) : String(abs).replace('.', ',')
  return `${signo}${texto} %`
}
