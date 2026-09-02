import { Navigate, RouterProvider, createBrowserRouter } from 'react-router-dom'
import { App } from '../App'
import { Inicio } from '../pantallas/inicio/Inicio'
import { cargarInicio } from '../pantallas/inicio/cargador'
import { Cliente } from '../pantallas/cliente/Cliente'
import { cargarCliente } from '../pantallas/cliente/cargador'
import { Mueble } from '../pantallas/mueble/Mueble'
import { cargarMueble } from '../pantallas/mueble/cargador'
import { Cuerpos } from '../pantallas/cuerpos/Cuerpos'
import { cargarCuerpos } from '../pantallas/cuerpos/cargador'
import { Terminaciones } from '../pantallas/terminaciones/Terminaciones'
import { cargarTerminaciones } from '../pantallas/terminaciones/cargador'
import { Resumen } from '../pantallas/resumen/Resumen'
import { cargarResumen } from '../pantallas/resumen/cargador'
import { Precios } from '../pantallas/precios/Precios'
import { cargarPrecios } from '../pantallas/precios/cargador'
import { patrones } from './rutas'
import { Marco } from '../componentes/Marco'

// React Router 7 en modo datos: createBrowserRouter + RouterProvider.
// /precios es la primera ruta con loader: los datos se leen antes de renderizar,
// no en un useEffect que despues llama a setState.
const router = createBrowserRouter([
  {
    element: <App />,
    children: [
      {
        path: patrones.inicio,
        element: <Inicio />,
        loader: cargarInicio,
        HydrateFallback: Cargando,
        errorElement: <FalloDeInicio />,
      },
      {
        path: patrones.cliente,
        element: <Cliente />,
        loader: cargarCliente,
        HydrateFallback: CargandoCliente,
        errorElement: <FalloDeCliente />,
      },
      // La misma pantalla con y sin id: sin id esta creando el mueble, con id
      // lo esta editando. Un presupuesto sin muebles no tiene ningun id que
      // poner en la URL y es justo el caso al que hay que poder llegar.
      {
        path: patrones.muebleNuevo,
        element: <Mueble />,
        loader: cargarMueble,
        HydrateFallback: CargandoMueble,
        errorElement: <FalloDeMueble />,
      },
      {
        path: patrones.mueble,
        element: <Mueble />,
        loader: cargarMueble,
        HydrateFallback: CargandoMueble,
        errorElement: <FalloDeMueble />,
      },
      {
        path: patrones.cuerpos,
        element: <Cuerpos />,
        loader: cargarCuerpos,
        HydrateFallback: CargandoCuerpos,
        errorElement: <FalloDeCuerpos />,
      },
      {
        path: patrones.terminaciones,
        element: <Terminaciones />,
        loader: cargarTerminaciones,
        HydrateFallback: CargandoTerminaciones,
        errorElement: <FalloDeTerminaciones />,
      },
      {
        path: patrones.resumen,
        element: <Resumen />,
        loader: cargarResumen,
        HydrateFallback: CargandoResumen,
        errorElement: <FalloDeResumen />,
      },
      {
        path: patrones.precios,
        element: <Precios />,
        loader: cargarPrecios,
        // Sin esto, la primera carga de /precios muestra la pantalla vacia
        // mientras el loader lee IndexedDB. React Router lo avisa por consola.
        HydrateFallback: CargandoPrecios,
        errorElement: <FalloDePrecios />,
      },
      // SPIKE descartable de la tarea 4.1, no una pantalla del producto: por
      // eso no sale de patrones.ts como las demás. A propósito no hay ningún
      // botón ni enlace que lleve acá — se llega escribiendo la URL a mano.
      // `lazy` es lo que mantiene a @react-pdf/renderer fuera del chunk
      // inicial: el import() solo corre cuando alguien navega a esta ruta.
      // Se borra entera en la tarea 4.3.
      {
        path: '/dev/pdf',
        lazy: () => import('../dev/PruebaPdf.tsx').then((m) => ({ Component: m.PruebaPdf })),
      },
      { path: '*', element: <Navigate to={patrones.inicio} replace /> },
    ],
  },
])

function Cargando() {
  return (
    <Marco titulo="Presupuestos">
      <p className="mt-4 text-sm text-tinta-2">Cargando…</p>
    </Marco>
  )
}

function FalloDeInicio() {
  return (
    <Marco titulo="Presupuestos">
      <p className="mt-4 text-sm text-alerta">
        No se pudieron leer los presupuestos. Cerrá la app y volvé a abrirla.
      </p>
    </Marco>
  )
}

function CargandoCliente() {
  return (
    <Marco titulo="Cliente">
      <p className="mt-4 text-sm text-tinta-2">Cargando…</p>
    </Marco>
  )
}

function FalloDeCliente() {
  return (
    <Marco titulo="Cliente">
      <p className="mt-4 text-sm text-alerta">
        No se pudo abrir el presupuesto. Volvé a la lista y entrá de nuevo.
      </p>
    </Marco>
  )
}

function CargandoMueble() {
  return (
    <Marco titulo="Mueble">
      <p className="mt-4 text-sm text-tinta-2">Cargando…</p>
    </Marco>
  )
}

function FalloDeMueble() {
  return (
    <Marco titulo="Mueble">
      <p className="mt-4 text-sm text-alerta">
        No se pudo abrir el mueble. Volvé a la lista y entrá de nuevo.
      </p>
    </Marco>
  )
}

function CargandoCuerpos() {
  return (
    <Marco titulo="Secciones">
      <p className="mt-4 text-sm text-tinta-2">Cargando…</p>
    </Marco>
  )
}

function FalloDeCuerpos() {
  return (
    <Marco titulo="Secciones">
      <p className="mt-4 text-sm text-alerta">
        No se pudo abrir el mueble. Volvé a la lista y entrá de nuevo.
      </p>
    </Marco>
  )
}

function CargandoTerminaciones() {
  return (
    <Marco titulo="Terminaciones">
      <p className="mt-4 text-sm text-tinta-2">Cargando…</p>
    </Marco>
  )
}

function FalloDeTerminaciones() {
  return (
    <Marco titulo="Terminaciones">
      <p className="mt-4 text-sm text-alerta">
        No se pudo abrir el mueble. Volvé a la lista y entrá de nuevo.
      </p>
    </Marco>
  )
}

function CargandoResumen() {
  return (
    <Marco titulo="Resumen">
      <p className="mt-4 text-sm text-tinta-2">Cargando…</p>
    </Marco>
  )
}

function FalloDeResumen() {
  return (
    <Marco titulo="Resumen">
      <p className="mt-4 text-sm text-alerta">
        No se pudo abrir el presupuesto. Volvé a la lista y entrá de nuevo.
      </p>
    </Marco>
  )
}

function CargandoPrecios() {
  return (
    <Marco titulo="Precios">
      <p className="mt-4 text-sm text-tinta-2">Cargando…</p>
    </Marco>
  )
}

function FalloDePrecios() {
  return (
    <Marco titulo="Precios">
      <p className="mt-4 text-sm text-alerta">
        No se pudieron leer los precios. Cerrá la app y volvé a abrirla.
      </p>
    </Marco>
  )
}

export function Router() {
  return <RouterProvider router={router} />
}
