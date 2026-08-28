import { useMemo, useRef } from 'react'
import { useLoaderData, useNavigate, useSearchParams } from 'react-router-dom'
import { Marco } from '../../componentes/Marco'
import { db, nuevoId } from '../../datos/db.ts'
import { guardarPresupuesto } from '../../datos/repositorios.ts'
import type { MuebleGuardado, TramoGuardado } from '../../datos/tipos.ts'
import { comoListaDelMotor, intentarTotalEfectivo, type Intento } from '../../datos/totales.ts'
import { useAutoguardado } from '../../estado/useAutoguardado.ts'
import { avisoDeFalla, formatearPesos } from '../../formato.ts'
import { PARAM_CUERPO, rutas } from '../../rutas/rutas'
import type { DatosDeCuerpos } from './cargador.ts'
import { HojaDeCuerpo } from './HojaDeCuerpo.tsx'
import {
  alEscribirAncho,
  barraDeTramo,
  conCuerpoAgregado,
  conCuerpoBorrado,
  estadoDelTramo,
  filasDeTramo,
  type AnchoEscrito,
  type BloqueDeBarra,
  type FilaDeLista,
} from './logica.ts'
import {
  AGREGAR,
  agregarEnLaPared,
  contadorDeTramo,
  CONTINUAR,
  enCentimetros,
  ESTADO_DE_EXTREMO,
  ESTADO_DE_UNION,
  etiquetaDeBloque,
  ETIQUETA_TOTAL,
  NOMBRE_DE_LADO,
  NOMBRE_DE_TIPO,
  TITULO,
  TITULO_DE_LA_LISTA,
  tituloDeUnion,
  tituloDeTramo,
  TOTAL_EN_CERO,
} from './textos.ts'

/** Lo que la pantalla tiene entre manos. */
interface EstadoDeLaPantalla {
  mueble: MuebleGuardado
  /**
   * Lo que hay tipeado en el campo de ancho de la hoja, que no siempre es un
   * ancho: puede estar vacio a mitad de un borrado. Vive en el estado de la
   * pantalla y no en la hoja para que cerrarla y volver a abrirla no se coma la
   * ultima tecla, y para que el mueble y lo escrito cambien juntos.
   */
  anchoEscrito: AnchoEscrito | null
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
  const { presupuesto, mueble, lista, acabados } = useLoaderData() as DatosDeCuerpos
  const navegar = useNavigate()

  // El presupuesto se guarda entero en cada cambio, asi que hay que conservar la
  // ultima version escrita: la del loader queda vieja apenas se guarda una vez.
  const [parametros, ponerParametros] = useSearchParams()
  const referenciaPresupuesto = useRef(presupuesto)

  const { estado, store, volcar } = useAutoguardado<EstadoDeLaPantalla>({
    inicial: () => ({ mueble, anchoEscrito: null }),
    interesa: (ahora, antes) => ahora.mueble !== antes.mueble,
    guardar: async (actual) => {
      const anterior = referenciaPresupuesto.current
      const muebles = anterior.muebles.map((m) => (m.id === actual.mueble.id ? actual.mueble : m))
      const { presupuesto: escrito } = await guardarPresupuesto(db, { ...anterior, muebles })
      referenciaPresupuesto.current = escrito
    },
  })

  function agregarCuerpo(indiceTramo: number) {
    store.setState({ mueble: conCuerpoAgregado(store.getState().mueble, indiceTramo, nuevoId()) })
  }

  function escribirAncho(cuerpoId: string, texto: string) {
    const { mueble: conElAncho, escrito } = alEscribirAncho(
      store.getState().mueble,
      cuerpoId,
      texto,
    )
    store.setState({ mueble: conElAncho, anchoEscrito: escrito })
  }

  function borrarCuerpo(cuerpoId: string) {
    store.setState({
      mueble: conCuerpoBorrado(store.getState().mueble, cuerpoId),
      anchoEscrito: null,
    })
  }

  async function continuar() {
    // Lo pendiente se escribe antes de irse.
    await volcar()
    void navegar(rutas.terminaciones(presupuesto.id, estado.mueble.id))
  }

  /** Tocar un bloque abre su hoja. En la 3.6 esa hoja es la de contenido. */
  function abrirCuerpo(cuerpoId: string) {
    const siguiente = new URLSearchParams(parametros)
    siguiente.set(PARAM_CUERPO, cuerpoId)
    ponerParametros(siguiente)
  }

  const tramos = estado.mueble.tramos

  // El total sale del motor EN MEMORIA, no de lo que quedo guardado: el guardado
  // tiene 400 ms de espera y el numero tiene que moverse con la tecla, no cuatro
  // decimas despues, que es justo el rato en el que el cliente esta mirando.
  //
  // Cuesta 0,1 ms por mueble con el plan de corte adentro, asi que correrlo en
  // cada tecla es gratis. La lista es la misma que despues usa
  // guardarPresupuesto: si fueran dos, el numero que Fernando muestra y el que
  // queda escrito podrian no ser el mismo.
  const intento = useMemo(
    () =>
      intentarTotalEfectivo(
        {
          ...presupuesto,
          muebles: presupuesto.muebles.map((m) => (m.id === estado.mueble.id ? estado.mueble : m)),
        },
        comoListaDelMotor(lista),
        acabados,
      ),
    [presupuesto, estado.mueble, lista, acabados],
  )

  return (
    <Marco
      titulo={TITULO}
      barra={
        <>
          {/* La franja fija de informacion. El total NO es una accion y no se
              puede ir nunca: es lo que convierte el presupuesto en una
              negociacion asistida, y desaparecer justo cuando Fernando escribe
              un ancho seria irse en el unico momento en que hace falta. */}
          <TotalEnVivo intento={intento} />

          {/* La fila que rota. Un boton por pared: con la cocina en L hay dos
              barras y un solo "agregar" no podria decir a cual de las dos va.
              Por eso con dos paredes Continuar baja a su propia fila: tres
              botones en una sola dejan 114 px cada uno en un telefono de 390, y
              "Agregar en la pared 1" no entra. La barra crece 52 px, pero para
              un mueble dado no cambia mas de alto, que es lo que la 2.4 pedia. */}
          <div className="mt-2 flex gap-2">
            {tramos.map((_, i) => (
              <button
                key={i}
                type="button"
                onClick={() => agregarCuerpo(i)}
                className="tocable flex-1 rounded-xl border border-verde bg-white px-2 text-base
                           font-medium text-verde"
              >
                {tramos.length === 1 ? AGREGAR : agregarEnLaPared(i)}
              </button>
            ))}
            {tramos.length === 1 && (
              <button
                type="button"
                onClick={() => void continuar()}
                className="tocable flex-1 rounded-xl bg-verde px-2 text-base font-semibold text-white"
              >
                {CONTINUAR}
              </button>
            )}
          </div>

          {tramos.length !== 1 && (
            <button
              type="button"
              onClick={() => void continuar()}
              className="tocable mt-2 w-full rounded-xl bg-verde px-2 text-base font-semibold
                         text-white"
            >
              {CONTINUAR}
            </button>
          )}
        </>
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
            alTocar={abrirCuerpo}
          />
        ))}
      </div>

      <HojaDeCuerpo
        mueble={estado.mueble}
        escrito={estado.anchoEscrito}
        alCambiarAncho={escribirAncho}
        alBorrar={borrarCuerpo}
      />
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
  alTocar,
}: {
  tramo: TramoGuardado
  indice: number
  cantidad: number
  profundidad: number
  alTocar: (cuerpoId: string) => void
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
      <BarraProporcional barra={barra} alTocar={alTocar} />
      <p className={`mt-1 text-xs ${contador.esAviso ? 'text-alerta' : 'text-tinta-2'}`}>
        {contador.texto}
      </p>
      {tramo.cuerpos.length > 0 && (
        <ListaDeLaPared filas={filasDeTramo(tramo, profundidad)} alTocarCuerpo={alTocar} />
      )}
    </section>
  )
}

/**
 * La pared de punta a punta, en filas tocables.
 *
 * La barra es para leer y esta lista es para tocar: hacen lo mismo, y existen
 * las dos porque un bloque de 26 px se lee pero no se toca. Acá cada fila mide
 * el ancho de la pantalla y ninguna baja de 44 px, que era el problema abierto
 * mas importante que dejo la 3.4.
 *
 * El orden no es decorativo: leida de arriba abajo, la lista ES la pared.
 */
function ListaDeLaPared({
  filas,
  alTocarCuerpo,
}: {
  filas: FilaDeLista[]
  alTocarCuerpo: (cuerpoId: string) => void
}) {
  return (
    <div className="mt-3">
      <h3 className="text-xs text-tinta-3">{TITULO_DE_LA_LISTA}</h3>
      <ul className="mt-1 overflow-hidden rounded-lg border border-linea bg-white">
        {filas.map((fila) => {
          if (fila.clase === 'cuerpo') {
            return (
              <li key={`c-${fila.cuerpo.id}`} className="border-b border-linea last:border-b-0">
                <button
                  type="button"
                  onClick={() => alTocarCuerpo(fila.cuerpo.id)}
                  className="tocable min-h-14 w-full justify-between px-3 text-left"
                >
                  <span className="text-base text-tinta">{NOMBRE_DE_TIPO[fila.cuerpo.tipo]}</span>
                  <span className="text-sm text-tinta-2">{enCentimetros(fila.cm)} cm</span>
                </button>
              </li>
            )
          }

          const clave = fila.clase === 'extremo' ? `e-${fila.lado}` : `u-${fila.indice}`
          const titulo =
            fila.clase === 'extremo' ? NOMBRE_DE_LADO[fila.lado] : tituloDeUnion(fila.indice)
          const estado =
            fila.clase === 'extremo'
              ? ESTADO_DE_EXTREMO[fila.estado].nombre
              : ESTADO_DE_UNION[fila.union].nombre

          return (
            <li key={clave} className="border-b border-linea last:border-b-0 bg-papel">
              <div className="tocable min-h-11 w-full justify-between px-3">
                <span className="text-sm text-tinta-2">{titulo}</span>
                <span className="text-sm text-tinta">{estado}</span>
              </div>
            </li>
          )
        })}
      </ul>
    </div>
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
function BarraProporcional({
  barra,
  alTocar,
}: {
  barra: ReturnType<typeof barraDeTramo>
  alTocar: (cuerpoId: string) => void
}) {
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
          <Bloque key={bloque.cuerpoId} bloque={bloque} alTocar={alTocar} />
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

/**
 * Un bloque de la barra: el cuerpo, tocable.
 *
 * ESPECIFICACION 6.4 dice que tocarlo abre la pantalla de contenido, que es la
 * 3.6. Por ahora abre la hoja `?cuerpo=<id>` con el ancho y el borrar, y esa
 * misma hoja es la que despues crece.
 *
 * El alto de la barra —56 px— es lo que le da los 44 px tocables aunque el
 * bloque sea angosto. Un cuerpo de 20 cm en una pared de 300 mide 26 px de
 * ancho, o sea menos que un dedo, y eso queda anotado como lo primero que hay
 * que mirar en el telefono.
 */
function Bloque({
  bloque,
  alTocar,
}: {
  bloque: BloqueDeBarra
  alTocar: (cuerpoId: string) => void
}) {
  return (
    <button
      type="button"
      onClick={() => alTocar(bloque.cuerpoId)}
      style={{ width: `${bloque.porcentaje}%` }}
      className="flex h-full min-w-0 items-center justify-center border-r border-linea
                 bg-papel px-1 last:border-r-0"
    >
      <span className="truncate text-xs text-tinta-2">
        {etiquetaDeBloque(bloque.tipo, bloque.cm)}
      </span>
    </button>
  )
}

/**
 * El total en efectivo del presupuesto, en vivo.
 *
 * La franja de arriba de la barra, la que nunca cambia de contenido ni de alto.
 * Es lo que la 2.4 dejo anotado que hacia falta y el patron de la barra
 * contextual no daba: informacion que permanece, con las acciones rotando
 * alrededor.
 *
 * Sigue visible con el teclado abierto porque la barra entera se apoya en
 * `var(--teclado)`, que sale de `visualViewport`. Ese trabajo de la 2.4 se cobra
 * exactamente aca: Fernando escribe un ancho, el cliente mira, y el precio se
 * mueve.
 *
 * Cuando el calculo falla, el manejo es el mismo de la pantalla 1 —el texto sale
 * de `avisoDeFalla`, que se mudo a formato.ts para no escribirlo dos veces— y el
 * numero se apaga: es el ultimo que se pudo sacar y ya no corresponde a ningun
 * precio real.
 */
function TotalEnVivo({ intento }: { intento: Intento }) {
  const falla = avisoDeFalla(intento.ok ? undefined : intento.falla)
  const total = intento.ok ? intento.total : null

  return (
    <div>
      <div className="flex items-baseline justify-between gap-3">
        <span className="text-sm text-tinta-2">{ETIQUETA_TOTAL}</span>
        <span
          className={`text-2xl font-semibold tabular-nums ${falla ? 'text-tinta-3' : 'text-tinta'}`}
        >
          {total === null ? '—' : `$${formatearPesos(total)}`}
        </span>
      </div>
      {falla && (
        <p className="mt-0.5 text-xs text-alerta">
          <strong>{falla.titulo}</strong> {falla.accion}
        </p>
      )}
      {!falla && total === 0 && <p className="mt-0.5 text-xs text-tinta-3">{TOTAL_EN_CERO}</p>}
    </div>
  )
}
