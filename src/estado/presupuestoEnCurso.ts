import { create } from 'zustand'

/**
 * El unico store de la aplicacion. En el hito 0 guarda identificadores y
 * nada mas: los tipos del dominio llegan con el motor en el hito 1 y se
 * unifican ahi (DECISIONES-TECNICAS.md §5).
 *
 * En memoria, sin persistir. La persistencia con Dexie es el hito 2.
 */
interface PresupuestoEnCurso {
  presupuestoId: string | null
  muebleActivoId: string | null
  cuerpoActivoId: string | null
  modoCliente: boolean

  abrirPresupuesto: (presupuestoId: string) => void
  cerrarPresupuesto: () => void
  activarMueble: (muebleId: string | null) => void
  activarCuerpo: (cuerpoId: string | null) => void
  alternarModoCliente: () => void
}

const inicial = {
  presupuestoId: null,
  muebleActivoId: null,
  cuerpoActivoId: null,
  modoCliente: false,
} satisfies Omit<
  PresupuestoEnCurso,
  | 'abrirPresupuesto'
  | 'cerrarPresupuesto'
  | 'activarMueble'
  | 'activarCuerpo'
  | 'alternarModoCliente'
>

export const usarPresupuestoEnCurso = create<PresupuestoEnCurso>((set) => ({
  ...inicial,

  abrirPresupuesto: (presupuestoId) =>
    set({ presupuestoId, muebleActivoId: null, cuerpoActivoId: null }),

  cerrarPresupuesto: () => set(inicial),

  activarMueble: (muebleActivoId) => set({ muebleActivoId, cuerpoActivoId: null }),

  activarCuerpo: (cuerpoActivoId) => set({ cuerpoActivoId }),

  alternarModoCliente: () => set((estado) => ({ modoCliente: !estado.modoCliente })),
}))
