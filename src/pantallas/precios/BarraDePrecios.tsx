import { useState } from 'react'
import type { ItemPrecio } from '../../motor/motor.ts'
import { interpretarPorcentaje, resumirAjuste, type CambioDePrecio } from './logica.ts'
import { Boton, Confirmacion } from './piezas.tsx'
import { mensajeDeAjuste, resumenDeCambios, type Mensaje } from './textos.ts'

/**
 * La barra lleva SIEMPRE la accion que importa en ese momento.
 *
 * En la 2.3 el ajuste general estaba arriba de todo y la barra era del guardado,
 * asi que la accion principal de la pantalla quedaba fuera del alcance del
 * pulgar apenas se hacia scroll. Mover una de las dos hubiera empeorado la otra.
 *
 * Sin cambios sin guardar no hay nada que guardar, asi que la barra es del
 * ajuste, que es para lo que existe la pantalla. En cuanto se toca un precio
 * pasa a guardar y descartar. Es la misma idea que va a necesitar la pantalla 4,
 * donde la barra lleva el total pero tambien tiene que ofrecer agregar cuerpo o
 * ir al resumen segun donde este parado.
 *
 * La transicion entre los dos estados no es un cambio silencioso de botones: la
 * barra cambia de color y de rotulo, con una transicion corta para que se vea
 * que cambio.
 */

export interface Confirmando {
  mensaje: Mensaje
  tono: 'principal' | 'peligro'
  alConfirmar: () => void
}

interface Props {
  items: Record<string, ItemPrecio>
  cambios: CambioDePrecio[]
  confirmando: Confirmando | null
  alPedirConfirmacion: (c: Confirmando) => void
  alCancelarConfirmacion: () => void
  alGuardar: () => void
  alDescartar: () => void
  alAjustar: (porcentaje: number) => void
}

export function BarraDePrecios({
  items,
  cambios,
  confirmando,
  alPedirConfirmacion,
  alCancelarConfirmacion,
  alGuardar,
  alDescartar,
  alAjustar,
}: Props) {
  const [texto, setTexto] = useState('')
  const hayCambios = cambios.length > 0

  // Una confirmacion en curso se queda con la barra entera. Asi las cuatro
  // aparecen siempre en el mismo lugar, debajo del pulgar, en vez de cada una
  // en el rincon donde nacio.
  if (confirmando) {
    return (
      <Confirmacion
        mensaje={confirmando.mensaje}
        tono={confirmando.tono}
        alConfirmar={confirmando.alConfirmar}
        alCancelar={alCancelarConfirmacion}
      />
    )
  }

  if (hayCambios) {
    const resumen = resumenDeCambios(cambios)
    return (
      <div className="flex items-center gap-3">
        <p className="min-w-0 flex-1">
          <span className="block text-sm font-semibold text-verde">{resumen.titulo}</span>
          <span className="block text-xs text-tinta-2">{resumen.aclaracion}</span>
        </p>
        <Boton onClick={alDescartar}>Descartar</Boton>
        <Boton tono="principal" onClick={alGuardar}>
          Guardar
        </Boton>
      </div>
    )
  }

  const porcentaje = interpretarPorcentaje(texto)
  const valido = porcentaje !== null && porcentaje !== 0

  return (
    <div>
      <p className="mb-1 text-xs text-tinta-2">
        Ajustar toda la lista · llegó el aumento del proveedor y sube todo junto
      </p>
      <div className="flex items-center gap-2">
        <input
          inputMode="decimal"
          aria-label="Porcentaje de ajuste"
          placeholder="15"
          value={texto}
          onChange={(e) => setTexto(e.target.value)}
          className="h-11 w-20 rounded-lg border border-linea px-3 text-right text-lg tabular-nums"
        />
        <span className="text-lg text-tinta-2">%</span>
        <div className="ml-auto">
          <Boton
            tono="principal"
            deshabilitado={!valido}
            onClick={() => {
              if (porcentaje === null) return
              alPedirConfirmacion({
                mensaje: mensajeDeAjuste(resumirAjuste(items, porcentaje)),
                tono: 'principal',
                alConfirmar: () => {
                  setTexto('')
                  alAjustar(porcentaje)
                },
              })
            }}
          >
            Ajustar
          </Boton>
        </div>
      </div>
    </div>
  )
}
