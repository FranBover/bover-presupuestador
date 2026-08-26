import type { ItemPrecio } from '../motor/motor.ts'
import { nuevoId, type BaseBover } from './db.ts'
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
 * Escribe una version nueva con los items que le pasen. Se llama una vez por
 * sesion de edicion, al confirmar.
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
  return db.transaction('rw', db.listasPrecios, async () => {
    const ultima = await db.listasPrecios.orderBy('version').last()
    const fila: ListaPreciosGuardada = {
      id: nuevoId(),
      version: (ultima?.version ?? 0) + 1,
      vigenteDesde,
      nota,
      items: structuredClone(items),
    }
    await db.listasPrecios.add(fila)
    return fila
  })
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
