import { lazy, Suspense } from 'react'
import { useSearchParams } from 'react-router-dom'
import type { Mueble } from '../motor/motor.ts'
import type { Acabado, OrientacionEsquina } from '../datos/tipos.ts'
import { PARAM_VISTA, VISTA_3D } from '../rutas/rutas'

// Three.js —y sus addons, OrbitControls y RoomEnvironment incluidos— solo se
// descarga cuando esto se monta de verdad: `lazy()` no dispara el `import()`
// por estar referenciado, lo dispara el render. Como `Vista3D` corta antes con
// el `if` de abajo cuando el parametro no esta, tocar "Ver en 3D" es lo unico
// que lo pide. DECISIONES-TECNICAS §6.
const Escena3D = lazy(() => import('./Escena3D.tsx'))

/**
 * 6.7 Vista previa 3D. Pantalla completa, montada cuando aparece ?vista=3d.
 *
 * Necesita el mueble que se esta editando, asi que vive donde vive ese
 * estado: hoy solo la pantalla 4 lo pasa, con el mismo razonamiento que ya
 * dejo escrito App.tsx sobre la hoja de contenido en la 3.4 — un componente
 * que edita o dibuja el mueble no lo puede alcanzar desde mas arriba en el
 * arbol de rutas.
 */
export function Vista3D({
  mueble,
  acabadoExterior,
  orientacionEsquina,
  alAdjuntarCaptura,
}: {
  mueble: Mueble
  acabadoExterior: Acabado | undefined
  orientacionEsquina: OrientacionEsquina | undefined
  alAdjuntarCaptura: (dataUrlPng: string) => void
}) {
  const [parametros, ponerParametros] = useSearchParams()
  if (parametros.get(PARAM_VISTA) !== VISTA_3D) return null

  const cerrar = () => {
    const siguiente = new URLSearchParams(parametros)
    siguiente.delete(PARAM_VISTA)
    ponerParametros(siguiente)
  }

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-papel pb-[env(safe-area-inset-bottom)]">
      <header
        className="flex items-center justify-between gap-3 border-b border-linea px-4
                   pt-[calc(0.75rem+env(safe-area-inset-top))] pb-3"
      >
        <h2 className="text-lg font-semibold text-tinta">Vista 3D</h2>
        <button
          type="button"
          onClick={cerrar}
          className="tocable rounded-lg border border-linea bg-white px-3 text-sm text-tinta"
        >
          Cerrar
        </button>
      </header>

      <div className="min-h-0 flex-1">
        <Suspense fallback={<Cargando />}>
          <Escena3D
            mueble={mueble}
            acabadoExterior={acabadoExterior}
            orientacionEsquina={orientacionEsquina}
            alAdjuntarCaptura={alAdjuntarCaptura}
          />
        </Suspense>
      </div>
    </div>
  )
}

function Cargando() {
  return <p className="flex h-full items-center justify-center text-sm text-tinta-2">Cargando…</p>
}
