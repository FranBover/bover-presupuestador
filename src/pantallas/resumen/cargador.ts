import { redirect, type LoaderFunctionArgs } from 'react-router-dom'
import { db } from '../../datos/db.ts'
import { listaDelPresupuesto, obtenerCliente, obtenerPresupuesto } from '../../datos/repositorios.ts'
import { sembrar } from '../../datos/semillas.ts'
import type { Acabado, Cliente, ListaPreciosGuardada, Presupuesto } from '../../datos/tipos.ts'
import { rutas } from '../../rutas/rutas.ts'

export interface DatosDeResumen {
  presupuesto: Presupuesto
  /** Null si el presupuesto todavia no tiene cliente asignado. El PDF
   *  (ESPECIFICACION 8) lo necesita para el bloque de datos del cliente. */
  cliente: Cliente | null
  /** Con que se cotiza cada mueble en vivo. Misma lista que despues usa
   *  guardarPresupuesto, para que el numero que se muestra y el que queda
   *  guardado sean el mismo (mismo patron que cuerpos/cargador.ts). */
  lista: ListaPreciosGuardada
  acabados: Acabado[]
}

/**
 * Loader de `/presupuesto/:idPresupuesto/resumen`.
 *
 * Si el presupuesto no esta, vuelve a la lista. A diferencia de mueble y
 * terminaciones, no hay ningun `idMueble` que pueda faltar: esta pantalla
 * muestra TODOS los muebles del presupuesto, no uno.
 */
export async function cargarResumen({ params }: LoaderFunctionArgs): Promise<DatosDeResumen> {
  await sembrar(db)

  const idPresupuesto = params.idPresupuesto
  const presupuesto = idPresupuesto ? await obtenerPresupuesto(db, idPresupuesto) : undefined
  if (!presupuesto) throw redirect(rutas.inicio())

  const [lista, acabados, cliente] = await Promise.all([
    listaDelPresupuesto(db, presupuesto),
    db.acabados.toArray(),
    presupuesto.clienteId ? obtenerCliente(db, presupuesto.clienteId) : undefined,
  ])
  if (!lista) throw new Error('No hay ninguna lista de precios en la base.')

  return { presupuesto, cliente: cliente ?? null, lista, acabados }
}
