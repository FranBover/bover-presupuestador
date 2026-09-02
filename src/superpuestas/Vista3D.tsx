import { lazy, Suspense } from 'react'
import type { Mueble } from '../motor/motor.ts'
import type { Acabado, OrientacionEsquina } from '../datos/tipos.ts'

// Three.js —y sus addons, OrbitControls y RoomEnvironment incluidos— solo se
// descarga cuando esto se monta de verdad: `lazy()` no dispara el `import()`
// por estar referenciado, lo dispara el render. DECISIONES-TECNICAS §6.
const Escena3D = lazy(() => import('./Escena3D.tsx'))

/**
 * 6.7 → Misión 2. Fondo 3D permanente de la pantalla de Secciones.
 *
 * Hasta el hito 5 esto era una pantalla completa aparte, montada al tocar
 * "Ver en 3D" y cerrada con un boton propio (`?vista=3d`, ver
 * DECISIONES-TECNICAS §6). La Mision 2 unifica la experiencia: el mueble ya
 * no es una vista que se abre y se cierra, es el fondo permanente de la
 * pantalla de Secciones, y las herramientas de esa pantalla flotan encima en
 * paneles traslucidos. Por eso ya no hay parametro que lo abra ni boton que
 * lo cierre: se monta apenas entra Cuerpos.tsx y ocupa todo el viewport
 * detras de todo lo demas, en `z-0`.
 *
 * Sigue con carga diferida igual que antes: el `import()` de Three.js lo
 * dispara el render de este componente, y `Escena3D` solo se pide una vez,
 * al entrar a la pantalla, no una vez por toque de "Ver en 3D".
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
  return (
    <div className="fixed inset-0 z-0">
      <Suspense fallback={<Cargando />}>
        <Escena3D
          mueble={mueble}
          acabadoExterior={acabadoExterior}
          orientacionEsquina={orientacionEsquina}
          alAdjuntarCaptura={alAdjuntarCaptura}
        />
      </Suspense>
    </div>
  )
}

function Cargando() {
  return <p className="flex h-full items-center justify-center text-sm text-tinta-2">Cargando…</p>
}
