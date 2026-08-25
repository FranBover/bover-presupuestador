import { useState } from 'react'
import type { ItemPrecio } from '../../motor/motor.ts'
import {
  formatearPesos,
  formatearPorcentaje,
  interpretarPorcentaje,
  resumirAjuste,
} from './logica.ts'
import { Boton, Confirmacion } from './piezas.tsx'

interface Props {
  items: Record<string, ItemPrecio>
  hayCambiosSinGuardar: boolean
  alAjustar: (porcentaje: number) => void
}

/**
 * La accion principal de la pantalla, no un boton mas entre otros.
 *
 * ESPECIFICACION 6.9: asi se mantiene una lista de precios en Argentina. Llega
 * el aumento del proveedor y sube todo de una. Sin esto, Fernando edita trece
 * campos a mano cada dos meses y deja de hacerlo.
 */
export function AjusteGeneral({ items, hayCambiosSinGuardar, alAjustar }: Props) {
  const [texto, setTexto] = useState('')
  const [confirmando, setConfirmando] = useState(false)

  const porcentaje = interpretarPorcentaje(texto)
  const valido = porcentaje !== null && porcentaje !== 0
  const resumen = valido ? resumirAjuste(items, porcentaje) : null

  return (
    <section className="mt-4 rounded-xl border-2 border-verde bg-white p-3">
      <h2 className="text-base font-semibold text-tinta">Ajustar toda la lista</h2>
      <p className="mt-0.5 text-sm text-tinta-2">
        Llegó el aumento del proveedor y sube todo junto.
      </p>

      <div className="mt-3 flex items-center gap-2">
        <input
          inputMode="decimal"
          aria-label="Porcentaje de ajuste"
          placeholder="15"
          value={texto}
          onChange={(e) => {
            setTexto(e.target.value)
            setConfirmando(false)
          }}
          className="h-11 w-24 rounded-lg border border-linea px-3 text-right text-lg tabular-nums"
        />
        <span className="text-lg text-tinta-2">%</span>
        <div className="ml-auto">
          <Boton tono="principal" deshabilitado={!valido} onClick={() => setConfirmando(true)}>
            Ajustar
          </Boton>
        </div>
      </div>

      {hayCambiosSinGuardar && (
        <p className="mt-2 text-xs text-alerta">
          Tenés cambios sin guardar. El ajuste se aplica sobre la lista guardada, no sobre ellos.
        </p>
      )}

      {confirmando && resumen && (
        <Confirmacion
          pregunta={`¿Ajustar ${resumen.seAjustan} precios ${formatearPorcentaje(resumen.porcentaje)}?`}
          textoConfirmar="Sí, ajustar"
          alConfirmar={() => {
            setConfirmando(false)
            setTexto('')
            alAjustar(resumen.porcentaje)
          }}
          alCancelar={() => setConfirmando(false)}
          detalle={
            <>
              {/* Un ejemplo concreto es lo que hace visible un 150 tipeado por
                  error: el numero de llegada se lee y salta a la vista. */}
              {resumen.ejemplo && (
                <p>
                  {resumen.ejemplo.descripcion}: de{' '}
                  <strong className="tabular-nums">${formatearPesos(resumen.ejemplo.antes)}</strong>{' '}
                  a{' '}
                  <strong className="tabular-nums text-tinta">
                    ${formatearPesos(resumen.ejemplo.despues)}
                  </strong>
                  .
                </p>
              )}
              {resumen.enCero > 0 && (
                <p className="mt-1">
                  {resumen.enCero} ítems sin precio cargado quedan como están, en cero.
                </p>
              )}
              <p className="mt-1">Se crea una versión nueva de la lista.</p>
            </>
          }
        />
      )}
    </section>
  )
}
