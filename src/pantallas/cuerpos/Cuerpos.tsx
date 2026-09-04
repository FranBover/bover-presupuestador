import { Fragment, useEffect, useMemo, useRef, useState } from 'react'
import { useLoaderData, useNavigate, useSearchParams } from 'react-router-dom'
import { IconoOjo } from '../../componentes/IconoOjo.tsx'
import { Marco } from '../../componentes/Marco'
import { db, nuevoId } from '../../datos/db.ts'
import { guardarPresupuesto } from '../../datos/repositorios.ts'
import type { MuebleGuardado, TramoGuardado } from '../../datos/tipos.ts'
import {
  consumoPlacas,
  piezasDeMueble,
  type Cuerpo,
  type Extremo,
  type MedidasDelRincon,
  type Union,
} from '../../motor/motor.ts'
import {
  aMuebleDelMotor,
  exteriorEsRevestido,
  profundidadDelTramo,
} from '../../datos/conversion.ts'
import { comoListaDelMotor, intentarTotalEfectivo, type Intento } from '../../datos/totales.ts'
import { useAutoguardado } from '../../estado/useAutoguardado.ts'
import { avisoDeFalla, formatearPesos } from '../../formato.ts'
import {
  HOJA_MEDIDAS,
  HOJA_TERMINACIONES,
  PARAM_CUERPO,
  PARAM_EXTREMO,
  PARAM_HOJA,
  PARAM_UNION,
  rutas,
} from '../../rutas/rutas'
import { Vista3D } from '../../superpuestas/Vista3D.tsx'
import type { DatosDeCuerpos } from './cargador.ts'
import { HojaDeCuerpo } from './HojaDeCuerpo.tsx'
import { HojaDeExtremo } from './HojaDeExtremo.tsx'
import { HojaDeMedidas } from './HojaDeMedidas.tsx'
import { HojaDeTerminaciones } from './HojaDeTerminaciones.tsx'
import { HojaDeUnion } from './HojaDeUnion.tsx'
import {
  alEscribirMedida,
  barraDeTramo,
  barraSinRincon,
  claveDeExtremo,
  claveDeUnion,
  conBisagras,
  conCantidad,
  conCapturaVista3D,
  conContenidoElegido,
  conCuerpoAgregado,
  conCuerpoBorrado,
  conExtremo,
  conFondo,
  conUnion,
  elRincon,
  esEnEsquina,
  estadoDelTramo,
  estadoSinRincon,
  excesoDelRincon,
  filasDeTramo,
  filasSinRincon,
  medidasDelRinconDe,
  profundidadVecina,
  yaOcupadoPorElRincon,
  type CampoDeMedida,
  type MedidaEscrita,
  type BloqueDeBarra,
  type CampoDeContenido,
  type Cotizacion,
  type EleccionDeContenido,
  type FilaDeLista,
  type LadoDelTramo,
} from './logica.ts'
import {
  AGREGAR,
  agregarEnLaPared,
  contadorDeTramo,
  diferenciaDePrecio,
  editarResumenDelMueble,
  enCentimetros,
  ESTADO_DE_EXTREMO,
  ESTADO_DE_UNION,
  etiquetaDeLaTarjetaDelRincon,
  ETIQUETA_DE_UNION,
  etiquetaDeBloque,
  etiquetaDeExtremo,
  ETIQUETA_TOTAL,
  IR_AL_RESUMEN,
  MOSTRAR_EDICION,
  NOMBRE_DE_LADO,
  NOMBRE_DE_TIPO,
  OCULTAR_EDICION,
  avisoDelRinconQueSePasa,
  ocupacionDelRincon,
  profundidadesDelRincon,
  resumenDelMueble,
  SEGUNDOS_DEL_MOVIMIENTO,
  TERMINACIONES,
  TITULO,
  TITULO_DE_LA_LISTA,
  tituloDeUnion,
  tituloDeTramo,
  TOTAL_EN_CERO,
  VOLVER_AL_INICIO,
} from './textos.ts'

/** Lo que la pantalla tiene entre manos. */
interface EstadoDeLaPantalla {
  mueble: MuebleGuardado
  /**
   * Lo que hay tipeado en uno de los dos campos de medida de la hoja, que no
   * siempre es una medida: puede estar vacio a mitad de un borrado. Vive en el
   * estado de la pantalla y no en la hoja para que cerrarla y volver a abrirla
   * no se coma la ultima tecla, y para que el mueble y lo escrito cambien
   * juntos.
   */
  medidaEscrita: MedidaEscrita | null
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

  // El presupuesto se guarda entero en cada cambio, asi que hay que conservar la
  // ultima version escrita: la del loader queda vieja apenas se guarda una vez.
  const [parametros, ponerParametros] = useSearchParams()
  const navegar = useNavigate()
  const referenciaPresupuesto = useRef(presupuesto)

  // Mision 2: el modo inspeccion. No va en la URL como las hojas de mas abajo
  // -no hay nada que el gesto de volver de iOS tenga que deshacer, es solo un
  // "ojo" sobre la misma pantalla- asi que alcanza con estado local.
  const [controlesVisibles, ponerControlesVisibles] = useState(true)

  const { estado, store } = useAutoguardado<EstadoDeLaPantalla>({
    inicial: () => ({ mueble, medidaEscrita: null }),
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

  function escribirMedida(cuerpoId: string, campo: CampoDeMedida, texto: string) {
    const { mueble: conLaMedida, escrito } = alEscribirMedida(
      store.getState().mueble,
      cuerpoId,
      campo,
      texto,
    )
    store.setState({ mueble: conLaMedida, medidaEscrita: escrito })
  }

  /** Un toque en la grilla llena la seccion entera y mueve el total. */
  function elegirContenido(cuerpoId: string, eleccion: EleccionDeContenido) {
    store.setState({
      mueble: conContenidoElegido(store.getState().mueble, cuerpoId, eleccion),
    })
  }

  /** La respuesta a la unica pregunta, y la de los campos de abajo. */
  function cambiarCantidad(cuerpoId: string, campo: CampoDeContenido, cantidad: number) {
    store.setState({ mueble: conCantidad(store.getState().mueble, cuerpoId, campo, cantidad) })
  }

  function cambiarFondo(cuerpoId: string, lleva: boolean) {
    store.setState({ mueble: conFondo(store.getState().mueble, cuerpoId, lleva) })
  }

  function cambiarBisagras(cuerpoId: string, porPuerta: number | undefined) {
    store.setState({ mueble: conBisagras(store.getState().mueble, cuerpoId, porPuerta) })
  }

  function borrarCuerpo(cuerpoId: string) {
    store.setState({
      mueble: conCuerpoBorrado(store.getState().mueble, cuerpoId),
      medidaEscrita: null,
    })
  }

  /** Tocar un bloque abre su hoja. En la 3.6 esa hoja es la de contenido. */
  function abrirCuerpo(cuerpoId: string) {
    abrir(PARAM_CUERPO, cuerpoId)
  }

  /**
   * Las dos hojas de la Misión 3: medidas y terminaciones.
   *
   * Antes eran pantallas aparte —la 3 y la 6— con su propia navegación de
   * túnel: tocar "Editar" sacaba a Fernando de acá, y volver significaba
   * perder de vista el mueble y el total. Ahora son hojas sobre esta misma
   * pantalla, mismo mecanismo que ya usan cuerpo/unión/extremo.
   */
  function abrirMedidas() {
    abrir(PARAM_HOJA, HOJA_MEDIDAS)
  }

  function abrirTerminaciones() {
    abrir(PARAM_HOJA, HOJA_TERMINACIONES)
  }

  /** Lo que cambia una hoja del mueble entero —medidas o terminaciones—, para
   *  el mismo `store` que ya mueve el total y el 3D. */
  function cambiarMueble(nuevo: MuebleGuardado) {
    store.setState({ mueble: nuevo })
  }

  function abrir(parametro: string, valor: string) {
    const siguiente = new URLSearchParams(parametros)
    siguiente.set(parametro, valor)
    ponerParametros(siguiente)
  }

  /**
   * Las dos salidas de la pantalla, agregadas en el hito 5.
   *
   * Antes no habia ninguna: DECISIONES-TECNICAS §7 explica por que la barra
   * lleva justo estas dos y no un "Continuar" solo. Ninguna espera el
   * guardado automatico —igual que "Ir al resumen" en Terminaciones.tsx—
   * porque `store.setState` ya dispara el autoguardado en cuanto hay un
   * cambio, y sin cambios no hay nada que esperar.
   */
  function irAlResumen() {
    void navegar(rutas.resumen(presupuesto.id))
  }

  function volverAlInicio() {
    void navegar(rutas.inicio())
  }

  /** Lo que capturó "Adjuntar al PDF" en la vista 3D. Mismo `store.setState`
   *  que cualquier otro cambio del mueble: el autoguardado de más arriba lo
   *  persiste solo, sin código nuevo para esto. */
  function guardarCaptura3D(dataUrlPng: string) {
    store.setState({ mueble: conCapturaVista3D(store.getState().mueble, dataUrlPng) })
  }

  function elegirUnion(indiceTramo: number, indiceUnion: number, union: Union) {
    store.setState({ mueble: conUnion(store.getState().mueble, indiceTramo, indiceUnion, union) })
  }

  function elegirExtremo(indiceTramo: number, lado: LadoDelTramo, estado: Extremo) {
    store.setState({ mueble: conExtremo(store.getState().mueble, indiceTramo, lado, estado) })
  }

  /**
   * Cuanto sale el presupuesto con este mueble adentro.
   *
   * Es lo que usan las hojas para ponerle precio a cada opcion. Sale del mismo
   * lugar que el total de la barra —el motor, en memoria— asi que el numero de
   * la opcion que elige y el que despues aparece arriba son el mismo.
   */
  const cotizar = (candidato: MuebleGuardado): Cotizacion | null => {
    const intento = intentarTotalEfectivo(
      {
        ...presupuesto,
        muebles: presupuesto.muebles.map((m) => (m.id === candidato.id ? candidato : m)),
      },
      comoListaDelMotor(lista),
      acabados,
    )
    if (!intento.ok) return null

    // Las placas son las del MUEBLE, no las del presupuesto, y alcanzan para
    // explicar la diferencia: cada mueble se cotiza por separado y se suma
    // (ESPECIFICACION 5.6), asi que las placas no se comparten entre muebles.
    const { mueble: delMotor } = aMuebleDelMotor(candidato, acabados)
    return {
      total: intento.total,
      placas: consumoPlacas(piezasDeMueble(delMotor)).map((c) => ({
        material: c.material,
        placas: c.placas,
      })),
    }
  }

  const tramos = estado.mueble.tramos

  // Las profundidades NO se leen de `tramo.profundidad`: los muebles en esquina
  // guardados antes de que se persistiera la tienen en `undefined` o en `0`, y
  // mostraban "NaN cm" o "0 cm" en la tarjeta del rincón. Salen de la misma
  // regla que usa el motor (`profundidadDelTramo`, conversion.ts), así que la
  // barra, la tarjeta y el 3D nunca se contradicen.
  //
  // Y lo que cada barra necesita no es la propia sino la VECINA: el rincón
  // ciego mide, sobre cada pared, la profundidad de la otra.
  const rincon = elRincon(estado.mueble)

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

  // El mueble que entiende el motor, para la vista 3D. Misma conversion que
  // ya usa `cotizar`: la geometria sale de `piezasDeMueble`, que necesita el
  // mueble del motor y no el `MuebleGuardado`.
  const muebleDelMotor = useMemo(
    () => aMuebleDelMotor(estado.mueble, acabados).mueble,
    [estado.mueble, acabados],
  )

  // El acabado real del exterior, para pintar las piezas revestidas de la
  // vista 3D con su color de verdad y no con un tono generico. `.find` sobre
  // un array estable devuelve la misma referencia mientras el id no cambie,
  // asi que no hace falta memoizarlo aparte (mismo patron que
  // `exteriorEsRevestido(estado.mueble, acabados)`, mas abajo).
  const acabadoExteriorResuelto = acabados.find((a) => a.id === estado.mueble.acabadoExterior)

  return (
    <>
      {/* Mision 2: el 3D es el fondo permanente de la pantalla, no una vista
          aparte que se abre y se cierra (DECISIONES-TECNICAS §6, actualizado).
          Va SIEMPRE montado y afuera del Marco: si estuviera adentro, ocultar
          los controles lo desmontaria con ellos y reiniciaria la escena en
          vez de dejarla de fondo. */}
      <Vista3D
        mueble={muebleDelMotor}
        acabadoExterior={acabadoExteriorResuelto}
        orientacionEsquina={estado.mueble.orientacionEsquina}
        alAdjuntarCaptura={guardarCaptura3D}
      />

      {/* El modo inspeccion. Es el unico boton que sigue vivo cuando el resto
          de los paneles se esconde —sin el no habria vuelta— asi que vive
          afuera del Marco y no adentro de su barra, que se desmonta entera. */}
      <button
        type="button"
        onClick={() => ponerControlesVisibles((visible) => !visible)}
        aria-pressed={controlesVisibles}
        aria-label={controlesVisibles ? OCULTAR_EDICION : MOSTRAR_EDICION}
        className="tocable fixed left-[calc(0.75rem+env(safe-area-inset-left))]
                   top-[calc(0.75rem+env(safe-area-inset-top))] z-40 rounded-full border
                   border-linea bg-papel/95 text-tinta-2 shadow-lg backdrop-blur"
      >
        <IconoOjo abierto={controlesVisibles} />
      </button>

      {controlesVisibles && (
        <Marco
          titulo={TITULO}
          capaFlotante
          barra={
            <>
              {/* La franja fija de informacion. El total NO es una accion y no se
                  puede ir nunca: es lo que convierte el presupuesto en una
                  negociacion asistida, y desaparecer justo cuando Fernando escribe
                  un ancho seria irse en el unico momento en que hace falta. */}
              <TotalEnVivo intento={intento} />

              {/* Un boton por pared: con la cocina en L hay dos barras y un solo
                  "agregar" no podria decir a cual de las dos va. */}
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
              </div>

              {/* Misión 3: la otra hoja que cambia el mueble entero, junto a
                  "agregar" y no junto a "Volver al inicio"/"Ir al resumen" —
                  esas dos son la salida de la pantalla, y esta sigue
                  editando el mueble en el que Fernando ya está parado. */}
              <div className="mt-2">
                <button
                  type="button"
                  onClick={abrirTerminaciones}
                  className="tocable w-full rounded-xl border border-linea bg-white px-2 text-base
                             font-medium text-tinta-2"
                >
                  {TERMINACIONES}
                </button>
              </div>

              {/* La salida de la pantalla, agregada en el hito 5 —
                  DECISIONES-TECNICAS §7. "Volver al inicio" no arregla nada, asi
                  que va con menos peso visual; "Ir al resumen" es la salida que
                  cierra el presupuesto y lleva el verde lleno, igual que en
                  Terminaciones.tsx. */}
              <div className="mt-2 flex gap-2">
                <button
                  type="button"
                  onClick={volverAlInicio}
                  className="tocable flex-1 rounded-xl border border-linea bg-white px-2 text-base
                             font-medium text-tinta-2"
                >
                  {VOLVER_AL_INICIO}
                </button>
                <button
                  type="button"
                  onClick={irAlResumen}
                  className="tocable flex-1 rounded-xl bg-verde px-2 text-base font-semibold text-white"
                >
                  {IR_AL_RESUMEN}
                </button>
              </div>
            </>
          }
        >
          {/* El encabezado editable, Misión 3: resume el mueble —nombre, alto
              y profundidad— y abre la hoja de medidas. Va debajo del título
              de la pantalla y no lo reemplaza: "Secciones" dice en qué
              pantalla está parado Fernando, esto dice qué mueble está
              editando. */}
          <button
            type="button"
            onClick={abrirMedidas}
            aria-label={editarResumenDelMueble(estado.mueble)}
            className="tocable mt-2 inline-flex gap-2 rounded-lg bg-papel/90 px-2 py-1 text-sm
                       font-medium text-tinta backdrop-blur-sm"
          >
            {resumenDelMueble(estado.mueble)}
            <span aria-hidden>✏️</span>
          </button>

          <div className="mt-4 flex flex-col gap-6">
            {/* Mision L: con dos tramos el mueble esta en esquina, y el rincon
                —siempre tramo[0].cuerpos[0], Mision 4— se dibuja aparte, arriba
                de las dos paredes, en vez de como el primer bloque de la Pared
                1. Es solo el orden en que se pinta: la estructura del mueble no
                cambia, y agregarCuerpo/conCuerpoBorrado siguen operando sobre
                los mismos tramos de siempre. */}
            {esEnEsquina(estado.mueble) && rincon ? (
              <>
                <TarjetaDelRincon
                  cuerpo={rincon}
                  profundidadPared1={profundidadDelTramo(estado.mueble, 0)}
                  profundidadPared2={profundidadDelTramo(estado.mueble, 1)}
                  medidas={medidasDelRinconDe(estado.mueble, rincon, 0)}
                  aviso={avisoDelRinconQueSePasa(excesoDelRincon(estado.mueble))}
                  alTocar={abrirCuerpo}
                />
                {tramos.map((tramo, i) => (
                  <Tramo
                    key={i}
                    tramo={tramo}
                    indice={i}
                    cantidad={tramos.length}
                    profundidadVecina={profundidadVecina(estado.mueble, i)}
                    yaOcupado={yaOcupadoPorElRincon(estado.mueble, i)}
                    sinRincon={i === 0}
                    alTocar={abrirCuerpo}
                    alTocarUnion={(indiceUnion) => abrir(PARAM_UNION, claveDeUnion(i, indiceUnion))}
                    alTocarExtremo={(lado) => abrir(PARAM_EXTREMO, claveDeExtremo(i, lado))}
                  />
                ))}
              </>
            ) : (
              tramos.map((tramo, i) => (
                <Tramo
                  key={i}
                  tramo={tramo}
                  indice={i}
                  cantidad={tramos.length}
                  profundidadVecina={profundidadVecina(estado.mueble, i)}
                  alTocar={abrirCuerpo}
                  alTocarUnion={(indiceUnion) => abrir(PARAM_UNION, claveDeUnion(i, indiceUnion))}
                  alTocarExtremo={(lado) => abrir(PARAM_EXTREMO, claveDeExtremo(i, lado))}
                />
              ))
            )}
          </div>
        </Marco>
      )}

      <HojaDeCuerpo
        mueble={estado.mueble}
        acabados={acabados}
        escrito={estado.medidaEscrita}
        alEscribirMedida={escribirMedida}
        alElegirContenido={elegirContenido}
        alCambiarCantidad={cambiarCantidad}
        alCambiarFondo={cambiarFondo}
        alCambiarBisagras={cambiarBisagras}
        alBorrar={borrarCuerpo}
      />

      <HojaDeUnion mueble={estado.mueble} cotizar={cotizar} alElegir={elegirUnion} />
      <HojaDeExtremo
        mueble={estado.mueble}
        exteriorRevestido={exteriorEsRevestido(estado.mueble, acabados)}
        cotizar={cotizar}
        alElegir={elegirExtremo}
      />

      <HojaDeMedidas mueble={estado.mueble} alCambiarMueble={cambiarMueble} />
      <HojaDeTerminaciones
        mueble={estado.mueble}
        lista={lista}
        acabados={acabados}
        alCambiarMueble={cambiarMueble}
      />
    </>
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
  profundidadVecina,
  yaOcupado = 0,
  sinRincon = false,
  alTocar,
  alTocarUnion,
  alTocarExtremo,
}: {
  tramo: TramoGuardado
  indice: number
  cantidad: number
  /** La de la OTRA pared: es lo que el rincon ciego mide sobre esta. */
  profundidadVecina: number
  /** Lo que el rincon ya se llevo de esta pared sin ser un cuerpo de ella:
   *  su puerta sobre la pared 2. Ver `yaOcupadoPorElRincon`. */
  yaOcupado?: number
  /**
   * Mision L. En la Pared 1 de una esquina el rincon ya tiene su propia
   * tarjeta arriba —`TarjetaDelRincon`— y volver a dibujarlo acá lo contaria
   * dos veces. Con esto en verdadero, la barra, el contador y la lista pasan
   * a hablar de lo que queda DESPUES del rincon (`barraSinRincon` y
   * compañía) en vez del tramo entero.
   */
  sinRincon?: boolean
  alTocar: (cuerpoId: string) => void
  alTocarUnion: (indiceUnion: number) => void
  alTocarExtremo: (lado: LadoDelTramo) => void
}) {
  const barra = sinRincon
    ? barraSinRincon(tramo, profundidadVecina)
    : barraDeTramo(tramo, profundidadVecina, yaOcupado)
  const { titulo, aclaracion } = tituloDeTramo(indice, cantidad, tramo.anchoEspacio)
  // El contador sale de `anchoOcupado`, que es del motor. La pantalla no
  // recalcula esa cuenta: ya tiene adentro las uniones compartidas y el ancho
  // util del esquinero, incluido el arreglo de la 1.3.
  const contador = contadorDeTramo(
    sinRincon
      ? estadoSinRincon(tramo, profundidadVecina)
      : estadoDelTramo(tramo, profundidadVecina, yaOcupado),
  )
  const filas = sinRincon
    ? filasSinRincon(tramo, profundidadVecina)
    : filasDeTramo(tramo, profundidadVecina)
  // Las puntas del mueble son del TRAMO, no de lo que esta barra dibuja: el
  // rincon sigue siendo parte de esta pared aunque ya no se vea acá, asi que
  // "hay contenido" se pregunta sobre `tramo.cuerpos` entero y no sobre
  // `barra.bloques`, que en la Pared 1 puede estar vacío con el rincon solo.
  const hayCuerpos = tramo.cuerpos.length > 0

  return (
    // Mision 2: fondo traslucido para que el mueble 3D se perciba detras del
    // titulo y el contador —el unico texto de este bloque que no tenia ya su
    // propio fondo opaco (la barra proporcional y la lista de abajo si lo
    // tienen, y siguen igual).
    <section className="rounded-xl bg-papel/90 p-3 shadow-sm backdrop-blur-sm">
      <h2 className="text-sm font-medium text-tinta">{titulo}</h2>
      {aclaracion && <p className="text-xs text-tinta-3">{aclaracion}</p>}
      <BarraProporcional
        barra={barra}
        hayCuerpos={hayCuerpos}
        extremos={{ izq: tramo.extremoIzq, der: tramo.extremoDer }}
        alTocar={alTocar}
        alTocarUnion={alTocarUnion}
        alTocarExtremo={alTocarExtremo}
      />
      <p className={`mt-1 text-xs ${contador.esAviso ? 'text-alerta' : 'text-tinta-2'}`}>
        {contador.texto}
      </p>
      {filas.some((fila) => fila.clase === 'cuerpo') && (
        <ListaDeLaPared
          filas={filas}
          alTocarCuerpo={alTocar}
          alTocarUnion={alTocarUnion}
          alTocarExtremo={alTocarExtremo}
        />
      )}
    </section>
  )
}

/**
 * La tarjeta destacada del rincón, Mision L.
 *
 * Arriba de las dos paredes y no como el primer bloque de la Pared 1: con dos
 * brazos que pueden tener una profundidad distinta cada uno, mezclar el
 * rincón adentro de una barra que ya tiene su propia escala dejaba de alcanzar
 * para decir las dos medidas. Estructuralmente sigue siendo
 * `tramo[0].cuerpos[0]` (Mision 4): esto es solo dónde se dibuja.
 *
 * Se toca igual que cualquier otra sección —abre la misma hoja de
 * contenido, `?cuerpo=<id>`— nada más que con más lugar para explicar las dos
 * profundidades de una vez.
 */
function TarjetaDelRincon({
  cuerpo,
  profundidadPared1,
  profundidadPared2,
  medidas,
  aviso,
  alTocar,
}: {
  cuerpo: Cuerpo
  profundidadPared1: number
  profundidadPared2: number
  /** Lo que ocupa sobre cada pared y sus dos puertas, del motor. */
  medidas: MedidasDelRincon
  /** Si se pasa de alguna pared. Ver `excesoDelRincon`. */
  aviso: string | null
  alTocar: (cuerpoId: string) => void
}) {
  return (
    <button
      type="button"
      onClick={() => alTocar(cuerpo.id)}
      aria-label={etiquetaDeLaTarjetaDelRincon(profundidadPared1, profundidadPared2)}
      className="tocable flex w-full flex-col items-start gap-1 rounded-xl border-2 border-marron
                 bg-marron/5 p-3 text-left shadow-sm"
    >
      <span className="text-sm font-semibold text-marron">{NOMBRE_DE_TIPO.esquinero}</span>
      <span className="text-xs text-tinta-2">
        {profundidadesDelRincon(profundidadPared1, profundidadPared2)}
      </span>
      <span className="text-xs text-tinta-2">{ocupacionDelRincon(medidas)}</span>
      {aviso && <span className="text-xs text-alerta">{aviso}</span>}
    </button>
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
  alTocarUnion,
  alTocarExtremo,
}: {
  filas: FilaDeLista[]
  alTocarCuerpo: (cuerpoId: string) => void
  alTocarUnion: (indiceUnion: number) => void
  alTocarExtremo: (lado: LadoDelTramo) => void
}) {
  return (
    <div className="mt-3">
      <h3 className="text-xs text-tinta-3">{TITULO_DE_LA_LISTA}</h3>
      <ul
        aria-label={TITULO_DE_LA_LISTA}
        className="mt-1 overflow-hidden rounded-lg border border-linea bg-white"
      >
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

          if (fila.clase === 'union') {
            return (
              <li
                key={`u-${fila.indice}`}
                className="border-b border-linea bg-papel last:border-b-0"
              >
                <button
                  type="button"
                  onClick={() => alTocarUnion(fila.indice)}
                  className="tocable min-h-11 w-full justify-between px-3 text-left"
                >
                  <span className="text-sm text-tinta-2">{tituloDeUnion(fila.indice)}</span>
                  <span className="text-sm text-tinta">{ESTADO_DE_UNION[fila.union].nombre}</span>
                </button>
              </li>
            )
          }

          return (
            <li key={`e-${fila.lado}`} className="border-b border-linea bg-papel last:border-b-0">
              <button
                type="button"
                onClick={() => alTocarExtremo(fila.lado)}
                className="tocable min-h-11 w-full justify-between px-3 text-left"
              >
                <span className="text-sm text-tinta-2">{NOMBRE_DE_LADO[fila.lado]}</span>
                <span className="text-sm text-tinta">{ESTADO_DE_EXTREMO[fila.estado].nombre}</span>
              </button>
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
  hayCuerpos,
  extremos,
  alTocar,
  alTocarUnion,
  alTocarExtremo,
}: {
  barra: ReturnType<typeof barraDeTramo>
  /**
   * Si el TRAMO tiene contenido, mas alla de lo que esta barra dibuja. Mision
   * L: en la Pared 1 de una esquina, con el rincon solo y nada mas cargado
   * todavia, `barra.bloques` viene vacío —el rincon ya tiene su tarjeta
   * arriba y no vuelve a dibujarse acá— pero las puntas del mueble siguen
   * siendo del tramo entero, asi que tienen que poder tocarse igual.
   */
  hayCuerpos: boolean
  extremos: { izq: Extremo; der: Extremo }
  alTocar: (cuerpoId: string) => void
  alTocarUnion: (indiceUnion: number) => void
  alTocarExtremo: (lado: LadoDelTramo) => void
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
        {barra.bloques.map((bloque, i) => (
          <Fragment key={bloque.cuerpoId}>
            {/* La linea ENTRE dos bloques es el panel, literalmente
                (ESPECIFICACION 6.4). No esta a escala y no puede estarlo: 1,8 cm
                en una pared de 300 es medio punto porcentual, o sea invisible.
                Es simbolica pero consistente — la doble mide exactamente el
                doble de la simple, porque eso es lo que es. */}
            {i > 0 && (
              <LineaDeUnion union={barra.uniones[i - 1]} alTocar={() => alTocarUnion(i - 1)} />
            )}
            <Bloque bloque={bloque} alTocar={alTocar} />
          </Fragment>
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

      {/* Las dos puntas del mueble. Van posicionadas encima de los bloques y no
          adentro de la fila, para no comerle ancho a la proporcion: la barra
          tiene que seguir diciendo la verdad sobre cuanta pared queda. */}
      {hayCuerpos && (
        <>
          <PuntaDelMueble lado="izq" estado={extremos.izq} alTocar={alTocarExtremo} />
          <PuntaDelMueble lado="der" estado={extremos.der} alTocar={alTocarExtremo} />
        </>
      )}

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
 * Una punta del mueble, en la barra.
 *
 * Los tres estados se distinguen a la vista, que es de lo que se trata:
 * **revestido** va lleno y oscuro —es la placa cara—, **blanco** va claro con
 * borde, y **sin panel** no dibuja panel: queda la marca punteada de donde
 * estaria. Esa tercera es la que ESPECIFICACION 5.3 llama abaratar sin perder
 * el aspecto, y es la unica de las tres que no genera pieza.
 */
function PuntaDelMueble({
  lado,
  estado,
  alTocar,
}: {
  lado: LadoDelTramo
  estado: Extremo
  alTocar: (lado: LadoDelTramo) => void
}) {
  const pinta: Record<Extremo, string> = {
    visible: 'bg-marron',
    oculto: 'bg-white border border-tinta-3',
    sin_lateral: 'border border-dashed border-tinta-3',
  }
  return (
    <button
      type="button"
      onClick={() => alTocar(lado)}
      aria-label={etiquetaDeExtremo(lado, estado)}
      className={`absolute inset-y-0 z-10 w-4 ${lado === 'izq' ? 'left-0' : 'right-0'}`}
    >
      <span className={`block h-full w-full ${pinta[estado]}`} aria-hidden />
    </button>
  )
}

/**
 * El panel entre dos secciones, en la barra.
 *
 * Ancho fijo y no proporcional, a proposito: 1,8 cm de una pared de 300 es medio
 * punto porcentual y no se veria. Lo que si se respeta es la proporcion ENTRE
 * las dos opciones — la doble mide el doble que la compartida— porque eso es
 * exactamente lo que las diferencia: dos paneles contra uno.
 *
 * El area tocable es mas ancha que el dibujo. Es la unica forma de que una linea
 * de 4 px se pueda tocar con el dedo, y por eso la misma union tambien esta en
 * la lista de abajo, a ancho completo.
 */
function LineaDeUnion({ union, alTocar }: { union: Union; alTocar: () => void }) {
  const doble = union === 'doble'
  return (
    <button
      type="button"
      onClick={alTocar}
      aria-label={ETIQUETA_DE_UNION[union]}
      className="relative z-10 -mx-2 flex h-full w-4 shrink-0 items-center justify-center"
    >
      <span
        className={`h-full bg-tinta-2 ${doble ? 'w-2' : 'w-1'}`}
        style={doble ? { boxShadow: 'inset 0 0 0 1px var(--color-papel)' } : undefined}
        aria-hidden
      />
    </button>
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

  // Cuanto se movio con el ultimo toque, y por unos segundos.
  //
  // Sin esto, cambiar una union de doble a compartida repinta un numero
  // parecido en el mismo lugar y no se nota: se pierde la mitad de la pantalla,
  // que es justamente el momento en que Fernando toca y el cliente mira.
  const [movimiento, setMovimiento] = useState<number | null>(null)
  const anterior = useRef<number | null>(total)

  useEffect(() => {
    const previo = anterior.current
    anterior.current = total
    if (total === null || previo === null || total === previo) return

    setMovimiento(total - previo)
    const reloj = setTimeout(() => setMovimiento(null), SEGUNDOS_DEL_MOVIMIENTO)
    return () => clearTimeout(reloj)
  }, [total])

  return (
    <div>
      <div className="flex items-baseline justify-between gap-3">
        <span className="text-sm text-tinta-2">{ETIQUETA_TOTAL}</span>
        <span className="flex items-baseline gap-2">
          {movimiento !== null && (
            <span
              className={`rounded px-1.5 py-0.5 text-xs font-semibold ${
                movimiento < 0 ? 'bg-verde/15 text-verde' : 'bg-alerta/15 text-alerta'
              }`}
            >
              {diferenciaDePrecio(movimiento)}
            </span>
          )}
          {/* El color sigue a la DIRECCION, no al hecho de que se movio. Pintar
              de verde una subida —que es lo que hacia hasta que se vio en la
              pantalla— es decirle a Fernando que ahorro justo cuando gasto. */}
          <span
            className={`text-2xl font-semibold tabular-nums transition-colors duration-500 ${
              falla
                ? 'text-tinta-3'
                : movimiento === null
                  ? 'text-tinta'
                  : movimiento < 0
                    ? 'text-verde'
                    : 'text-alerta'
            }`}
          >
            {total === null ? '—' : `$${formatearPesos(total)}`}
          </span>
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
