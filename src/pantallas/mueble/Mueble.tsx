import { useRef } from 'react'
import { useLoaderData, useNavigate } from 'react-router-dom'
import { Marco } from '../../componentes/Marco'
import { db, nuevoId } from '../../datos/db.ts'
import { guardarPresupuesto } from '../../datos/repositorios.ts'
import type { Arquetipo } from '../../datos/tipos.ts'
import { useAutoguardado } from '../../estado/useAutoguardado.ts'
import { rutas } from '../../rutas/rutas'
import type { DatosDeMueble } from './cargador.ts'
import { FormularioDeMedidas } from './FormularioDeMedidas.tsx'
import {
  aplicarPreset,
  cuerposQueSePierdenAlSalirDeEsquina,
  faltaParaContinuar,
  formularioDe,
  hayArquetipo,
  mismosCampos,
  muebleDelFormulario,
  muebleVacio,
  type FormularioMueble,
} from './logica.ts'
import { CONTINUAR, motivoDeFalta, TITULO } from './textos.ts'

/** Lo escrito, mas que mueble del presupuesto es. */
interface EstadoDeLaPantalla extends FormularioMueble {
  muebleId: string | null
}

/**
 * Pantalla 3 · Mueble.
 *
 * Define QUE mueble se esta cargando: arquetipo, medidas, espacio y ubicacion.
 * Es corta salvo por el caso de esquina.
 *
 * La misma pantalla con y sin `:idMueble`: sin id crea, con id edita. El mueble
 * se da de alta apenas se elige una tarjeta, y de ahi en mas escribe solo, con
 * el mismo autoguardado que ya corre en la pantalla 2.
 */
export function Mueble() {
  const { presupuesto, mueble, terminaciones } = useLoaderData() as DatosDeMueble
  const navegar = useNavigate()

  // El presupuesto se guarda entero en cada cambio, asi que hay que conservar la
  // ultima version escrita: la del loader queda vieja apenas se guarda una vez.
  const referenciaPresupuesto = useRef(presupuesto)
  const cuerposEnRiesgo = cuerposQueSePierdenAlSalirDeEsquina(mueble)

  const { estado, store, volcar } = useAutoguardado<EstadoDeLaPantalla>({
    inicial: () => ({ ...formularioDe(mueble), muebleId: mueble?.id ?? null }),
    interesa: (ahora, antes) => !mismosCampos(ahora, antes),
    guardar: async (actual) => {
      // Sin arquetipo no hay mueble que crear. Un presupuesto sin muebles es
      // trabajo empezado, no un error.
      if (!hayArquetipo(actual)) return

      const anterior = referenciaPresupuesto.current
      const existente = actual.muebleId
        ? anterior.muebles.find((m) => m.id === actual.muebleId)
        : undefined

      // muebleDelFormulario no reconstruye los tramos: respeta los cuerpos que
      // la pantalla 4 haya cargado y solo toca lo que es de esta pantalla.
      const base = existente ?? muebleVacio(nuevoId(), actual.arquetipo, terminaciones)
      const guardado = muebleDelFormulario(base, actual, nuevoId)

      const muebles = existente
        ? anterior.muebles.map((m) => (m.id === guardado.id ? guardado : m))
        : [...anterior.muebles, guardado]

      const { presupuesto: escrito } = await guardarPresupuesto(db, { ...anterior, muebles })
      referenciaPresupuesto.current = escrito
      // No dispara otro guardado: `interesa` solo mira los campos escritos.
      if (!actual.muebleId) store.setState({ muebleId: guardado.id })
    },
  })

  /** Cualquier campo del formulario, salvo elegir arquetipo: eso reinicia
   *  varios a la vez y ademas dispara la navegacion de un mueble nuevo (ver
   *  `elegirArquetipo`). Es la misma funcion que recibe `FormularioDeMedidas`
   *  por `alCambiar`. */
  function alCambiar(parcial: Partial<FormularioMueble>) {
    store.setState(parcial as Partial<EstadoDeLaPantalla>)
  }

  /**
   * Elegir una tarjeta crea el mueble y pone el id en la URL.
   *
   * El volcado y la navegacion van ACA y no adentro del autoguardado a
   * proposito. Tocar una tarjeta es el unico momento de la pantalla en el que
   * no hay un teclado abierto ni un campo a medio escribir: cambiar la ruta
   * remonta la pantalla, y hacerlo 400 ms despues, mientras Fernando tipea el
   * alto, le cerraria el teclado y se comeria las teclas que todavia no se
   * guardaron.
   *
   * Con el id en la URL, volver a la app suspendida en esta pantalla vuelve al
   * mueble que estaba cargando y no a uno nuevo.
   */
  async function elegirArquetipo(arquetipo: Arquetipo) {
    const eraNuevo = store.getState().muebleId === null
    store.setState(aplicarPreset(store.getState(), arquetipo))
    await volcar()

    const id = store.getState().muebleId
    if (eraNuevo && id) {
      void navegar(rutas.mueble(presupuesto.id, id), { replace: true })
    }
  }

  async function continuar() {
    // Lo pendiente se escribe antes de irse.
    await volcar()
    const id = store.getState().muebleId
    if (id) void navegar(rutas.cuerpos(presupuesto.id, id))
  }

  const falta = faltaParaContinuar(estado)

  return (
    <Marco
      titulo={TITULO}
      barra={
        <>
          <button
            type="button"
            onClick={() => void continuar()}
            disabled={falta !== null}
            className="tocable w-full rounded-xl bg-verde text-base font-semibold text-white
                       disabled:opacity-40"
          >
            {CONTINUAR}
          </button>
          {/* Por que no se puede seguir, con el numero adentro. Los brazos se
              validan aca desde la 3.6: antes la esquina se confirmaba con un
              boton aparte y Continuar no los miraba, asi que se salia de esta
              pantalla con la esquina elegida y sin esquina creada. */}
          {falta && <p className="mt-2 text-xs text-tinta-3">{motivoDeFalta(falta)}</p>}
        </>
      }
    >
      <div className="mt-4">
        <FormularioDeMedidas
          estado={estado}
          alCambiar={alCambiar}
          alElegirArquetipo={(arquetipo) => void elegirArquetipo(arquetipo)}
          cuerposEnRiesgo={cuerposEnRiesgo}
        />
      </div>
    </Marco>
  )
}
