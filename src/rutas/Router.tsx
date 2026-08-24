import { Navigate, RouterProvider, createBrowserRouter } from 'react-router-dom'
import { App } from '../App'
import { Inicio } from '../pantallas/Inicio'
import { Cliente } from '../pantallas/Cliente'
import { Mueble } from '../pantallas/Mueble'
import { Cuerpos } from '../pantallas/Cuerpos'
import { Terminaciones } from '../pantallas/Terminaciones'
import { Resumen } from '../pantallas/Resumen'
import { Precios } from '../pantallas/Precios'
import { patrones } from './rutas'

// React Router 7 en modo datos: createBrowserRouter + RouterProvider.
// Sin loaders todavia; llegan con Dexie en el hito 2.
const router = createBrowserRouter([
  {
    element: <App />,
    children: [
      { path: patrones.inicio, element: <Inicio /> },
      { path: patrones.cliente, element: <Cliente /> },
      { path: patrones.mueble, element: <Mueble /> },
      { path: patrones.cuerpos, element: <Cuerpos /> },
      { path: patrones.terminaciones, element: <Terminaciones /> },
      { path: patrones.resumen, element: <Resumen /> },
      { path: patrones.precios, element: <Precios /> },
      { path: '*', element: <Navigate to={patrones.inicio} replace /> },
    ],
  },
])

export function Router() {
  return <RouterProvider router={router} />
}
