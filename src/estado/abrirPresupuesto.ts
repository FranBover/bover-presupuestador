import type { BaseBover } from '../datos/db.ts'
import { abrirPresupuesto as abrirEnLaBase } from '../datos/repositorios.ts'
import { usarPresupuestoEnCurso } from './presupuestoEnCurso.ts'

/**
 * Abre un presupuesto de la base y deja el store listo, con los avisos.
 *
 * Vive en su propio archivo, y no dentro del store, para que
 * presupuestoEnCurso.ts importe solo tipos de la capa de datos. Un import de
 * tipos se borra al compilar; uno de valores arrastraria Dexie al bundle desde
 * cualquier componente que use el store.
 */
export async function abrirPresupuestoDesdeLaBase(db: BaseBover, id: string) {
  const abierto = await abrirEnLaBase(db, id)
  if (!abierto) return undefined

  const store = usarPresupuestoEnCurso.getState()
  store.abrirPresupuesto(id)
  store.registrarAvisos(abierto.aviso ?? null, abierto.avisos)

  return abierto
}
