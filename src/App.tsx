import { Outlet } from 'react-router-dom'
import { Contenido } from './superpuestas/Contenido'
import { Vista3D } from './superpuestas/Vista3D'

/**
 * Raiz del arbol de rutas. Las dos superpuestas viven aca arriba para que
 * puedan abrirse desde cualquier pantalla sin desmontarla.
 */
export function App() {
  return (
    <>
      <Outlet />
      <Contenido />
      <Vista3D />
    </>
  )
}
