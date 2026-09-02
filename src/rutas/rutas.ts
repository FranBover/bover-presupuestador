/**
 * Constructores de URL. Ningun componente escribe una ruta a mano:
 * si manana cambia el esquema, cambia solamente este archivo.
 */

import {
  estaCongelado,
  type EstadoPresupuesto,
  type FallaDeCalculo,
  type Falta,
} from '../datos/tipos.ts'

const id = (valor: string) => encodeURIComponent(valor)

export const rutas = {
  inicio: () => '/',
  cliente: (idPresupuesto: string) => `/presupuesto/${id(idPresupuesto)}/cliente`,
  /** El mueble que todavia no existe: la pantalla 3 entrando a crear el
   *  primero, o el siguiente. Es la misma pantalla, sin id todavia. */
  muebleNuevo: (idPresupuesto: string) => `/presupuesto/${id(idPresupuesto)}/mueble`,
  mueble: (idPresupuesto: string, idMueble: string) =>
    `/presupuesto/${id(idPresupuesto)}/mueble/${id(idMueble)}`,
  cuerpos: (idPresupuesto: string, idMueble: string) =>
    `/presupuesto/${id(idPresupuesto)}/mueble/${id(idMueble)}/cuerpos`,
  terminaciones: (idPresupuesto: string, idMueble: string) =>
    `/presupuesto/${id(idPresupuesto)}/mueble/${id(idMueble)}/terminaciones`,
  resumen: (idPresupuesto: string) => `/presupuesto/${id(idPresupuesto)}/resumen`,
  precios: () => '/precios',
} as const

/** Los patrones que consume createBrowserRouter. */
export const patrones = {
  inicio: '/',
  cliente: '/presupuesto/:idPresupuesto/cliente',
  muebleNuevo: '/presupuesto/:idPresupuesto/mueble',
  mueble: '/presupuesto/:idPresupuesto/mueble/:idMueble',
  cuerpos: '/presupuesto/:idPresupuesto/mueble/:idMueble/cuerpos',
  terminaciones: '/presupuesto/:idPresupuesto/mueble/:idMueble/terminaciones',
  resumen: '/presupuesto/:idPresupuesto/resumen',
  precios: '/precios',
} as const

/**
 * Donde quedo el presupuesto: la primera pantalla que puede completar lo que le
 * falta.
 *
 * Tocar una fila de la pantalla 1 lleva ACA y no al resumen. Un borrador sin
 * cliente abierto en el resumen es una pantalla vacia y dos toques mas para
 * volver a donde estaba; lo que Fernando quiere al tocarlo es seguir cargando.
 *
 * La regla no se escribe de nuevo: sale de `faltaParaEmitir`, en el orden en
 * que esa funcion devuelve lo que falta. La misma funcion dice que falta y
 * adonde llevarlo, asi que no pueden desincronizarse.
 *
 * Uno que ya no es borrador va siempre al resumen: no hay nada que completar,
 * y el resumen es de donde salen el PDF y el modo cliente.
 *
 * Antes que todo eso: si el presupuesto no se puede calcular porque falta un
 * precio, va a la pantalla de precios, que es donde se arregla. Seguir
 * cargandolo no sirve de nada mientras el total no se pueda sacar.
 */
export function dondeQuedo(presupuesto: {
  id: string
  estado: EstadoPresupuesto
  falta: Falta[]
  fallaDeCalculo?: FallaDeCalculo
}): string {
  if (estaCongelado(presupuesto.estado)) return rutas.resumen(presupuesto.id)

  // Solo este motivo tiene adonde ir. Cualquier otro sigue el camino normal:
  // llevarlo a una pantalla que no arregla nada seria peor que no llevarlo.
  if (presupuesto.fallaDeCalculo?.motivo === 'falta_precio') return rutas.precios()

  switch (presupuesto.falta[0]?.requisito) {
    case 'cliente':
      return rutas.cliente(presupuesto.id)
    case 'muebles':
      return rutas.muebleNuevo(presupuesto.id)
    default:
      return rutas.resumen(presupuesto.id)
  }
}

/**
 * Las dos pantallas superpuestas viajan en el parametro de busqueda y no en
 * la ruta: asi el gesto de volver de iOS las cierra en vez de sacar a
 * Fernando de la pantalla en la que estaba.
 */
export const PARAM_CUERPO = 'cuerpo'

/**
 * La union y el extremo que estan abiertos, en la pantalla 4.
 *
 * Viajan igual que el cuerpo, y por el mismo motivo: son hojas, y el gesto de
 * volver de iOS tiene que cerrarlas en vez de sacar a Fernando de la pantalla.
 *
 * El valor lleva el tramo adentro —`0-1` es la segunda union del primer tramo,
 * `0-izq` la punta izquierda del primero— porque con la cocina en L hay dos
 * tramos y un indice solo no alcanza para decir cual.
 */
export const PARAM_UNION = 'union'
export const PARAM_EXTREMO = 'extremo'

/**
 * Misión 3: las hojas de medidas y de terminaciones, sobre la pantalla 4.
 *
 * Mismo mecanismo que `PARAM_CUERPO`: viajan en la URL para que el gesto de
 * volver de iOS las cierre. Van en un solo parametro con dos valores —y no
 * dos parametros booleanos como `PARAM_CUERPO`/`PARAM_UNION`— porque las dos
 * hojas ocupan la pantalla entera y nunca conviven: no hace falta distinguir
 * "las dos cerradas" de "las dos abiertas a la vez", que es un estado que no
 * puede pasar.
 */
export const PARAM_HOJA = 'hoja'
export const HOJA_MEDIDAS = 'medidas'
export const HOJA_TERMINACIONES = 'terminaciones'

/**
 * Historial de la lista de precios, sobre la pantalla 9.
 *
 * Va a secas, sin numero de version: si hace falta abrir una version concreta
 * se expande adentro de la hoja y no en la URL. Una hoja con estado propio en
 * la URL obliga a decidir que pasa al volver, y no hace falta.
 */
export const PARAM_HISTORIAL = 'historial'
export const ABIERTO = '1'
