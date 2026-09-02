import { useMemo, useRef, useState } from 'react'
import { Link, useLoaderData, useNavigate } from 'react-router-dom'
import { Campo } from '../../componentes/Campo'
import { DosOpciones } from '../../componentes/DosOpciones'
import { Marco } from '../../componentes/Marco'
import { aMuebleDelMotor } from '../../datos/conversion.ts'
import { db } from '../../datos/db.ts'
import { emitirPresupuesto, guardarPresupuesto } from '../../datos/repositorios.ts'
import { estaCongelado } from '../../datos/tipos.ts'
import type {
  Acabado,
  FallaDeCalculo,
  ListaPreciosGuardada,
  MuebleGuardado,
} from '../../datos/tipos.ts'
import type { IntentoDeMueble } from '../../datos/totales.ts'
import { avisoDeFalla, formatearPesos, interpretarPesos } from '../../formato.ts'
import { descripcionMueble, sugerenciasRedondeo, type LineaMateriales } from '../../motor/motor.ts'
import { rutas } from '../../rutas/rutas'
import type { DatosDeResumen } from './cargador.ts'
import { useAutoguardado } from '../../estado/useAutoguardado.ts'
import {
  alEscribirMultiplicador,
  cadenaDesde,
  conDescripcion,
  cotizarCadaMueble,
  datosPdfEmpresa,
  datosPdfParticular,
  efectivoSinRedondear as calcularEfectivoSinRedondear,
  primeraFalla,
  redondeoDesactualizado,
  textoDeMultiplicador,
  valorElegido,
  type MultiplicadorEscrito,
} from './logica.ts'
import {
  AGREGAR_OTRO_MUEBLE,
  AYUDA_MULTIPLICADOR,
  AYUDA_REDONDEO,
  COLUMNAS_DE_MATERIALES,
  ETIQUETAS,
  avisoDeEnviado,
  efectivoDeMueble,
  identificadorDeMueble,
  PDF,
  SIN_MUEBLES,
  textoDeEditarMuebles,
  TITULO,
  avisoDeRedondeoDesactualizado,
  textoDeSugerencia,
  VOLVER_AL_INICIO,
} from './textos.ts'

const SI_NO = [
  { valor: true, nombre: 'Sí' },
  { valor: false, nombre: 'No' },
]

/** Lo que la pantalla tiene entre manos: los muebles y el redondeo elegido. */
interface EstadoDeLaPantalla {
  muebles: MuebleGuardado[]
  totalCobrado: number | undefined
  totalCobradoBasadoEn: number | undefined
  multiplicadorEscrito: MultiplicadorEscrito | null
}

/**
 * Pantalla 8 · Resumen.
 *
 * Una sección por mueble —descripción editable, materiales, multiplicador— y
 * al pie los tres totales del presupuesto entero: efectivo, bancarizado y
 * tarjeta. El botón "Compartir" congela el presupuesto (`emitirPresupuesto`)
 * la primera vez que se toca y genera el PDF que corresponde al tipo de
 * cliente (ESPECIFICACION 8).
 */
export function Resumen() {
  const { presupuesto, cliente, lista, acabados } = useLoaderData() as DatosDeResumen
  const navegar = useNavigate()
  const [modoCliente, setModoCliente] = useState(false)
  const [estadoPdf, setEstadoPdf] = useState<'ocioso' | 'generando' | 'error'>('ocioso')
  const [errorPdf, setErrorPdf] = useState('')
  // undefined mientras el presupuesto sigue siendo borrador. Se llena al
  // compartir por primera vez, y desde ahi el PDF lee de aca -no se vuelve a
  // congelar-, aunque el resto de la pantalla se siga editando en vivo.
  const [snapshot, setSnapshot] = useState(presupuesto.snapshot)

  // El presupuesto se guarda entero en cada cambio, asi que hay que conservar
  // la ultima version escrita: la del loader queda vieja apenas se guarda una
  // vez. Mismo patron que cuerpos/Cuerpos.tsx y terminaciones/Terminaciones.tsx.
  const referenciaPresupuesto = useRef(presupuesto)

  const { estado, store, volcar } = useAutoguardado<EstadoDeLaPantalla>({
    inicial: () => ({
      muebles: presupuesto.muebles,
      totalCobrado: presupuesto.totalCobrado,
      totalCobradoBasadoEn: presupuesto.totalCobradoBasadoEn,
      multiplicadorEscrito: null,
    }),
    interesa: (ahora, antes) =>
      ahora.muebles !== antes.muebles ||
      ahora.totalCobrado !== antes.totalCobrado ||
      ahora.totalCobradoBasadoEn !== antes.totalCobradoBasadoEn,
    guardar: async (actual) => {
      const anterior = referenciaPresupuesto.current
      const { presupuesto: escrito } = await guardarPresupuesto(db, {
        ...anterior,
        muebles: actual.muebles,
        totalCobrado: actual.totalCobrado,
        totalCobradoBasadoEn: actual.totalCobradoBasadoEn,
      })
      referenciaPresupuesto.current = escrito
    },
  })

  function cambiarDescripcion(muebleId: string, texto: string) {
    store.setState({ muebles: conDescripcion(store.getState().muebles, muebleId, texto) })
  }

  function escribirMultiplicador(muebleId: string, texto: string) {
    const { muebles, escrito } = alEscribirMultiplicador(store.getState().muebles, muebleId, texto)
    store.setState({ muebles, multiplicadorEscrito: escrito })
  }

  function elegirRedondeo(monto: number) {
    if (efectivo === null) return
    store.setState({ totalCobrado: monto, totalCobradoBasadoEn: efectivo })
  }

  /**
   * Las tres salidas de la pantalla, agregadas en el hito 5: hasta ahora no
   * habia ninguna salvo "Compartir". Mismo motivo que arreglo la trampa de la
   * pantalla 4 -DECISIONES-TECNICAS §7- y ninguna espera el guardado
   * automatico, por la misma razon de ahi: sin cambios sin guardar, no hay
   * nada que esperar.
   */
  function volverAlInicio() {
    void navegar(rutas.inicio())
  }

  /** Al primero: con mas de un mueble, cada seccion de abajo tambien lleva a
   *  SU pantalla 4 -son la lista que pide la tarea-, este boton solo puede
   *  llevar a uno. */
  function editarMuebles() {
    const primero = estado.muebles[0]
    if (primero) void navegar(rutas.cuerpos(presupuesto.id, primero.id))
  }

  function agregarOtroMueble() {
    void navegar(rutas.muebleNuevo(presupuesto.id))
  }

  // Se recalcula con cada tecla, con el motor de verdad: mismo patron que
  // cuerpos/Cuerpos.tsx y terminaciones/Terminaciones.tsx. Cada mueble se
  // cotiza por separado -ESPECIFICACION 5.6, cada uno con su propio
  // multiplicador- y uno que falla no tira abajo a los demas.
  const cotizaciones = useMemo(
    () => cotizarCadaMueble(estado.muebles, lista, acabados),
    [estado.muebles, lista, acabados],
  )
  const cotizacionPorMueble = useMemo(
    () => new Map(cotizaciones.map((c) => [c.muebleId, c])),
    [cotizaciones],
  )

  const efectivo = calcularEfectivoSinRedondear(cotizaciones)
  const montoElegido = valorElegido(estado.totalCobrado, efectivo)
  const cadena = montoElegido === null ? null : cadenaDesde(montoElegido)
  const falla = primeraFalla(cotizaciones)
  const desactualizado = redondeoDesactualizado(
    { totalCobrado: estado.totalCobrado, totalCobradoBasadoEn: estado.totalCobradoBasadoEn },
    efectivo,
  )

  /**
   * Comparte el presupuesto (ESPECIFICACION 7.4, 8): congela el snapshot si
   * todavia no hay uno, genera el PDF que corresponde al tipo de cliente, y
   * lo comparte con `navigator.share`.
   *
   * Carga diferida a proposito (DECISIONES-TECNICAS §6): @react-pdf/renderer
   * solo se descarga cuando se toca este boton, nunca en el arranque de la
   * app. Ver el comentario de cabecera de pdf/DocumentoPresupuesto.tsx.
   */
  async function compartir() {
    if (montoElegido === null || cadena === null) return
    setEstadoPdf('generando')
    setErrorPdf('')

    // La pestaña se abre ACA, sincrono con el toque, y no despues del await:
    // Safari e iOS tratan un window.open() posterior a un await como un
    // popup no pedido por el usuario y lo bloquean en silencio -se probo en
    // Chrome de escritorio durante la tarea 4.3 y paso exactamente eso-. Solo
    // se usa si navigator.share no esta disponible; si esta, se cierra sin
    // usarse.
    const pestana = window.open('', '_blank')

    try {
      // Asegura que lo ultimo tipeado ya este en referenciaPresupuesto.current
      // antes de congelar: el autoguardado tiene 400 ms de debounce, y
      // congelar un numero a medio escribir seria mandarle al cliente algo
      // que Fernando no llego a terminar de decidir.
      await volcar()

      let actual = referenciaPresupuesto.current
      if (!estaCongelado(actual.estado)) {
        const emitido = await emitirPresupuesto(db, actual, lista, acabados)
        actual = emitido.presupuesto
        referenciaPresupuesto.current = actual
        setSnapshot(actual.snapshot)
      }
      if (!actual.snapshot) throw new Error(PDF.errorGenerico)

      const { generarBlobPdfParticular, generarBlobPdfEmpresa } =
        await import('../../pdf/DocumentoPresupuesto.tsx')

      let blob: Blob
      if (cliente && cliente.tipo === 'empresa') {
        blob = await generarBlobPdfEmpresa(datosPdfEmpresa(actual, cliente, acabados))
      } else {
        blob = await generarBlobPdfParticular(datosPdfParticular(actual, cliente, acabados))
      }
      const archivo = new File([blob], 'presupuesto-bover-maderas.pdf', { type: 'application/pdf' })

      // navigator.share con un archivo abre la hoja nativa de iOS, de donde
      // Fernando elige WhatsApp. Sin soporte, se abre el blob en la pestaña
      // que ya estaba esperando.
      if (navigator.canShare?.({ files: [archivo] })) {
        pestana?.close()
        await navigator.share({ files: [archivo], title: 'Presupuesto — Bover Maderas' })
      } else {
        const url = URL.createObjectURL(blob)
        if (pestana) pestana.location.href = url
        else window.open(url, '_blank')
      }
      setEstadoPdf('ocioso')
    } catch (error) {
      // AbortError: Fernando cerro la hoja de compartir sin elegir nada. No
      // es una falla — el presupuesto ya quedo congelado y compartido de
      // nuevo va a reusar el mismo snapshot.
      if (error instanceof DOMException && error.name === 'AbortError') {
        pestana?.close()
        setEstadoPdf('ocioso')
        return
      }
      pestana?.close()
      setEstadoPdf('error')
      setErrorPdf(error instanceof Error ? error.message : PDF.errorGenerico)
    }
  }

  return (
    <Marco titulo={TITULO} barra={<FranjaDeTotalFija montoElegido={montoElegido} falla={falla} />}>
      <div className="mt-4">
        <DosOpciones
          etiqueta={ETIQUETAS.modoCliente}
          opciones={SI_NO}
          valor={modoCliente}
          alElegir={setModoCliente}
        />
      </div>

      {estado.muebles.length === 0 ? (
        <p className="mt-6 text-sm text-tinta-2">{SIN_MUEBLES}</p>
      ) : (
        estado.muebles.map((mueble) => (
          <SeccionDeMueble
            key={mueble.id}
            presupuestoId={presupuesto.id}
            mueble={mueble}
            intento={cotizacionPorMueble.get(mueble.id)?.intento}
            lista={lista}
            acabados={acabados}
            modoCliente={modoCliente}
            multiplicadorEscrito={estado.multiplicadorEscrito}
            alCambiarDescripcion={cambiarDescripcion}
            alEscribirMultiplicador={escribirMultiplicador}
          />
        ))
      )}

      <section className="mt-6 rounded-xl border border-linea bg-white p-3">
        {modoCliente ? (
          <FilaDeTotal etiqueta={ETIQUETAS.efectivo} valor={montoElegido} />
        ) : (
          <>
            <FilaDeTotal etiqueta={ETIQUETAS.sinRedondear} valor={efectivo} />

            <div className="mt-3">
              <CampoDeRedondeo valor={montoElegido ?? 0} alCambiar={elegirRedondeo} />
              <p className="mt-1 text-xs text-tinta-3">{AYUDA_REDONDEO}</p>

              {efectivo !== null && (
                <div className="mt-2 flex flex-wrap gap-2">
                  {sugerenciasRedondeo(efectivo).map((sugerencia) => (
                    <button
                      key={sugerencia}
                      type="button"
                      onClick={() => elegirRedondeo(sugerencia)}
                      className="tocable min-h-11 min-w-11 rounded-lg border border-linea bg-white
                                 px-3 text-sm text-tinta"
                    >
                      {textoDeSugerencia(sugerencia)}
                    </button>
                  ))}
                </div>
              )}

              {desactualizado && estado.totalCobradoBasadoEn !== undefined && efectivo !== null && (
                <p className="mt-2 rounded-lg border border-alerta bg-alerta/5 px-3 py-2 text-xs text-alerta">
                  {avisoDeRedondeoDesactualizado(estado.totalCobradoBasadoEn, efectivo)}
                </p>
              )}
            </div>
          </>
        )}

        <div className="mt-3 flex flex-col gap-1">
          <FilaDeTotal etiqueta={ETIQUETAS.bancarizado} valor={cadena?.bancarizado ?? null} />
          <FilaDeTotal etiqueta={ETIQUETAS.tarjeta} valor={cadena?.tarjeta ?? null} />
        </div>
      </section>

      <div className="mt-6">
        <button
          type="button"
          onClick={() => void compartir()}
          disabled={estadoPdf === 'generando' || montoElegido === null}
          className="tocable w-full rounded-xl bg-verde text-base font-semibold text-white
                     disabled:opacity-50"
        >
          {estadoPdf === 'generando' ? PDF.generando : PDF.boton}
        </button>
        {estadoPdf === 'error' && (
          <p className="mt-2 text-sm text-alerta">{errorPdf || PDF.errorGenerico}</p>
        )}
        {snapshot && (
          <p className="mt-2 text-xs text-tinta-3">
            {avisoDeEnviado(snapshot.generadoEn.slice(0, 10))}
          </p>
        )}
      </div>

      {/* La salida de la pantalla, agregada en el hito 5: hasta ahora no
          habia ninguna salvo "Compartir". "Agregar otro mueble" sigue el
          flujo normal de ESPECIFICACION 6.3 y va primero, con mas peso
          visual; "Editar muebles" y "Volver al inicio" son las dos formas de
          volver atras y van juntas, abajo. */}
      <div className="mt-8 flex flex-col gap-2 border-t border-linea pt-6">
        <button
          type="button"
          onClick={agregarOtroMueble}
          className="tocable w-full rounded-xl border border-verde bg-white text-base font-medium
                     text-verde"
        >
          {AGREGAR_OTRO_MUEBLE}
        </button>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={editarMuebles}
            disabled={estado.muebles.length === 0}
            className="tocable flex-1 rounded-xl border border-linea bg-white text-base text-tinta-2
                       disabled:opacity-50"
          >
            {textoDeEditarMuebles(estado.muebles.length)}
          </button>
          <button
            type="button"
            onClick={volverAlInicio}
            className="tocable flex-1 rounded-xl border border-linea bg-white text-base text-tinta-2"
          >
            {VOLVER_AL_INICIO}
          </button>
        </div>
      </div>
    </Marco>
  )
}

/**
 * Una sección por mueble. Con modo cliente activo se esconden los materiales
 * y el multiplicador; queda el identificador y la descripción, que es lo que
 * se está cotizando.
 */
function SeccionDeMueble({
  presupuestoId,
  mueble,
  intento,
  lista,
  acabados,
  modoCliente,
  multiplicadorEscrito,
  alCambiarDescripcion,
  alEscribirMultiplicador,
}: {
  presupuestoId: string
  mueble: MuebleGuardado
  intento: IntentoDeMueble | undefined
  lista: ListaPreciosGuardada
  acabados: Acabado[]
  modoCliente: boolean
  multiplicadorEscrito: MultiplicadorEscrito | null
  alCambiarDescripcion: (muebleId: string, texto: string) => void
  alEscribirMultiplicador: (muebleId: string, texto: string) => void
}) {
  // El texto inicial es el que genera el motor; si Fernando ya lo editó, se
  // muestra y persiste ese, y no se vuelve a generar (tipos.ts).
  const descripcionGenerada = useMemo(
    () => descripcionMueble(aMuebleDelMotor(mueble, acabados).mueble),
    [mueble, acabados],
  )
  const descripcionActual = mueble.descripcion ?? descripcionGenerada

  return (
    <section className="mt-6 rounded-xl border border-linea bg-white p-3">
      {/* El titulo es el link a la pantalla 4 DE ESTE mueble: con mas de uno,
          esta lista de secciones es la forma de elegir cual, que es lo que
          pide la tarea de "Editar muebles" cuando hay varios. */}
      <h2 className="text-base font-semibold text-tinta">
        <Link
          to={rutas.cuerpos(presupuestoId, mueble.id)}
          className="tocable -mx-1 inline-flex items-center gap-1 rounded-lg px-1"
        >
          {identificadorDeMueble(mueble)}
          <span aria-hidden className="text-tinta-3">
            ›
          </span>
        </Link>
      </h2>

      <div className="mt-2">
        <label className="text-sm text-tinta-2" htmlFor={`descripcion-${mueble.id}`}>
          {ETIQUETAS.descripcion}
        </label>
        <textarea
          id={`descripcion-${mueble.id}`}
          value={descripcionActual}
          onChange={(e) => alCambiarDescripcion(mueble.id, e.target.value)}
          rows={3}
          className="mt-1 w-full rounded-lg border border-linea bg-white px-3 py-2 text-sm text-tinta"
        />
      </div>

      {!modoCliente && intento?.ok && (
        <>
          <TablaDeMateriales lineas={intento.cotizacion.lineas} lista={lista} />

          <div className="mt-3">
            <Campo
              etiqueta={ETIQUETAS.multiplicador}
              valor={textoDeMultiplicador([mueble], mueble.id, multiplicadorEscrito)}
              alCambiar={(texto) => alEscribirMultiplicador(mueble.id, texto)}
              inputMode="decimal"
              ayuda={AYUDA_MULTIPLICADOR}
            />
          </div>

          <p className="mt-2 text-sm text-tinta-2">
            {efectivoDeMueble(intento.cotizacion.efectivo)}
          </p>
        </>
      )}

      {!modoCliente && intento && !intento.ok && <FallaDelMueble falla={intento.falla} />}
    </section>
  )
}

function TablaDeMateriales({
  lineas,
  lista,
}: {
  lineas: LineaMateriales[]
  lista: ListaPreciosGuardada
}) {
  if (lineas.length === 0) return null
  return (
    <div className="mt-3 overflow-x-auto">
      <table className="w-full text-sm">
        <thead>
          <tr className="text-left text-xs text-tinta-3">
            <th className="pb-1 font-normal">{COLUMNAS_DE_MATERIALES.item}</th>
            <th className="pb-1 text-right font-normal">{COLUMNAS_DE_MATERIALES.cantidad}</th>
            <th className="pb-1 text-right font-normal">{COLUMNAS_DE_MATERIALES.precioUnitario}</th>
            <th className="pb-1 text-right font-normal">{COLUMNAS_DE_MATERIALES.subtotal}</th>
          </tr>
        </thead>
        <tbody>
          {lineas.map((linea) => (
            <tr key={linea.codigo} className="border-t border-linea">
              <td className="py-1 pr-2 text-tinta">
                {lista.items[linea.codigo]?.descripcion ?? linea.codigo}
              </td>
              <td className="py-1 text-right tabular-nums text-tinta-2">{linea.cantidad}</td>
              <td className="py-1 text-right tabular-nums text-tinta-2">
                ${formatearPesos(linea.precioUnitario)}
              </td>
              <td className="py-1 text-right tabular-nums text-tinta">
                ${formatearPesos(linea.subtotal)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

function FallaDelMueble({ falla }: { falla: FallaDeCalculo }) {
  const aviso = avisoDeFalla(falla)
  if (!aviso) return null
  return (
    <p className="mt-2 rounded-lg border border-alerta bg-alerta/5 px-3 py-2 text-sm text-alerta">
      <strong>{aviso.titulo}</strong> {aviso.accion}
    </p>
  )
}

/**
 * El campo de redondeo. Mismo patron que ItemDePrecio.tsx: crudo mientras
 * esta en foco, formateado con puntos de miles fuera de foco.
 */
function CampoDeRedondeo({
  valor,
  alCambiar,
}: {
  valor: number
  alCambiar: (valor: number) => void
}) {
  const [enFoco, setEnFoco] = useState(false)
  const [texto, setTexto] = useState('')

  return (
    <div>
      <label className="text-sm text-tinta-2" htmlFor="campo-redondeo">
        {ETIQUETAS.redondeo}
      </label>
      <div className="mt-1 flex items-center gap-1">
        <span className="text-sm text-tinta-3">$</span>
        <input
          id="campo-redondeo"
          inputMode="numeric"
          value={enFoco ? texto : formatearPesos(valor)}
          onFocus={() => {
            setTexto(valor === 0 ? '' : String(valor))
            setEnFoco(true)
          }}
          onChange={(e) => {
            setTexto(e.target.value)
            const nuevo = interpretarPesos(e.target.value)
            if (nuevo !== null && nuevo >= 0) alCambiar(nuevo)
          }}
          onBlur={() => setEnFoco(false)}
          className="h-11 w-full rounded-lg border border-linea bg-white px-2 text-base tabular-nums text-tinta"
        />
      </div>
    </div>
  )
}

function FilaDeTotal({ etiqueta, valor }: { etiqueta: string; valor: number | null }) {
  return (
    <div className="flex items-baseline justify-between gap-3">
      <span className="text-sm text-tinta-2">{etiqueta}</span>
      <span className="text-lg font-semibold tabular-nums text-tinta">
        {valor === null ? '—' : `$${formatearPesos(valor)}`}
      </span>
    </div>
  )
}

/**
 * El total en efectivo, en vivo, en la franja fija de arriba de la barra.
 * Mismo patron que cuerpos/Cuerpos.tsx y terminaciones/Terminaciones.tsx.
 */
function FranjaDeTotalFija({
  montoElegido,
  falla,
}: {
  montoElegido: number | null
  falla: FallaDeCalculo | undefined
}) {
  const aviso = avisoDeFalla(falla)
  return (
    <div>
      <div className="flex items-baseline justify-between gap-3">
        <span className="text-sm text-tinta-2">{ETIQUETAS.totalEnEfectivo}</span>
        <span
          className={`text-2xl font-semibold tabular-nums ${aviso ? 'text-tinta-3' : 'text-tinta'}`}
        >
          {montoElegido === null ? '—' : `$${formatearPesos(montoElegido)}`}
        </span>
      </div>
      {aviso && (
        <p className="mt-0.5 text-xs text-alerta">
          <strong>{aviso.titulo}</strong> {aviso.accion}
        </p>
      )}
    </div>
  )
}
