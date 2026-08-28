import { redirect, type LoaderFunctionArgs } from 'react-router-dom'
import { db } from '../../datos/db.ts'
import { obtenerPresupuesto } from '../../datos/repositorios.ts'
import { sembrar } from '../../datos/semillas.ts'
import type { MuebleGuardado, Presupuesto } from '../../datos/tipos.ts'
import { rutas } from '../../rutas/rutas.ts'
import { terminacionesPorDefecto, type Terminaciones } from './logica.ts'

export interface DatosDeMueble {
  /** El presupuesto que ya existe. Esta pantalla no da de alta ninguno. */
  presupuesto: Presupuesto
  /** El mueble que se esta editando, o null si esta creando uno. */
  mueble: MuebleGuardado | null
  /** Con que terminaciones nace el mueble nuevo. ESPECIFICACION 6.6. */
  terminaciones: Terminaciones
}

/**
 * Loader de `/presupuesto/:idPresupuesto/mueble` y de `.../mueble/:idMueble`.
 *
 * Es la misma pantalla con y sin id: sin id esta creando el mueble, con id lo
 * esta editando. Los muebles viven adentro del presupuesto, asi que no hay una
 * consulta aparte: se busca en la lista que ya vino.
 *
 * Si el presupuesto no esta, vuelve a la lista. Si el mueble no esta, vuelve a
 * la misma pantalla sin id, o sea a crear uno: se llega aca por una URL guardada
 * o por el historial de la PWA, y el mueble pudo no existir nunca.
 */
export async function cargarMueble({ params }: LoaderFunctionArgs): Promise<DatosDeMueble> {
  // Idempotente, igual que en los otros loaders: a esta pantalla se puede
  // entrar directo, y guardar el presupuesto necesita la lista vigente.
  await sembrar(db)

  const idPresupuesto = params.idPresupuesto
  const presupuesto = idPresupuesto ? await obtenerPresupuesto(db, idPresupuesto) : undefined
  if (!presupuesto) throw redirect(rutas.inicio())

  const mueble = params.idMueble
    ? (presupuesto.muebles.find((m) => m.id === params.idMueble) ?? null)
    : null
  if (params.idMueble && !mueble) throw redirect(rutas.muebleNuevo(presupuesto.id))

  const acabados = await db.acabados.toArray()

  return {
    presupuesto,
    mueble,
    // Las del mueble anterior, si hay alguno. Si esta editando uno que ya
    // existe no se usan para nada, pero calcularlas igual mantiene el loader
    // sin ramas.
    terminaciones: terminacionesPorDefecto(presupuesto.muebles, acabados),
  }
}
