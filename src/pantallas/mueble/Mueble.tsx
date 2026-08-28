import { useEffect, useRef, useState } from 'react'
import { useLoaderData, useNavigate } from 'react-router-dom'
import { createStore, useStore } from 'zustand'
import { Campo } from '../../componentes/Campo'
import { Marco } from '../../componentes/Marco'
import { SelloConfianza } from '../../componentes/SelloConfianza'
import { db, nuevoId } from '../../datos/db.ts'
import { guardarPresupuesto } from '../../datos/repositorios.ts'
import type { Arquetipo } from '../../datos/tipos.ts'
import {
  cicloDelNavegador,
  iniciarAutoguardado,
  type Autoguardado,
} from '../../estado/autoguardado.ts'
import { rutas } from '../../rutas/rutas'
import type { DatosDeMueble } from './cargador.ts'
import {
  aplicarPreset,
  ARQUETIPOS,
  esquinaDelFormulario,
  extremosDe,
  formularioDe,
  hayArquetipo,
  laEsquinaEntra,
  mismosCampos,
  muebleDelFormulario,
  muebleVacio,
  presetDe,
  type FormularioMueble,
  type LadoPared,
  type Ubicacion,
} from './logica.ts'
import {
  ANCHO_DESDE_LOS_BRAZOS,
  AYUDA_ANCHO_ESPACIO,
  AYUDA_BRAZOS,
  AYUDA_NOMBRE,
  avisoDeEsquina,
  CONTINUAR,
  CREAR_ESQUINA,
  ESQUINA_YA_CREADA,
  ESQUINERO_CREADO,
  ETIQUETAS,
  explicacionDePreset,
  FALTA_EL_LADO,
  resumenDeEsquina,
  resumenDeExtremos,
  selloDePreset,
  SIN_ARQUETIPO,
  TITULO,
  UBICACIONES,
} from './textos.ts'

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

  // Un store propio de la pantalla, igual que en la pantalla 2:
  // iniciarAutoguardado pide getState y subscribe, que el estado de React no da.
  const [store] = useState(() =>
    createStore<EstadoDeLaPantalla>(() => ({
      ...formularioDe(mueble),
      muebleId: mueble?.id ?? null,
    })),
  )
  const estado = useStore(store)

  // El presupuesto se guarda entero en cada cambio, asi que hay que conservar la
  // ultima version escrita: la del loader queda vieja apenas se guarda una vez.
  const referenciaPresupuesto = useRef(presupuesto)
  const referenciaAuto = useRef<Autoguardado | null>(null)

  useEffect(() => {
    async function persistir(actual: EstadoDeLaPantalla) {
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
    }

    const auto = iniciarAutoguardado<EstadoDeLaPantalla>({
      store,
      guardar: persistir,
      interesa: (ahora, antes) => !mismosCampos(ahora, antes),
      // El volcado del ciclo de vida. En iOS no es opcional: si entra una
      // llamada mientras escribe una medida, Safari suspende la app y el
      // debounce pendiente se muere con ella.
      ciclo: cicloDelNavegador,
    })
    referenciaAuto.current = auto

    return () => {
      // Salir de la pantalla tambien vuelca: el gesto de volver de iOS no pasa
      // por el boton y no puede perder la ultima medida.
      void auto.volcar().then(() => auto.detener())
    }
  }, [store, terminaciones])

  function escribir(campo: keyof FormularioMueble, valor: string) {
    store.setState({ [campo]: valor } as Partial<EstadoDeLaPantalla>)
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
    await referenciaAuto.current?.volcar()

    const id = store.getState().muebleId
    if (eraNuevo && id) {
      void navegar(rutas.mueble(presupuesto.id, id), { replace: true })
    }
  }

  function elegirUbicacion(ubicacion: Ubicacion) {
    // Cambiar de ubicacion olvida el lado: el de la alacena anterior no dice
    // nada de esta.
    store.setState({ ubicacion, ladoPared: null })
  }

  async function continuar() {
    // Lo pendiente se escribe antes de irse.
    await referenciaAuto.current?.volcar()
    const id = store.getState().muebleId
    if (id) void navegar(rutas.cuerpos(presupuesto.id, id))
  }

  const preset = estado.arquetipo ? presetDe(estado.arquetipo) : null
  const extremos = extremosDe(estado.ubicacion, estado.ladoPared)

  const enEsquina = estado.ubicacion === 'esquina'
  const esquina = enEsquina ? esquinaDelFormulario(estado) : null
  const avisoEsquina = avisoDeEsquina(esquina)
  const esquinaLista = esquina !== null && laEsquinaEntra(esquina)

  return (
    <Marco
      titulo={TITULO}
      barra={
        <>
          <button
            type="button"
            onClick={() => void continuar()}
            disabled={!estado.arquetipo}
            className="tocable w-full rounded-xl bg-verde text-base font-semibold text-white
                       disabled:opacity-40"
          >
            {CONTINUAR}
          </button>
          {!estado.arquetipo && <p className="mt-2 text-xs text-tinta-3">{SIN_ARQUETIPO}</p>}
        </>
      }
    >
      <div className="mt-4 flex flex-col gap-4">
        <div>
          <p className="text-sm text-tinta-2">{ETIQUETAS.arquetipo}</p>
          <div
            role="radiogroup"
            aria-label={ETIQUETAS.arquetipo}
            className="mt-2 grid grid-cols-2 gap-2"
          >
            {ARQUETIPOS.map((p) => (
              <TarjetaDeArquetipo
                key={p.arquetipo}
                arquetipo={p.arquetipo}
                nombre={p.nombre}
                medidas={medidasDelPreset(p.alto, p.profundidad)}
                elegido={estado.arquetipo === p.arquetipo}
                alElegir={(a) => void elegirArquetipo(a)}
              />
            ))}
          </div>
        </div>

        {/* Todo lo de abajo solo tiene sentido con un mueble elegido. Antes de
            eso la pantalla es la grilla y nada mas. */}
        {preset && (
          <>
            {/* El origen de las medidas, a un toque. Dos de los seis presets
                salen de un presupuesto real y los otros de una lectura del
                cuaderno que nadie confirmo. */}
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
              <SelloConfianza
                confianza={preset.confianza}
                texto={selloDePreset(preset.confianza)}
                explicacion={explicacionDePreset(preset.confianza)}
                detalle={preset.origen}
              />
            </div>

            <Campo
              etiqueta={ETIQUETAS.nombre}
              valor={estado.nombre}
              alCambiar={(valor) => escribir('nombre', valor)}
              autoCapitalize="words"
              ayuda={AYUDA_NOMBRE}
            />

            <div className="flex gap-3">
              <div className="flex-1">
                <Campo
                  etiqueta={ETIQUETAS.alto}
                  valor={estado.alto}
                  alCambiar={(valor) => escribir('alto', valor)}
                  inputMode="numeric"
                />
              </div>
              <div className="flex-1">
                <Campo
                  etiqueta={ETIQUETAS.profundidad}
                  valor={estado.profundidad}
                  alCambiar={(valor) => escribir('profundidad', valor)}
                  inputMode="numeric"
                />
              </div>
            </div>

            {enEsquina ? (
              <p className="text-xs text-tinta-3">{ANCHO_DESDE_LOS_BRAZOS}</p>
            ) : (
              <Campo
                etiqueta={ETIQUETAS.anchoEspacio}
                valor={estado.anchoEspacio}
                alCambiar={(valor) => escribir('anchoEspacio', valor)}
                inputMode="numeric"
                ayuda={AYUDA_ANCHO_ESPACIO}
              />
            )}

            {/* La ubicacion va ULTIMA, como los campos de empresa en la
                pantalla 2: lo que aparece y desaparece —el lado de la pared,
                los dos brazos— tiene que crecer hacia abajo y no empujar lo
                que Fernando esta tocando. */}
            <div>
              <p className="text-sm text-tinta-2">{ETIQUETAS.ubicacion}</p>
              <div
                role="radiogroup"
                aria-label={ETIQUETAS.ubicacion}
                className="mt-1 grid grid-cols-2 gap-2"
              >
                {(Object.keys(UBICACIONES) as Ubicacion[]).map((u) => (
                  <BotonDeOpcion
                    key={u}
                    etiqueta={UBICACIONES[u]}
                    elegido={estado.ubicacion === u}
                    alElegir={() => elegirUbicacion(u)}
                  />
                ))}
              </div>

              {estado.ubicacion === 'contra_pared' && (
                <div className="mt-3">
                  <p className="text-sm text-tinta-2">{ETIQUETAS.ladoPared}</p>
                  <div
                    role="radiogroup"
                    aria-label={ETIQUETAS.ladoPared}
                    className="mt-1 flex gap-2"
                  >
                    {(['izquierda', 'derecha'] as LadoPared[]).map((lado) => (
                      <BotonDeOpcion
                        key={lado}
                        etiqueta={ETIQUETAS[lado]}
                        elegido={estado.ladoPared === lado}
                        alElegir={() => store.setState({ ladoPared: lado })}
                      />
                    ))}
                  </div>
                  {estado.ladoPared === null && (
                    <p className="mt-1 text-xs text-tinta-3">{FALTA_EL_LADO}</p>
                  )}
                </div>
              )}

              {/* Los dos brazos, desde el vertice. Van al final de todo: es lo
                  que aparece y desaparece, y abajo no hay nada que empujar. */}
              {enEsquina && (
                <div className="mt-3">
                  <div className="flex gap-3">
                    <div className="flex-1">
                      <Campo
                        etiqueta={ETIQUETAS.brazoA}
                        valor={estado.brazoA}
                        alCambiar={(valor) => escribir('brazoA', valor)}
                        inputMode="numeric"
                      />
                    </div>
                    <div className="flex-1">
                      <Campo
                        etiqueta={ETIQUETAS.brazoB}
                        valor={estado.brazoB}
                        alCambiar={(valor) => escribir('brazoB', valor)}
                        inputMode="numeric"
                      />
                    </div>
                  </div>
                  <p className="mt-1 text-xs text-tinta-3">{AYUDA_BRAZOS}</p>

                  {avisoEsquina && <p className="mt-2 text-xs text-alerta">{avisoEsquina}</p>}

                  {/* El resumen sale ANTES de confirmar, con los numeros ya
                      hechos: la app esta por crear dos tramos y un cuerpo que
                      Fernando no puso, y tiene que poder verlo primero. */}
                  {esquinaLista && esquina && (
                    <div className="mt-2 space-y-0.5">
                      {resumenDeEsquina(esquina).map((linea) => (
                        <p key={linea} className="text-xs text-tinta-2">
                          {linea}
                        </p>
                      ))}
                    </div>
                  )}

                  {estado.esquinaConfirmada ? (
                    <p className="mt-2 text-xs text-tinta-2">{ESQUINERO_CREADO}</p>
                  ) : (
                    <button
                      type="button"
                      disabled={!esquinaLista}
                      onClick={() => store.setState({ esquinaConfirmada: true })}
                      className="tocable mt-2 w-full rounded-lg border border-verde bg-white
                                 text-base font-medium text-verde disabled:opacity-40"
                    >
                      {CREAR_ESQUINA}
                    </button>
                  )}
                </div>
              )}

              {!enEsquina && estado.esquinaConfirmada && (
                <p className="mt-2 text-xs text-tinta-2">{ESQUINA_YA_CREADA}</p>
              )}

              {estado.ubicacion !== null && (
                <p className="mt-2 text-xs text-tinta-2">
                  {resumenDeExtremos(extremos.izq, extremos.der)}
                </p>
              )}
            </div>
          </>
        )}
      </div>
    </Marco>
  )
}

/** "74 × 56" abajo del nombre, o nada cuando el arquetipo no trae preset. */
function medidasDelPreset(alto: number | null, profundidad: number | null): string | null {
  if (alto === null || profundidad === null) return null
  return `${alto} × ${profundidad}`
}

/** Un boton de un grupo de opciones, con el alto tocable. */
function BotonDeOpcion({
  etiqueta,
  elegido,
  alElegir,
}: {
  etiqueta: string
  elegido: boolean
  alElegir: () => void
}) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={elegido}
      onClick={alElegir}
      className={`tocable h-11 flex-1 rounded-lg border px-2 text-base ${
        elegido ? 'border-verde bg-verde text-white' : 'border-linea bg-white text-tinta'
      }`}
    >
      {etiqueta}
    </button>
  )
}

function TarjetaDeArquetipo({
  arquetipo,
  nombre,
  medidas,
  elegido,
  alElegir,
}: {
  arquetipo: Arquetipo
  nombre: string
  medidas: string | null
  elegido: boolean
  alElegir: (arquetipo: Arquetipo) => void
}) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={elegido}
      onClick={() => alElegir(arquetipo)}
      className={`tocable min-h-16 flex-col items-start justify-center rounded-xl border px-3 py-2
                  text-left ${
                    elegido
                      ? 'border-verde bg-verde text-white'
                      : 'border-linea bg-white text-tinta'
                  }`}
    >
      <span className="text-base font-medium">{nombre}</span>
      <span className={`text-xs ${elegido ? 'text-white/80' : 'text-tinta-3'}`}>
        {medidas ?? 'Sin medidas'}
      </span>
    </button>
  )
}
