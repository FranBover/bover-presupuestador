import type { BaseBover } from './db.ts'
import type { Acabado, Cliente, ListaPreciosGuardada, Presupuesto } from './tipos.ts'

// Respaldo a JSON. ESPECIFICACION 7.2 lo pone como necesario desde el dia uno,
// porque iOS puede purgar el almacenamiento de sitios poco usados.
//
// navigator.storage.persist() no va aca: es del hito 7. El boton tampoco: es de
// la tarea 2.3.

/**
 * Version del FORMATO del respaldo, no de la app ni del esquema de Dexie.
 *
 * Sube cuando cambia la forma del archivo. Sirve para que una restauracion
 * futura pueda migrar un archivo viejo en vez de romperse: sin este numero, un
 * respaldo hecho hoy es ilegible el dia que el esquema cambie, que es
 * exactamente cuando mas falta hace.
 */
export const VERSION_FORMATO_RESPALDO = 1

export interface Respaldo {
  formato: number
  exportadoEn: string
  clientes: Cliente[]
  presupuestos: Presupuesto[]
  listasPrecios: ListaPreciosGuardada[]
  acabados: Acabado[]
}

export async function exportarRespaldo(db: BaseBover): Promise<Respaldo> {
  const [clientes, presupuestos, listasPrecios, acabados] = await db.transaction(
    'r',
    db.clientes,
    db.presupuestos,
    db.listasPrecios,
    db.acabados,
    () =>
      Promise.all([
        db.clientes.toArray(),
        db.presupuestos.toArray(),
        db.listasPrecios.orderBy('version').toArray(),
        db.acabados.toArray(),
      ]),
  )

  return {
    formato: VERSION_FORMATO_RESPALDO,
    exportadoEn: new Date().toISOString(),
    clientes,
    presupuestos,
    listasPrecios,
    acabados,
  }
}

export function exportarRespaldoComoTexto(respaldo: Respaldo): string {
  return JSON.stringify(respaldo, null, 2)
}

export function nombreArchivoRespaldo(respaldo: Respaldo): string {
  return `bover-respaldo-${respaldo.exportadoEn.slice(0, 10)}.json`
}

export class RespaldoInvalido extends Error {}

export function leerRespaldo(texto: string): Respaldo {
  let crudo: unknown
  try {
    crudo = JSON.parse(texto)
  } catch {
    return fallar('El archivo no es un JSON valido.')
  }
  if (typeof crudo !== 'object' || crudo === null) {
    return fallar('El archivo no tiene la forma de un respaldo.')
  }

  const r = crudo as Partial<Respaldo>
  if (typeof r.formato !== 'number') {
    return fallar('El archivo no dice que version de respaldo es.')
  }
  if (r.formato > VERSION_FORMATO_RESPALDO) {
    return fallar(
      `El respaldo es de un formato mas nuevo (${r.formato}) que esta version de la app, ` +
        `que lee hasta el ${VERSION_FORMATO_RESPALDO}. Actualiza la app antes de restaurar.`,
    )
  }
  for (const tabla of ['clientes', 'presupuestos', 'listasPrecios', 'acabados'] as const) {
    if (!Array.isArray(r[tabla])) return fallar(`Al respaldo le falta la tabla "${tabla}".`)
  }
  // Cuando exista un formato 2, la migracion del 1 al 2 va aca.
  return r as Respaldo
}

/**
 * REEMPLAZA todo el contenido de la base por el del respaldo. No fusiona.
 *
 * El nombre lo dice a proposito: esto es un respaldo, no una sincronizacion. Si
 * fusionara, restaurar despues de haber borrado un presupuesto por error lo
 * dejaria borrado, que es justo lo que uno viene a deshacer. Y con listas de
 * precios de dos origenes, los numeros de version chocarian.
 *
 * Va todo en una transaccion: si algo falla a mitad de camino, la base queda
 * como estaba y no a medio reemplazar.
 */
export async function restaurarReemplazando(db: BaseBover, respaldo: Respaldo): Promise<void> {
  await db.transaction(
    'rw',
    db.clientes,
    db.presupuestos,
    db.listasPrecios,
    db.acabados,
    async () => {
      await Promise.all([
        db.clientes.clear(),
        db.presupuestos.clear(),
        db.listasPrecios.clear(),
        db.acabados.clear(),
      ])
      await Promise.all([
        db.clientes.bulkAdd(respaldo.clientes),
        db.presupuestos.bulkAdd(respaldo.presupuestos),
        db.listasPrecios.bulkAdd(respaldo.listasPrecios),
        db.acabados.bulkAdd(respaldo.acabados),
      ])
    },
  )
}

export async function restaurarDesdeTexto(db: BaseBover, texto: string): Promise<Respaldo> {
  const respaldo = leerRespaldo(texto)
  await restaurarReemplazando(db, respaldo)
  return respaldo
}

function fallar(mensaje: string): never {
  throw new RespaldoInvalido(mensaje)
}
