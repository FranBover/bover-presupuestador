import { useMemo, useRef } from 'react'
import { useLoaderData, useNavigate } from 'react-router-dom'
import { Marco } from '../../componentes/Marco'
import { db } from '../../datos/db.ts'
import { guardarPresupuesto } from '../../datos/repositorios.ts'
import type { Acabado, MuebleGuardado } from '../../datos/tipos.ts'
import { comoListaDelMotor, intentarTotalEfectivo, type Intento } from '../../datos/totales.ts'
import { useAutoguardado } from '../../estado/useAutoguardado.ts'
import { avisoDeFalla, formatearPesos } from '../../formato.ts'
import { rutas } from '../../rutas/rutas'
import type { DatosDeTerminaciones } from './cargador.ts'
import { FormularioDeTerminaciones } from './FormularioDeTerminaciones.tsx'
import {
  alEscribirAlturaZocalo,
  conAcabado,
  conCierreSuaveCajones,
  conCierreSuavePuertas,
  conManijas,
  conTipoManija,
  conZocalo,
  tienePrecio,
  type AlturaZocaloEscrita,
  type CampoDeAcabado,
} from './logica.ts'
import { AGREGAR_OTRO_MUEBLE, ETIQUETA_TOTAL, IR_AL_RESUMEN, TITULO } from './textos.ts'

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
      <div className="mt-4">
        <FormularioDeTerminaciones
          mueble={estado.mueble}
          acabados={acabados}
          items={lista.items}
          alturaZocaloEscrita={estado.alturaZocaloEscrita}
          alElegirAcabado={elegirAcabado}
          alCambiarCierreSuavePuertas={cambiarCierreSuavePuertas}
          alCambiarCierreSuaveCajones={cambiarCierreSuaveCajones}
          alCambiarManijas={cambiarManijas}
          alEscribirTipoManija={escribirTipoManija}
          alCambiarZocalo={cambiarZocalo}
          alEscribirAlturaZocalo={escribirAlturaZocalo}
        />
      </div>
    </Marco>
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
