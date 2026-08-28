import { useEffect, useRef, useState } from 'react'
import { useLoaderData } from 'react-router-dom'
import { createStore, useStore } from 'zustand'
import { Marco } from '../../componentes/Marco'
import { db, nuevoId } from '../../datos/db.ts'
import { guardarPresupuesto } from '../../datos/repositorios.ts'
import type { MuebleGuardado, TramoGuardado } from '../../datos/tipos.ts'
import {
  cicloDelNavegador,
  iniciarAutoguardado,
  type Autoguardado,
} from '../../estado/autoguardado.ts'
import type { DatosDeCuerpos } from './cargador.ts'
import { barraDeTramo, conCuerpoAgregado, estadoDelTramo, type BloqueDeBarra } from './logica.ts'
import {
  AGREGAR,
  agregarEnLaPared,
  contadorDeTramo,
  etiquetaDeBloque,
  TITULO,
  tituloDeTramo,
} from './textos.ts'

/** Lo que la pantalla tiene entre manos. */
interface EstadoDeLaPantalla {
  mueble: MuebleGuardado
}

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
  const { presupuesto, mueble } = useLoaderData() as DatosDeCuerpos

  // Un store propio de la pantalla, igual que en las pantallas 2 y 3:
  // iniciarAutoguardado pide getState y subscribe, que el estado de React no da.
  const [store] = useState(() => createStore<EstadoDeLaPantalla>(() => ({ mueble })))
  const estado = useStore(store)

  // El presupuesto se guarda entero en cada cambio, asi que hay que conservar la
  // ultima version escrita: la del loader queda vieja apenas se guarda una vez.
  const referenciaPresupuesto = useRef(presupuesto)
  const referenciaAuto = useRef<Autoguardado | null>(null)

  useEffect(() => {
    async function persistir(actual: EstadoDeLaPantalla) {
      const anterior = referenciaPresupuesto.current
      const muebles = anterior.muebles.map((m) => (m.id === actual.mueble.id ? actual.mueble : m))
      const { presupuesto: escrito } = await guardarPresupuesto(db, { ...anterior, muebles })
      referenciaPresupuesto.current = escrito
    }

    const auto = iniciarAutoguardado<EstadoDeLaPantalla>({
      store,
      guardar: persistir,
      interesa: (ahora, antes) => ahora.mueble !== antes.mueble,
      // El volcado del ciclo de vida. En iOS no es opcional: si entra una
      // llamada mientras escribe un ancho, Safari suspende la app y el debounce
      // pendiente se muere con ella.
      ciclo: cicloDelNavegador,
    })
    referenciaAuto.current = auto

    return () => {
      // Salir de la pantalla tambien vuelca: el gesto de volver de iOS no pasa
      // por el boton y no puede perder el ultimo ancho.
      void auto.volcar().then(() => auto.detener())
    }
  }, [store])

  function agregarCuerpo(indiceTramo: number) {
    store.setState({ mueble: conCuerpoAgregado(store.getState().mueble, indiceTramo, nuevoId()) })
  }

  const tramos = estado.mueble.tramos

  return (
    <Marco
      titulo={TITULO}
      barra={
        // La fila que rota. Un boton por pared: con la cocina en L hay dos
        // barras y un solo "agregar" no podria decir a cual de las dos va.
        <div className="flex gap-2">
          {tramos.map((_, i) => (
            <button
              key={i}
              type="button"
              onClick={() => agregarCuerpo(i)}
              className="tocable flex-1 rounded-xl border border-verde bg-white text-base
                         font-medium text-verde"
            >
              {tramos.length === 1 ? AGREGAR : agregarEnLaPared(i)}
            </button>
          ))}
        </div>
      }
    >
      <div className="mt-4 flex flex-col gap-6">
        {tramos.map((tramo, i) => (
          <Tramo
            key={i}
            tramo={tramo}
            indice={i}
            cantidad={tramos.length}
            profundidad={estado.mueble.profundidad}
          />
        ))}
      </div>
    </Marco>
  )
}

/**
 * Un tramo: su titulo, su barra y su contador.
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
        // Lo que se paso de la pared, teñido. La linea sola se lee como una
        // division mas entre secciones; el paño rojo se ve de un vistazo, que
        // es lo unico que Fernando va a hacer con el cliente delante.
        <div
          style={{ left: `${barra.pared}%`, right: 0 }}
          className="pointer-events-none absolute inset-y-0 bg-alerta/15"
          aria-hidden
        />
      )}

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
