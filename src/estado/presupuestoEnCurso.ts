import { create } from 'zustand'
// Solo TIPOS de la capa de datos. Un import de tipos se borra al compilar, asi
// que el store no arrastra Dexie al bundle: la pantalla que lo use decide
// cuando entra la base. El ayudante que si toca la base vive en
// abrirPresupuesto.ts, al lado.
import type { AvisoRecalculo } from '../datos/repositorios.ts'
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

// use y no usar: eslint-plugin-react-hooks reconoce los hooks propios por ese
// prefijo. Mientras se llamo usarPresupuestoEnCurso, rules-of-hooks no lo estaba
// chequeando en ningun componente. Ver DECISIONES-TECNICAS 7.
export const usePresupuestoEnCurso = create<PresupuestoEnCurso>((set) => ({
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
