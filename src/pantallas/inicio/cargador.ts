import { db } from '../../datos/db.ts'
import { borradoresDesactualizados, listaVigente } from '../../datos/listasPrecios.ts'
import { listarPresupuestos, type ResumenPresupuesto } from '../../datos/repositorios.ts'
import { sembrar } from '../../datos/semillas.ts'
import { diasEntre, hoyISO } from '../precios/logica.ts'

export interface DatosDeInicio {
  /** De la más nueva a la más vieja. */
  presupuestos: ResumenPresupuesto[]
  /** Cuántos días tiene la lista de precios vigente. */
  diasDeLosPrecios: number
  /** Los ids de los borradores que se van a recalcular al abrirlos. */
  desactualizados: string[]
}

/**
 * Loader de la ruta `/`.
 *
 * Todo sale de una lectura: el total de cada fila es el `totalEfectivo`
 * cacheado de la tarea 2.2, no de correr el motor por fila. Con treinta
 * presupuestos eso serían treinta planes de corte por scroll.
 */
export async function cargarInicio(): Promise<DatosDeInicio> {
  // Idempotente. La siembra al arrancar la app sigue viviendo en los loaders
  // hasta que haya un arranque propio.
  await sembrar(db)

  const [presupuestos, vigente, pendientes] = await Promise.all([
    listarPresupuestos(db),
    listaVigente(db),
    borradoresDesactualizados(db),
  ])

  return {
    presupuestos,
    diasDeLosPrecios: vigente ? diasEntre(vigente.vigenteDesde, hoyISO()) : 0,
    desactualizados: pendientes.map((p) => p.id),
  }
}
