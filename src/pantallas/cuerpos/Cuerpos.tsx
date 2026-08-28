import { useLoaderData } from 'react-router-dom'
import { Marco } from '../../componentes/Marco'
import type { TramoGuardado } from '../../datos/tipos.ts'
import type { DatosDeCuerpos } from './cargador.ts'
import { barraDeTramo, estadoDelTramo, type BloqueDeBarra } from './logica.ts'
import { contadorDeTramo, etiquetaDeBloque, TITULO, tituloDeTramo } from './textos.ts'

/**
 * Pantalla 4 · Cuerpos.
 *
 * La pantalla central del proyecto y la de mayor riesgo de diseno: es donde el
 * presupuesto deja de ser una entrega y pasa a ser una negociacion asistida,
 * con el cliente mirando la pantalla mientras Fernando escribe un ancho.
 *
 * Va en tres tareas. Esta es la primera: la barra proporcional, el contador y el
 * total en vivo. Las uniones y los extremos tocables son la 3.5; el contenido
 * del cuerpo, la 3.6.
 */
export function Cuerpos() {
  const { mueble } = useLoaderData() as DatosDeCuerpos

  return (
    <Marco titulo={TITULO}>
      <div className="mt-4 flex flex-col gap-6">
        {mueble.tramos.map((tramo, i) => (
          <Tramo
            key={i}
            tramo={tramo}
            indice={i}
            cantidad={mueble.tramos.length}
            profundidad={mueble.profundidad}
          />
        ))}
      </div>
    </Marco>
  )
}

/**
 * Un tramo: su titulo, su barra y —desde el punto 2— su contador.
 *
 * Con la cocina en L hay dos, uno arriba del otro. No hay perspectiva ni angulo:
 * ESPECIFICACION 10 decidio no construir una herramienta de dibujo, y dos barras
 * etiquetadas valen mas que un diagrama que parece un plano y no lo es.
 */
function Tramo({
  tramo,
  indice,
  cantidad,
  profundidad,
}: {
  tramo: TramoGuardado
  indice: number
  cantidad: number
  profundidad: number
}) {
  const barra = barraDeTramo(tramo, profundidad)
  const { titulo, aclaracion } = tituloDeTramo(indice, cantidad, tramo.anchoEspacio)
  // El contador sale de `anchoOcupado`, que es del motor. La pantalla no
  // recalcula esa cuenta: ya tiene adentro las uniones compartidas y el ancho
  // util del esquinero, incluido el arreglo de la 1.3.
  const contador = contadorDeTramo(estadoDelTramo(tramo, profundidad))

  return (
    <section>
      <h2 className="text-sm font-medium text-tinta">{titulo}</h2>
      {aclaracion && <p className="text-xs text-tinta-3">{aclaracion}</p>}
      <BarraProporcional barra={barra} />
      <p className={`mt-1 text-xs ${contador.esAviso ? 'text-alerta' : 'text-tinta-2'}`}>
        {contador.texto}
      </p>
    </section>
  )
}

/**
 * La barra proporcional.
 *
 * Cada bloque ocupa lo suyo en proporcion AL ANCHO DE LA PARED, no a la suma de
 * los cuerpos: lo que se ve libre a la derecha es la pared que falta llenar.
 *
 * Cuando los cuerpos se pasan, la escala pasa a ser el ocupado y aparece la
 * marca de la pared adentro de la barra: los bloques la cruzan y se ve por
 * cuanto. No se esconde ni se bloquea, que es lo que pide CLAUDE.md.
 */
function BarraProporcional({ barra }: { barra: ReturnType<typeof barraDeTramo> }) {
  const seExcedio = barra.pared < 100

  if (barra.escala <= 0) {
    return (
      <div
        className="mt-2 h-14 rounded-lg border border-dashed border-linea bg-white/50"
        aria-hidden
      />
    )
  }

  return (
    <div className="relative mt-2 h-14 overflow-hidden rounded-lg border border-linea bg-white">
      <div className="flex h-full">
        {barra.bloques.map((bloque) => (
          <Bloque key={bloque.cuerpoId} bloque={bloque} />
        ))}
        {barra.libre > 0 && (
          // Lo libre no es un bloque: es la pared que se ve entre lo cargado y
          // el final. Va rayado para que no se lea como una seccion mas.
          <div
            style={{ width: `${barra.libre}%` }}
            className="h-full bg-[repeating-linear-gradient(135deg,transparent,transparent_5px,var(--color-linea)_5px,var(--color-linea)_6px)]"
            aria-hidden
          />
        )}
      </div>

      {seExcedio && (
        // Donde termina la pared. Todo lo que queda a la derecha se paso.
        <div
          style={{ left: `${barra.pared}%` }}
          className="pointer-events-none absolute inset-y-0 w-0.5 -translate-x-1/2 bg-alerta"
          aria-hidden
        />
      )}
    </div>
  )
}

function Bloque({ bloque }: { bloque: BloqueDeBarra }) {
  return (
    <div
      style={{ width: `${bloque.porcentaje}%` }}
      className="flex h-full min-w-0 items-center justify-center border-r border-linea
                 bg-papel px-1 last:border-r-0"
    >
      <span className="truncate text-xs text-tinta-2">
        {etiquetaDeBloque(bloque.tipo, bloque.cm)}
      </span>
    </div>
  )
}
