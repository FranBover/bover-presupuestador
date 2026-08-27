import { db } from '../../datos/db.ts'
import { listaVigente } from '../../datos/listasPrecios.ts'
import {
  descartarBorradoresVacios,
  listarPresupuestos,
  type ResumenPresupuesto,
} from '../../datos/repositorios.ts'
import { sembrar } from '../../datos/semillas.ts'
import { diasEntre, hoyISO } from '../precios/logica.ts'

export interface DatosDeInicio {
  /** De la más nueva a la más vieja. */
  presupuestos: ResumenPresupuesto[]
  /** Cuántos días tiene la lista de precios vigente. */
  diasDeLosPrecios: number
}

/**
 * Loader de la ruta `/`.
 *
 * Todo sale de una lectura: el total de cada fila es el `totalEfectivo`
 * cacheado de la tarea 2.2, no de correr el motor por fila. Con treinta
 * presupuestos eso serían treinta planes de corte por scroll.
 *
 * Antes de leer se tiran los borradores vacíos. Va acá y no en otro lado porque
 * esta es la pantalla a la que se vuelve: el que abandonó a mitad de camino se
 * limpia justo antes de que la lista se pinte, y Fernando nunca llega a verlo.
 */
export async function cargarInicio(): Promise<DatosDeInicio> {
  // Idempotente. La siembra al arrancar la app sigue viviendo en los loaders
  // hasta que haya un arranque propio.
  await sembrar(db)
  await descartarBorradoresVacios(db)

  const [presupuestos, vigente] = await Promise.all([listarPresupuestos(db), listaVigente(db)])

  return {
    presupuestos,
    diasDeLosPrecios: vigente ? diasEntre(vigente.vigenteDesde, hoyISO()) : 0,
  }
}
