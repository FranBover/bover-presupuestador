import { useCallback, useEffect, useId, useRef, useState, type ReactNode } from 'react'
import { useLoaderData, useNavigate } from 'react-router-dom'
import { createStore, useStore } from 'zustand'
import { Marco } from '../../componentes/Marco'
import { db } from '../../datos/db.ts'
import {
  borrarCliente,
  crearCliente,
  guardarCliente,
  guardarPresupuesto,
  obtenerCliente,
} from '../../datos/repositorios.ts'
import type { Cliente as ClienteGuardado, TipoCliente } from '../../datos/tipos.ts'
import {
  cicloDelNavegador,
  iniciarAutoguardado,
  type Autoguardado,
} from '../../estado/autoguardado.ts'
import { rutas } from '../../rutas/rutas'
import type { DatosDeCliente } from './cargador.ts'
import {
  datosDelCliente,
  formatearCuit,
  formatearTelefono,
  formularioDe,
  hayNombre,
  llevaDatosDeEmpresa,
  mismosCampos,
  soloDigitos,
  sugerirClientes,
  type FormularioCliente,
} from './logica.ts'
import {
  AYUDA_NOMBRE,
  avisoDeCuit,
  avisoDeTelefono,
  avisoDeVinculado,
  CONTINUAR,
  ETIQUETAS,
  SIN_NOMBRE,
  TITULO,
  tituloDeSugerencias,
} from './textos.ts'

/** Lo escrito, mas a que cliente quedo vinculado el presupuesto. */
interface EstadoDeLaPantalla extends FormularioCliente {
  clienteId: string | null
}

/**
 * Pantalla 2 · Cliente.
 *
 * No da de alta el presupuesto: lo recibe hecho, en borrador y con
 * `clienteId: null`, y llena ese hueco. Es la pantalla que vacia lo que
 * `faltaParaEmitir` devuelve primero.
 *
 * Es tambien la primera con campos que persisten, asi que aca se estrena el
 * autoguardado de la tarea 2.2: no hay boton de guardar. El unico boton lleva a
 * la pantalla siguiente y funciona SIEMPRE, con nombre y sin nombre. Sin nombre
 * no se crea ningun cliente y el presupuesto sigue siendo un borrador vacio,
 * que se descarta solo al volver a la lista.
 */
export function Cliente() {
  const { presupuesto, cliente, clientes } = useLoaderData() as DatosDeCliente
  const navegar = useNavigate()

  // Un store propio de la pantalla, creado una sola vez. iniciarAutoguardado
  // pide getState y subscribe, que el estado de React no da; un store vanilla
  // de Zustand los da sin montar nada global. Vive y muere con la pantalla.
  const [store] = useState(() =>
    createStore<EstadoDeLaPantalla>(() => ({
      ...formularioDe(cliente),
      clienteId: cliente?.id ?? null,
    })),
  )
  const estado = useStore(store)

  // El presupuesto se guarda entero al vincular, asi que hay que conservar la
  // ultima version escrita: la del loader queda vieja apenas se guarda una vez.
  const referenciaPresupuesto = useRef(presupuesto)
  const referenciaAuto = useRef<Autoguardado | null>(null)
  // El cliente que ESTA pantalla dio de alta, si dio alguno. Ver `descartarElCreado`.
  const referenciaCreado = useRef<string | null>(null)

  const [sugerenciasVisibles, setSugerenciasVisibles] = useState(false)

  /** Vincula el presupuesto al cliente, si no lo estaba ya. */
  const vincular = useCallback(async (clienteId: string) => {
    if (referenciaPresupuesto.current.clienteId === clienteId) return
    const { presupuesto: guardado } = await guardarPresupuesto(db, {
      ...referenciaPresupuesto.current,
      clienteId,
    })
    referenciaPresupuesto.current = guardado
  }, [])

  /**
   * Tira el cliente que esta pantalla creo sola, cuando resulto no ser el bueno.
   *
   * Pasa siempre que Fernando escribe hacia un cliente que ya existe: tipea
   * "jere", se para a mirar la lista de sugerencias, y en esa pausa el
   * autoguardado ya dio de alta un cliente llamado "jere". Despues toca "Daniela
   * Jerez" y el presupuesto queda bien, pero "jere" queda en la agenda para
   * siempre — y peor, aparece en las sugerencias de la proxima vez.
   *
   * No alcanza con no crearlo: si iOS suspende la app en esa misma pausa, lo que
   * escribio tiene que estar guardado igual. Asi que se crea, y si al final
   * eligio otro, se borra.
   *
   * `borrarCliente` se niega a borrar uno que tenga presupuestos, y esa guarda
   * es justo la que protege esto: se vincula primero y se borra despues.
   */
  const descartarElCreado = useCallback(async (idQueQueda: string) => {
    const creado = referenciaCreado.current
    if (!creado || creado === idQueQueda) return
    referenciaCreado.current = null
    await borrarCliente(db, creado)
  }, [])

  useEffect(() => {
    async function persistir(actual: EstadoDeLaPantalla) {
      // Sin nombre no se crea nada. Un cliente sin nombre no es un cliente, y
      // un presupuesto sin cliente es trabajo empezado, no un error.
      if (!hayNombre(actual)) return

      if (actual.clienteId) {
        const existente = await obtenerCliente(db, actual.clienteId)
        // Editar un campo despues de elegir modifica al cliente, no crea otro:
        // si cambio el telefono, cambio el telefono. Los presupuestos ya
        // enviados no se mueven, porque su PDF ya salio.
        if (existente) {
          await guardarCliente(db, { ...existente, ...datosDelCliente(actual) })
        }
        await vincular(actual.clienteId)
        return
      }

      const creado = await crearCliente(db, datosDelCliente(actual))
      referenciaCreado.current = creado.id
      // No dispara otro guardado: `interesa` solo mira los campos escritos.
      store.setState({ clienteId: creado.id })
      await vincular(creado.id)
    }

    const auto = iniciarAutoguardado<EstadoDeLaPantalla>({
      store,
      guardar: persistir,
      interesa: (ahora, antes) => !mismosCampos(ahora, antes),
      // El volcado del ciclo de vida. En iOS no es opcional: si entra una
      // llamada mientras escribe el nombre, Safari suspende la app y el
      // debounce pendiente se muere con ella.
      ciclo: cicloDelNavegador,
    })
    referenciaAuto.current = auto

    return () => {
      // Salir de la pantalla tambien vuelca: el gesto de volver de iOS no pasa
      // por el boton y no puede perder lo ultimo que escribio.
      void auto.volcar().then(() => auto.detener())
    }
  }, [store, vincular])

  const sugerencias = sugerenciasVisibles
    ? sugerirClientes(clientes, estado.nombre, estado.clienteId)
    : []

  function escribir(campo: keyof FormularioCliente, valor: string) {
    store.setState({ [campo]: valor } as Partial<EstadoDeLaPantalla>)
  }

  async function elegir(elegido: ClienteGuardado) {
    store.setState({ ...formularioDe(elegido), clienteId: elegido.id })
    setSugerenciasVisibles(false)
    // Elegir de una lista es una decision tomada, no un texto a medio escribir:
    // se vincula ya, sin esperar los 400 ms.
    await referenciaAuto.current?.volcar()
    // Y se vincula aparte, porque si lo que escribio era identico al cliente que
    // eligio, no hay ningun cambio pendiente que volcar y el volcado no hace
    // nada. vincular es idempotente.
    await vincular(elegido.id)
    await descartarElCreado(elegido.id)
  }

  async function continuar() {
    // Lo pendiente se escribe antes de irse. Con nombre, esto crea o actualiza
    // el cliente y deja el presupuesto vinculado; sin nombre, no escribe nada.
    await referenciaAuto.current?.volcar()
    void navegar(rutas.muebleNuevo(presupuesto.id))
  }

  const vinculado = estado.clienteId !== null && hayNombre(estado)
  const avisoCuit = avisoDeCuit(estado.cuit)
  const avisoTelefono = avisoDeTelefono(estado.telefono)

  return (
    <Marco
      titulo={TITULO}
      barra={
        <>
          <button
            type="button"
            onClick={() => void continuar()}
            className="tocable w-full rounded-xl bg-verde text-base font-semibold text-white"
          >
            {CONTINUAR}
          </button>
          {/* Avisa, no bloquea. El boton de arriba funciona igual. */}
          {!hayNombre(estado) && <p className="mt-2 text-xs text-tinta-3">{SIN_NOMBRE}</p>}
        </>
      }
    >
      <div className="mt-4 flex flex-col gap-4">
        <div>
          <Campo
            etiqueta={ETIQUETAS.nombre}
            valor={estado.nombre}
            alCambiar={(valor) => {
              escribir('nombre', valor)
              setSugerenciasVisibles(true)
            }}
            autoCapitalize="words"
            ayuda={AYUDA_NOMBRE}
          />
          {sugerencias.length > 0 && (
            <div className="mt-2 rounded-lg border border-linea bg-white">
              <p className="px-3 pt-2 text-xs text-tinta-3">
                {tituloDeSugerencias(sugerencias.length)}
              </p>
              <ul aria-label="Clientes ya cargados">
                {sugerencias.map((c) => (
                  <li key={c.id} className="border-t border-linea first:border-t-0">
                    <button
                      type="button"
                      onClick={() => void elegir(c)}
                      className="tocable w-full justify-start px-3 py-2 text-left text-base text-tinta"
                    >
                      {c.nombre}
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          )}
          {vinculado && sugerencias.length === 0 && (
            <p className="mt-2 text-xs text-tinta-2">{avisoDeVinculado(estado.nombre.trim())}</p>
          )}
        </div>

        <Campo
          etiqueta={ETIQUETAS.telefono}
          // Se muestra formateado y se guardan los digitos, igual que el CUIT.
          valor={formatearTelefono(estado.telefono)}
          alCambiar={(valor) => escribir('telefono', soloDigitos(valor))}
          // El teclado del telefono, no el alfabetico. type="tel" ademas deja
          // que iOS ofrezca los numeros de la agenda.
          tipo="tel"
          inputMode="tel"
          ayuda={avisoTelefono ?? undefined}
          ayudaEsAviso={!!avisoTelefono}
        />

        <Campo
          etiqueta={ETIQUETAS.direccion}
          valor={estado.direccion}
          alCambiar={(valor) => escribir('direccion', valor)}
          autoCapitalize="words"
        />

        <div>
          <p className="text-sm text-tinta-2">{ETIQUETAS.tipo}</p>
          <div role="radiogroup" aria-label={ETIQUETAS.tipo} className="mt-1 flex gap-2">
            <BotonDeTipo
              tipo="particular"
              etiqueta={ETIQUETAS.particular}
              elegido={estado.tipo}
              alElegir={(valor) => escribir('tipo', valor)}
            />
            <BotonDeTipo
              tipo="empresa"
              etiqueta={ETIQUETAS.empresa}
              elegido={estado.tipo}
              alElegir={(valor) => escribir('tipo', valor)}
            />
          </div>
        </div>

        {/* Los campos de empresa van ULTIMOS a proposito. Apareciendo y
            desapareciendo en el medio empujarian todo lo de abajo, que con el
            teclado abierto es la mitad del formulario moviendose bajo el dedo.
            Al final solo crece el alto de la pagina, y la barra es fija. */}
        {llevaDatosDeEmpresa(estado.tipo) && (
          <>
            <Campo
              etiqueta={ETIQUETAS.razonSocial}
              valor={estado.razonSocial}
              alCambiar={(valor) => escribir('razonSocial', valor)}
              autoCapitalize="words"
            />
            <Campo
              etiqueta={ETIQUETAS.cuit}
              // Se muestra formateado y se guardan los digitos.
              valor={formatearCuit(estado.cuit)}
              alCambiar={(valor) => escribir('cuit', soloDigitos(valor))}
              inputMode="numeric"
              ayuda={avisoCuit ?? undefined}
              ayudaEsAviso={!!avisoCuit}
            />
          </>
        )}
      </div>
    </Marco>
  )
}

interface PropsCampo {
  etiqueta: string
  valor: string
  alCambiar: (valor: string) => void
  tipo?: string
  inputMode?: 'tel' | 'numeric'
  autoCapitalize?: 'none' | 'words'
  ayuda?: string
  /** La ayuda es un aviso: se pinta en rojo. Nunca bloquea. */
  ayudaEsAviso?: boolean
}

/** Etiqueta arriba y campo abajo, con el alto tocable de 44 px. */
function Campo({
  etiqueta,
  valor,
  alCambiar,
  tipo = 'text',
  inputMode,
  autoCapitalize = 'none',
  ayuda,
  ayudaEsAviso = false,
}: PropsCampo): ReactNode {
  const id = useId()
  return (
    <div>
      <label htmlFor={id} className="text-sm text-tinta-2">
        {etiqueta}
      </label>
      <input
        id={id}
        type={tipo}
        value={valor}
        inputMode={inputMode}
        autoCapitalize={autoCapitalize}
        autoCorrect="off"
        onChange={(e) => alCambiar(e.target.value)}
        className="mt-1 h-11 w-full rounded-lg border border-linea bg-white px-3 text-base text-tinta"
      />
      {ayuda && (
        <p className={`mt-1 text-xs ${ayudaEsAviso ? 'text-alerta' : 'text-tinta-3'}`}>{ayuda}</p>
      )}
    </div>
  )
}

function BotonDeTipo({
  tipo,
  etiqueta,
  elegido,
  alElegir,
}: {
  tipo: TipoCliente
  etiqueta: string
  elegido: TipoCliente
  alElegir: (tipo: TipoCliente) => void
}) {
  const activo = elegido === tipo
  return (
    <button
      type="button"
      role="radio"
      aria-checked={activo}
      onClick={() => alElegir(tipo)}
      className={`tocable h-11 flex-1 rounded-lg border text-base ${
        activo ? 'border-verde bg-verde text-white' : 'border-linea bg-white text-tinta'
      }`}
    >
      {etiqueta}
    </button>
  )
}
