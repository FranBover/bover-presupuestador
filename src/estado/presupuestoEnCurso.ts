import { create } from 'zustand'
import type { BaseBover } from '../datos/db.ts'
import { abrirPresupuesto as abrirEnLaBase, type AvisoRecalculo } from '../datos/repositorios.ts'
import type { AvisoConversion } from '../datos/conversion.ts'

/**
 * El unico store de la aplicacion.
 *
 * Guarda que esta abierto, no el contenido: el presupuesto vive en la base y se
 * lee de ahi. Lo que si guarda son los avisos que la interfaz tiene que poder
 * mostrar despues de abrir.
 */
interface PresupuestoEnCurso {
  presupuestoId: string | null
  muebleActivoId: string | null
  cuerpoActivoId: string | null
  modoCliente: boolean

  /** Los precios se movieron y el borrador se recalculo al abrirlo. Trae el
   *  total anterior y el nuevo, para que la pantalla lo pueda mostrar. */
  avisoRecalculo: AvisoRecalculo | null
  /** Avisos de la conversion, como un acabado interior que no se cobra. */
  avisosConversion: AvisoConversion[]

  abrirPresupuesto: (presupuestoId: string) => void
  cerrarPresupuesto: () => void
  activarMueble: (muebleId: string | null) => void
  activarCuerpo: (cuerpoId: string | null) => void
  alternarModoCliente: () => void

  registrarAvisos: (recalculo: AvisoRecalculo | null, conversion: AvisoConversion[]) => void
  descartarAvisoRecalculo: () => void
}

const inicial = {
  presupuestoId: null,
  muebleActivoId: null,
  cuerpoActivoId: null,
  modoCliente: false,
  avisoRecalculo: null,
  avisosConversion: [],
} satisfies Omit<
  PresupuestoEnCurso,
  | 'abrirPresupuesto'
  | 'cerrarPresupuesto'
  | 'activarMueble'
  | 'activarCuerpo'
  | 'alternarModoCliente'
  | 'registrarAvisos'
  | 'descartarAvisoRecalculo'
>

export const usarPresupuestoEnCurso = create<PresupuestoEnCurso>((set) => ({
  ...inicial,

  abrirPresupuesto: (presupuestoId) =>
    set({
      presupuestoId,
      muebleActivoId: null,
      cuerpoActivoId: null,
      avisoRecalculo: null,
      avisosConversion: [],
    }),

  cerrarPresupuesto: () => set(inicial),

  activarMueble: (muebleActivoId) => set({ muebleActivoId, cuerpoActivoId: null }),

  activarCuerpo: (cuerpoActivoId) => set({ cuerpoActivoId }),

  alternarModoCliente: () => set((estado) => ({ modoCliente: !estado.modoCliente })),

  registrarAvisos: (avisoRecalculo, avisosConversion) => set({ avisoRecalculo, avisosConversion }),

  descartarAvisoRecalculo: () => set({ avisoRecalculo: null }),
}))

/**
 * Abre un presupuesto de la base y deja el store listo, con los avisos.
 *
 * Vive fuera del store para que el store no importe la base: asi se puede usar
 * el store en un test sin IndexedDB, y esta funcion se prueba con la base sin
 * montar React.
 */
export async function abrirPresupuestoDesdeLaBase(db: BaseBover, id: string) {
  const abierto = await abrirEnLaBase(db, id)
  if (!abierto) return undefined

  const store = usarPresupuestoEnCurso.getState()
  store.abrirPresupuesto(id)
  store.registrarAvisos(abierto.aviso ?? null, abierto.avisos)

  return abierto
}
