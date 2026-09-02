import { Campo } from '../../componentes/Campo'
import { DosOpciones } from '../../componentes/DosOpciones'
import { SelloConfianza } from '../../componentes/SelloConfianza'
import { aMuebleDelMotor } from '../../datos/conversion.ts'
import type { Acabado, MuebleGuardado } from '../../datos/tipos.ts'
import type { ItemPrecio } from '../../motor/motor.ts'
import {
  textoDeAlturaZocalo,
  tienePrecio,
  type AlturaZocaloEscrita,
  type CampoDeAcabado,
} from './logica.ts'
import {
  AYUDA_TIPO_MANIJA,
  ETIQUETAS,
  EXPLICACION_ALTURA_ZOCALO,
  NO,
  SELLO_ALTURA_ZOCALO,
  SI,
  SIN_PRECIO_EN_LISTA,
} from './textos.ts'

const SI_NO = [
  { valor: true, nombre: SI },
  { valor: false, nombre: NO },
]

/**
 * El cuerpo del formulario de la pantalla 6 —acabados, cierres suaves,
 * manijas, zócalo—, separado de `Terminaciones.tsx` en la Misión 3:
 * `Cuerpos.tsx` lo reabre en una hoja sobre el 3D (`HojaDeTerminaciones.tsx`)
 * con la misma razón que llevó a extraer `FormularioDeMedidas`.
 *
 * A diferencia de ese, no hace falta un `estado` intermedio: los seis campos
 * viven directo en el `MuebleGuardado`, así que este formulario es puramente
 * controlado por el mueble mismo y por handlers que ya devuelven un mueble
 * nuevo — ni siquiera cambia entre las dos pantallas que lo usan.
 */
export function FormularioDeTerminaciones({
  mueble,
  acabados,
  items,
  alturaZocaloEscrita,
  alElegirAcabado,
  alCambiarCierreSuavePuertas,
  alCambiarCierreSuaveCajones,
  alCambiarManijas,
  alEscribirTipoManija,
  alCambiarZocalo,
  alEscribirAlturaZocalo,
}: {
  mueble: MuebleGuardado
  acabados: Acabado[]
  items: Record<string, ItemPrecio>
  /** Lo tipeado en el campo de altura del zócalo, o null si no hay nada pendiente. */
  alturaZocaloEscrita: AlturaZocaloEscrita | null
  alElegirAcabado: (campo: CampoDeAcabado, acabado: Acabado) => void
  alCambiarCierreSuavePuertas: (valor: boolean) => void
  alCambiarCierreSuaveCajones: (valor: boolean) => void
  alCambiarManijas: (valor: boolean) => void
  alEscribirTipoManija: (texto: string) => void
  alCambiarZocalo: (valor: boolean) => void
  alEscribirAlturaZocalo: (texto: string) => void
}) {
  // Si el interior no es blanco, todo lo oculto se sigue cobrando como placa
  // blanca igual: DECISIONES-TECNICAS 5 y conversion.ts. El aviso ya viene
  // armado como oracion completa, no se vuelve a escribir aca.
  const avisoInterior = aMuebleDelMotor(mueble, acabados).avisos.find(
    (a) => a.codigo === 'acabado_interior_no_se_cobra',
  )

  return (
    <div className="flex flex-col gap-4">
      <div>
        <SelectorDeAcabado
          etiqueta={ETIQUETAS.acabadoInterior}
          acabados={acabados}
          items={items}
          elegido={mueble.acabadoInterior}
          alElegir={(a) => alElegirAcabado('acabadoInterior', a)}
        />
        {avisoInterior && <p className="mt-1 text-xs text-alerta">{avisoInterior.mensaje}</p>}
      </div>

      <SelectorDeAcabado
        etiqueta={ETIQUETAS.acabadoExterior}
        acabados={acabados}
        items={items}
        elegido={mueble.acabadoExterior}
        alElegir={(a) => alElegirAcabado('acabadoExterior', a)}
      />

      <DosOpciones
        etiqueta={ETIQUETAS.cierreSuavePuertas}
        opciones={SI_NO}
        valor={mueble.cierreSuavePuertas}
        alElegir={alCambiarCierreSuavePuertas}
      />

      <DosOpciones
        etiqueta={ETIQUETAS.cierreSuaveCajones}
        opciones={SI_NO}
        valor={mueble.cierreSuaveCajones}
        alElegir={alCambiarCierreSuaveCajones}
      />

      <div>
        <DosOpciones
          etiqueta={ETIQUETAS.manijas}
          opciones={SI_NO}
          valor={mueble.llevaManijas}
          alElegir={alCambiarManijas}
        />
        {mueble.llevaManijas && (
          <div className="mt-3">
            <Campo
              etiqueta={ETIQUETAS.tipoManija}
              valor={mueble.tipoManija ?? ''}
              alCambiar={alEscribirTipoManija}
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
          valor={mueble.llevaZocalo}
          alElegir={alCambiarZocalo}
        />
        {mueble.llevaZocalo && (
          <div className="mt-3">
            <Campo
              etiqueta={ETIQUETAS.alturaZocalo}
              valor={textoDeAlturaZocalo(mueble, alturaZocaloEscrita)}
              alCambiar={alEscribirAlturaZocalo}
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
