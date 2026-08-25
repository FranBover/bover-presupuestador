import { db } from '../../datos/db.ts'
import { historial } from '../../datos/listasPrecios.ts'
import { sembrar } from '../../datos/semillas.ts'
import type { Acabado, ListaPreciosGuardada } from '../../datos/tipos.ts'

export interface DatosDePrecios {
  vigente: ListaPreciosGuardada
  /** De la mas nueva a la mas vieja. */
  versiones: ListaPreciosGuardada[]
  acabados: Acabado[]
}

/**
 * Loader de la ruta /precios. React Router 7 en modo datos: los datos se leen
 * antes de renderizar, no en un useEffect que despues llama a setState.
 *
 * Es la primera ruta con loader del proyecto. Router.tsx los tenia anotados
 * como pendientes para cuando llegara Dexie.
 */
export async function cargarPrecios(): Promise<DatosDePrecios> {
  // Idempotente. Sembrar al arrancar la app es del hito 3; hasta entonces esta
  // pantalla es la unica puerta de entrada a los datos.
  await sembrar(db)

  const [versiones, acabados] = await Promise.all([historial(db), db.acabados.toArray()])
  const vigente = versiones[0]
  if (!vigente) throw new Error('No hay ninguna lista de precios en la base.')

  return { vigente, versiones, acabados }
}
