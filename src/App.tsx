import { Outlet } from 'react-router-dom'
import { Vista3D } from './superpuestas/Vista3D'

/**
 * Raiz del arbol de rutas.
 *
 * La vista 3D vive aca arriba para poder abrirse desde cualquier pantalla sin
 * desmontarla. La hoja de contenido tambien estaba aca, como andamiaje del hito
 * 0; se fue en la 3.4 a la pantalla 4, que es la duena del parametro `cuerpo`:
 * lo que la hoja edita es el mueble que esa pantalla tiene en la mano, y desde
 * aca arriba no lo puede alcanzar.
 */
export function App() {
  return (
    <>
      <Outlet />
      <Vista3D />
    </>
  )
}
