/**
 * Constructores de URL. Ningun componente escribe una ruta a mano:
 * si manana cambia el esquema, cambia solamente este archivo.
 */

const id = (valor: string) => encodeURIComponent(valor)

export const rutas = {
  inicio: () => '/',
  cliente: (idPresupuesto: string) => `/presupuesto/${id(idPresupuesto)}/cliente`,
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
  mueble: '/presupuesto/:idPresupuesto/mueble/:idMueble',
  cuerpos: '/presupuesto/:idPresupuesto/mueble/:idMueble/cuerpos',
  terminaciones: '/presupuesto/:idPresupuesto/mueble/:idMueble/terminaciones',
  resumen: '/presupuesto/:idPresupuesto/resumen',
  precios: '/precios',
} as const

/**
 * Las dos pantallas superpuestas viajan en el parametro de busqueda y no en
 * la ruta: asi el gesto de volver de iOS las cierra en vez de sacar a
 * Fernando de la pantalla en la que estaba.
 */
export const PARAM_CUERPO = 'cuerpo'
export const PARAM_VISTA = 'vista'
export const VISTA_3D = '3d'

/**
 * Historial de la lista de precios, sobre la pantalla 9.
 *
 * Va a secas, sin numero de version: si hace falta abrir una version concreta
 * se expande adentro de la hoja y no en la URL. Una hoja con estado propio en
 * la URL obliga a decidir que pasa al volver, y no hace falta.
 */
export const PARAM_HISTORIAL = 'historial'
export const ABIERTO = '1'
