import { redirect, type LoaderFunctionArgs } from 'react-router-dom'
import { db } from '../../datos/db.ts'
import { listaDelPresupuesto, obtenerPresupuesto } from '../../datos/repositorios.ts'
import { sembrar } from '../../datos/semillas.ts'
import type {
  Acabado,
  ListaPreciosGuardada,
  MuebleGuardado,
  Presupuesto,
} from '../../datos/tipos.ts'
import { rutas } from '../../rutas/rutas.ts'

export interface DatosDeTerminaciones {
  presupuesto: Presupuesto
  /** El mueble que se esta terminando. Sin mueble no hay pantalla. */
  mueble: MuebleGuardado
  /** Con que se cotiza el total en vivo, sin volver a la base en cada toque.
   *  Misma razon que en cuerpos/cargador.ts: es la lista con la que despues
   *  escribe guardarPresupuesto, para que el numero que se muestra y el que
   *  queda guardado sean el mismo. */
  lista: ListaPreciosGuardada
  acabados: Acabado[]
}

/**
 * Loader de `/presupuesto/:idPresupuesto/mueble/:idMueble/terminaciones`.
 *
 * Si el presupuesto no esta, vuelve a la lista. Si el mueble no esta, vuelve a
 * la pantalla 3 sin id: se llega aca por una URL guardada o por el historial
 * de la PWA, y el mueble pudo no existir nunca.
 */
export async function cargarTerminaciones({
  params,
}: LoaderFunctionArgs): Promise<DatosDeTerminaciones> {
  await sembrar(db)

  const idPresupuesto = params.idPresupuesto
  const presupuesto = idPresupuesto ? await obtenerPresupuesto(db, idPresupuesto) : undefined
  if (!presupuesto) throw redirect(rutas.inicio())

  const mueble = presupuesto.muebles.find((m) => m.id === params.idMueble)
  if (!mueble) throw redirect(rutas.muebleNuevo(presupuesto.id))

  const [lista, acabados] = await Promise.all([
    listaDelPresupuesto(db, presupuesto),
    db.acabados.toArray(),
  ])
  if (!lista) throw new Error('No hay ninguna lista de precios en la base.')

  return { presupuesto, mueble, lista, acabados }
}
