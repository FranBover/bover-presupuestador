import { useState } from 'react'
import type { Acabado, ListaPreciosGuardada, MuebleGuardado } from '../../datos/tipos.ts'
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
} from '../terminaciones/logica.ts'
import { FormularioDeTerminaciones } from '../terminaciones/FormularioDeTerminaciones.tsx'
import { HOJA_TERMINACIONES, PARAM_HOJA } from '../../rutas/rutas'
import { Hoja } from '../../superpuestas/Hoja'
import { TITULO_HOJA_TERMINACIONES } from './textos.ts'

/**
 * La hoja de terminaciones, sobre la pantalla 4. Misión 3: el mismo
 * formulario de la pantalla 6 —`FormularioDeTerminaciones`, compartido con
 * `Terminaciones.tsx`— reabierto acá.
 *
 * A diferencia de la hoja de medidas, esta no necesita un `FormularioMueble`
 * intermedio: los seis campos de terminaciones viven directo en el
 * `MuebleGuardado` y cada handler ya devuelve un mueble nuevo (los mismos
 * `conAcabado`/`conZocalo`/etc. de `terminaciones/logica.ts`). Por eso
 * escribe derecho en `alCambiarMueble` —el `store` de Cuerpos.tsx— sin una
 * copia local del mueble: solo el texto tipeado en la altura del zócalo hace
 * falta guardarlo aparte, con el mismo motivo que `HojaDeMedidas` documenta
 * sobre por qué vive acá y no en `Cuerpos.tsx`.
 */
export function HojaDeTerminaciones({
  mueble,
  lista,
  acabados,
  alCambiarMueble,
}: {
  mueble: MuebleGuardado
  lista: ListaPreciosGuardada
  acabados: Acabado[]
  alCambiarMueble: (mueble: MuebleGuardado) => void
}) {
  const [alturaZocaloEscrita, setAlturaZocaloEscrita] = useState<AlturaZocaloEscrita | null>(null)

  function elegirAcabado(campo: CampoDeAcabado, acabado: Acabado) {
    if (!tienePrecio(acabado, lista.items)) return
    alCambiarMueble(conAcabado(mueble, campo, acabado.id))
  }

  function cambiarZocalo(valor: boolean) {
    alCambiarMueble(conZocalo(mueble, valor))
    // Apagar y volver a prender no deja el ultimo tipeo pisando el numero
    // que quedo guardado.
    setAlturaZocaloEscrita(null)
  }

  function escribirAlturaZocalo(texto: string) {
    const { mueble: conLaAltura, escrito } = alEscribirAlturaZocalo(mueble, texto)
    alCambiarMueble(conLaAltura)
    setAlturaZocaloEscrita(escrito)
  }

  return (
    <Hoja
      parametro={PARAM_HOJA}
      valor={HOJA_TERMINACIONES}
      titulo={TITULO_HOJA_TERMINACIONES}
      sobreLaBarra
    >
      <FormularioDeTerminaciones
        mueble={mueble}
        acabados={acabados}
        items={lista.items}
        alturaZocaloEscrita={alturaZocaloEscrita}
        alElegirAcabado={elegirAcabado}
        alCambiarCierreSuavePuertas={(valor) =>
          alCambiarMueble(conCierreSuavePuertas(mueble, valor))
        }
        alCambiarCierreSuaveCajones={(valor) =>
          alCambiarMueble(conCierreSuaveCajones(mueble, valor))
        }
        alCambiarManijas={(valor) => alCambiarMueble(conManijas(mueble, valor))}
        alEscribirTipoManija={(texto) => alCambiarMueble(conTipoManija(mueble, texto))}
        alCambiarZocalo={cambiarZocalo}
        alEscribirAlturaZocalo={escribirAlturaZocalo}
      />
    </Hoja>
  )
}
