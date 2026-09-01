import { useMemo, useRef } from 'react'
import { useLoaderData, useNavigate } from 'react-router-dom'
import { Campo } from '../../componentes/Campo'
import { DosOpciones } from '../../componentes/DosOpciones'
import { Marco } from '../../componentes/Marco'
import { SelloConfianza } from '../../componentes/SelloConfianza'
import { aMuebleDelMotor } from '../../datos/conversion.ts'
import { db } from '../../datos/db.ts'
import { guardarPresupuesto } from '../../datos/repositorios.ts'
import type { Acabado, MuebleGuardado } from '../../datos/tipos.ts'
import { comoListaDelMotor, intentarTotalEfectivo, type Intento } from '../../datos/totales.ts'
import { useAutoguardado } from '../../estado/useAutoguardado.ts'
import { avisoDeFalla, formatearPesos } from '../../formato.ts'
import type { ItemPrecio } from '../../motor/motor.ts'
import { rutas } from '../../rutas/rutas'
import type { DatosDeTerminaciones } from './cargador.ts'
import {
  alEscribirAlturaZocalo,
  conAcabado,
  conCierreSuaveCajones,
  conCierreSuavePuertas,
  conManijas,
  conTipoManija,
  conZocalo,
  tienePrecio,
  textoDeAlturaZocalo,
  type AlturaZocaloEscrita,
  type CampoDeAcabado,
} from './logica.ts'
import {
  AGREGAR_OTRO_MUEBLE,
  AYUDA_TIPO_MANIJA,
  ETIQUETA_TOTAL,
  ETIQUETAS,
  EXPLICACION_ALTURA_ZOCALO,
  IR_AL_RESUMEN,
  NO,
  SELLO_ALTURA_ZOCALO,
  SI,
  SIN_PRECIO_EN_LISTA,
  TITULO,
} from './textos.ts'

const SI_NO = [
  { valor: true, nombre: SI },
  { valor: false, nombre: NO },
]

/** Lo que la pantalla tiene entre manos: el mueble entero, igual que en cuerpos. */
interface EstadoDeLaPantalla {
  mueble: MuebleGuardado
  /** Lo tipeado en el campo de altura del zócalo, o null si no hay nada pendiente. */
  alturaZocaloEscrita: AlturaZocaloEscrita | null
}

/**
 * Pantalla 6 · Terminaciones.
 *
 * Los seis campos ya vienen puestos en el `MuebleGuardado` que trae el
 * loader: `terminacionesPorDefecto` (mueble/logica.ts) los aplicó al crear el
 * mueble en la pantalla 3, con los valores del mueble anterior o, si es el
 * primero, los supuestos de ESPECIFICACION 6.6. Esta pantalla no vuelve a
 * calcular esos defaults: los edita, igual que la pantalla 4 edita el resto
 * del mueble.
 */
export function Terminaciones() {
  const { presupuesto, mueble, lista, acabados } = useLoaderData() as DatosDeTerminaciones
  const navegar = useNavigate()

  // El presupuesto se guarda entero en cada cambio, asi que hay que conservar
  // la ultima version escrita: la del loader queda vieja apenas se guarda una
  // vez. Mismo patron que cuerpos/Cuerpos.tsx.
  const referenciaPresupuesto = useRef(presupuesto)

  const { estado, store } = useAutoguardado<EstadoDeLaPantalla>({
    inicial: () => ({ mueble, alturaZocaloEscrita: null }),
    interesa: (ahora, antes) => ahora.mueble !== antes.mueble,
    guardar: async (actual) => {
      const anterior = referenciaPresupuesto.current
      const muebles = anterior.muebles.map((m) => (m.id === actual.mueble.id ? actual.mueble : m))
      const { presupuesto: escrito } = await guardarPresupuesto(db, { ...anterior, muebles })
      referenciaPresupuesto.current = escrito
    },
  })

  function elegirAcabado(campo: CampoDeAcabado, acabado: Acabado) {
    // Un acabado sin precio en la lista no se puede elegir: la pantalla no lo
    // deshabilita a medias, tambien ignora el toque si por lo que sea llega.
    if (!tienePrecio(acabado, lista.items)) return
    store.setState({ mueble: conAcabado(store.getState().mueble, campo, acabado.id) })
  }

  function cambiarCierreSuavePuertas(valor: boolean) {
    store.setState({ mueble: conCierreSuavePuertas(store.getState().mueble, valor) })
  }

  function cambiarCierreSuaveCajones(valor: boolean) {
    store.setState({ mueble: conCierreSuaveCajones(store.getState().mueble, valor) })
  }

  function cambiarManijas(valor: boolean) {
    store.setState({ mueble: conManijas(store.getState().mueble, valor) })
  }

  function escribirTipoManija(texto: string) {
    store.setState({ mueble: conTipoManija(store.getState().mueble, texto) })
  }

  function cambiarZocalo(valor: boolean) {
    store.setState({
      mueble: conZocalo(store.getState().mueble, valor),
      // Apagar y volver a prender no deja el ultimo tipeo pisando el numero
      // que quedo guardado.
      alturaZocaloEscrita: null,
    })
  }

  function escribirAlturaZocalo(texto: string) {
    const { mueble: conLaAltura, escrito } = alEscribirAlturaZocalo(store.getState().mueble, texto)
    store.setState({ mueble: conLaAltura, alturaZocaloEscrita: escrito })
  }

  function agregarOtroMueble() {
    void navegar(rutas.muebleNuevo(presupuesto.id))
  }

  function irAlResumen() {
    void navegar(rutas.resumen(presupuesto.id))
  }

  // El total del PRESUPUESTO, no el del mueble: es el numero que el cliente
  // escucha. Mismo calculo en memoria que cuerpos/Cuerpos.tsx, para que se
  // mueva con el toque y no 400 ms despues.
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

  // Si el interior no es blanco, todo lo oculto se sigue cobrando como
  // placa blanca igual: DECISIONES-TECNICAS 5 y conversion.ts. El aviso ya
  // viene armado como oracion completa, no se vuelve a escribir aca.
  const avisoInterior = useMemo(
    () =>
      aMuebleDelMotor(estado.mueble, acabados).avisos.find(
        (a) => a.codigo === 'acabado_interior_no_se_cobra',
      ),
    [estado.mueble, acabados],
  )

  return (
    <Marco
      titulo={TITULO}
      barra={
        <>
          <FranjaDeTotal intento={intento} />
          {/* Fila de acciones: patron de DECISIONES-TECNICAS 7, la franja de
              arriba no rota y esta rota debajo. */}
          <div className="mt-2 flex gap-2">
            <button
              type="button"
              onClick={agregarOtroMueble}
              className="tocable flex-1 rounded-xl border border-verde bg-white px-2 text-base
                         font-medium text-verde"
            >
              {AGREGAR_OTRO_MUEBLE}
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
      <div className="mt-4 flex flex-col gap-4">
        <div>
          <SelectorDeAcabado
            etiqueta={ETIQUETAS.acabadoInterior}
            acabados={acabados}
            items={lista.items}
            elegido={estado.mueble.acabadoInterior}
            alElegir={(a) => elegirAcabado('acabadoInterior', a)}
          />
          {avisoInterior && <p className="mt-1 text-xs text-alerta">{avisoInterior.mensaje}</p>}
        </div>

        <SelectorDeAcabado
          etiqueta={ETIQUETAS.acabadoExterior}
          acabados={acabados}
          items={lista.items}
          elegido={estado.mueble.acabadoExterior}
          alElegir={(a) => elegirAcabado('acabadoExterior', a)}
        />

        <DosOpciones
          etiqueta={ETIQUETAS.cierreSuavePuertas}
          opciones={SI_NO}
          valor={estado.mueble.cierreSuavePuertas}
          alElegir={cambiarCierreSuavePuertas}
        />

        <DosOpciones
          etiqueta={ETIQUETAS.cierreSuaveCajones}
          opciones={SI_NO}
          valor={estado.mueble.cierreSuaveCajones}
          alElegir={cambiarCierreSuaveCajones}
        />

        <div>
          <DosOpciones
            etiqueta={ETIQUETAS.manijas}
            opciones={SI_NO}
            valor={estado.mueble.llevaManijas}
            alElegir={cambiarManijas}
          />
          {estado.mueble.llevaManijas && (
            <div className="mt-3">
              <Campo
                etiqueta={ETIQUETAS.tipoManija}
                valor={estado.mueble.tipoManija ?? ''}
                alCambiar={escribirTipoManija}
                autoCapitalize="words"
                ayuda={AYUDA_TIPO_MANIJA}
              />
            </div>
          )}
        </div>

        <div>
          <DosOpciones
            etiqueta={ETIQUETAS.zocalo}
            opciones={SI_NO}
            valor={estado.mueble.llevaZocalo}
            alElegir={cambiarZocalo}
          />
          {estado.mueble.llevaZocalo && (
            <div className="mt-3">
              <Campo
                etiqueta={ETIQUETAS.alturaZocalo}
                valor={textoDeAlturaZocalo(estado.mueble, estado.alturaZocaloEscrita)}
                alCambiar={escribirAlturaZocalo}
                inputMode="numeric"
              />
              <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1">
                <SelloConfianza
                  confianza="inferido"
                  texto={SELLO_ALTURA_ZOCALO}
                  explicacion={EXPLICACION_ALTURA_ZOCALO}
                />
              </div>
            </div>
          )}
        </div>
      </div>
    </Marco>
  )
}

/**
 * Cada acabado del catalogo, tocable salvo el que no tenga precio en la lista
 * vigente.
 *
 * Los sin precio se MUESTRAN igual, marcados con --color-alerta mas la
 * palabra: el color solo nunca alcanza (CLAUDE.md, DECISIONES-TECNICAS 4). No
 * se esconden porque esconder un acabado que existe en el catalogo confundiria
 * mas que mostrarlo apagado.
 */
function SelectorDeAcabado({
  etiqueta,
  acabados,
  items,
  elegido,
  alElegir,
}: {
  etiqueta: string
  acabados: Acabado[]
  items: Record<string, ItemPrecio>
  elegido: string
  alElegir: (acabado: Acabado) => void
}) {
  return (
    <div>
      <p className="text-sm text-tinta-2">{etiqueta}</p>
      <div role="radiogroup" aria-label={etiqueta} className="mt-1 flex flex-col gap-2">
        {acabados.map((acabado) => {
          const conPrecio = tienePrecio(acabado, items)
          const elegidoEste = acabado.id === elegido
          return (
            <button
              key={acabado.id}
              type="button"
              role="radio"
              aria-checked={elegidoEste}
              disabled={!conPrecio}
              onClick={() => alElegir(acabado)}
              className={`tocable min-h-14 w-full items-center justify-start gap-3 rounded-lg
                          border px-3 text-left disabled:opacity-60 ${
                            elegidoEste
                              ? 'border-verde bg-verde/5'
                              : conPrecio
                                ? 'border-linea bg-white'
                                : 'border-alerta/30 bg-alerta/5'
                          }`}
            >
              <span
                aria-hidden
                className="size-8 shrink-0 rounded border border-linea"
                style={{ backgroundColor: acabado.colorHex }}
              />
              <span className="min-w-0 flex-1">
                <span className="block text-base text-tinta">{acabado.nombre}</span>
                {!conPrecio && (
                  <span className="block text-xs text-alerta">{SIN_PRECIO_EN_LISTA}</span>
                )}
              </span>
            </button>
          )
        })}
      </div>
    </div>
  )
}

/**
 * El total en efectivo, en vivo. Franja fija de DECISIONES-TECNICAS 7: no
 * cambia de alto, no rota, no se va nunca. Sin contador de pared: eso es por
 * tramo y esta pantalla no lo tiene.
 *
 * Version sin el aviso animado de "cuanto se movio" que tiene
 * cuerpos/Cuerpos.tsx: ahi hace falta porque el cliente mira cada toque de la
 * barra proporcional: aca el numero se sigue moviendo con cada cambio, que es
 * lo que pide ESPECIFICACION 6.10, pero no hacia falta duplicar la animacion
 * para cumplirlo.
 */
function FranjaDeTotal({ intento }: { intento: Intento }) {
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
    </div>
  )
}
