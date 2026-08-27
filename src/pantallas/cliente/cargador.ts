import { redirect, type LoaderFunctionArgs } from 'react-router-dom'
import { db } from '../../datos/db.ts'
import { listarClientes, obtenerCliente, obtenerPresupuesto } from '../../datos/repositorios.ts'
import { sembrar } from '../../datos/semillas.ts'
import type { Cliente, Presupuesto } from '../../datos/tipos.ts'
import { rutas } from '../../rutas/rutas.ts'

export interface DatosDeCliente {
  /** El presupuesto que ya existe. Esta pantalla no da de alta ninguno. */
  presupuesto: Presupuesto
  /** El cliente que ya tiene, si vuelve a entrar a corregirlo. */
  cliente: Cliente | null
  /** Todos los cargados, para el autocompletado de ESPECIFICACION 6.2. */
  clientes: Cliente[]
}

/**
 * Loader de `/presupuesto/:idPresupuesto/cliente`.
 *
 * Los clientes se traen enteros y se filtran en memoria, igual que el buscador
 * de la pantalla 1: son unos doscientos y recorrerlos es medio milisegundo,
 * contra una consulta a IndexedDB por cada tecla.
 *
 * Si el presupuesto no esta, vuelve a la lista en vez de romper. Se llega aca
 * por una URL guardada o por el historial de la PWA, y el presupuesto pudo
 * haberse descartado por vacio mientras tanto: es un caso normal, no un error.
 */
export async function cargarCliente({ params }: LoaderFunctionArgs): Promise<DatosDeCliente> {
  // Idempotente, como en el loader de inicio: hace falta porque a esta pantalla
  // se puede entrar directo, y guardar el presupuesto necesita la lista vigente.
  await sembrar(db)

  const id = params.idPresupuesto
  const presupuesto = id ? await obtenerPresupuesto(db, id) : undefined
  if (!presupuesto) throw redirect(rutas.inicio())

  const [cliente, clientes] = await Promise.all([
    presupuesto.clienteId ? obtenerCliente(db, presupuesto.clienteId) : undefined,
    listarClientes(db),
  ])

  return { presupuesto, cliente: cliente ?? null, clientes }
}
