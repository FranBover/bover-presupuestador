import { Outlet } from 'react-router-dom'

/**
 * Raiz del arbol de rutas.
 *
 * La hoja de contenido estuvo aca como andamiaje del hito 0 y se fue en la
 * 3.4 a la pantalla 4, que es la duena del parametro `cuerpo`. La vista 3D
 * sigue el mismo camino en el hito 5: necesita el mueble que se esta editando,
 * y desde aca arriba no lo puede alcanzar, asi que cada pantalla que la ofrece
 * la monta ella misma. Hoy es solo Cuerpos.tsx.
 */
export function App() {
  return <Outlet />
}
