import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { ABIERTO, PARAM_HISTORIAL } from '../../rutas/rutas'
import { Hoja } from '../../superpuestas/Hoja'
import type { ListaPreciosGuardada } from '../../datos/tipos.ts'
import { formatearPesos } from '../../formato.ts'
import { agruparPorCategoria, cambiosEntre } from './logica.ts'
import { resumenDeVersion, textoDeEnlaceAHistorial } from './textos.ts'
import { Seccion, Tarjeta } from './piezas.tsx'

/**
 * Historial navegable, ESPECIFICACION 6.9.
 *
 * En la 2.3 se abria en linea y empujaba la pantalla: con seis u ocho versiones
 * iba a ser la mitad del scroll. Ahora es una hoja superpuesta con
 * ?historial=1, que es el mecanismo del hito 0 y esta es la primera vez que se
 * usa con contenido de verdad.
 *
 * No hay "restaurar esta version": no esta pedido y habria que decidir antes
 * que pasa con los presupuestos que la usaron.
 */

/** El renglon que abre la hoja. Es lo unico que queda en el scroll. */
export function EnlaceAHistorial({ versiones }: { versiones: number }) {
  const [parametros, ponerParametros] = useSearchParams()

  const abrir = () => {
    const siguiente = new URLSearchParams(parametros)
    siguiente.set(PARAM_HISTORIAL, ABIERTO)
    ponerParametros(siguiente)
  }

  return (
    <Seccion titulo="Historial">
      <Tarjeta>
        <button
          type="button"
          onClick={abrir}
          className="flex w-full items-center gap-3 px-3 py-3 text-left"
        >
          <span className="min-w-0 flex-1 text-sm text-tinta">
            {textoDeEnlaceAHistorial(versiones)}
          </span>
          <span aria-hidden className="text-tinta-3">
            ›
          </span>
        </button>
      </Tarjeta>
    </Seccion>
  )
}

export function HojaDeHistorial({ versiones }: { versiones: ListaPreciosGuardada[] }) {
  // versiones viene de la mas nueva a la mas vieja.
  const [abierta, setAbierta] = useState<string | null>(null)

  return (
    <Hoja parametro={PARAM_HISTORIAL} valor={ABIERTO} titulo="Historial de precios">
      <ul>
        {versiones.map((version, i) => {
          const anterior = versiones[i + 1]
          const cambios = anterior ? cambiosEntre(anterior.items, version.items) : []
          const estaAbierta = abierta === version.id

          return (
            <li key={version.id} className="border-b border-linea last:border-b-0">
              <button
                type="button"
                onClick={() => setAbierta(estaAbierta ? null : version.id)}
                className="flex w-full items-center gap-3 py-3 text-left"
              >
                <span className="text-sm font-semibold tabular-nums text-tinta">
                  v{version.version}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-sm text-tinta">{version.nota}</span>
                  <span className="block text-xs text-tinta-3">
                    {resumenDeVersion(
                      version.vigenteDesde,
                      i === 0,
                      anterior ? cambios.length : null,
                    )}
                  </span>
                </span>
                <span aria-hidden className="text-tinta-3">
                  {estaAbierta ? '−' : '+'}
                </span>
              </button>

              {estaAbierta && (
                <div className="mb-3 rounded-lg border border-linea bg-white px-3 py-2">
                  {cambios.length > 0 && (
                    <>
                      <p className="mb-1 text-xs font-semibold text-tinta-2">
                        Qué cambió respecto de v{anterior?.version}
                      </p>
                      <ul className="mb-3">
                        {cambios.map((c) => (
                          <li key={c.codigo} className="py-0.5 text-xs text-tinta-2">
                            {c.descripcion}:{' '}
                            <span className="tabular-nums">
                              {c.antes === null ? '—' : `$${formatearPesos(c.antes)}`}
                            </span>{' '}
                            →{' '}
                            <span className="tabular-nums text-tinta">
                              {c.despues === null ? '—' : `$${formatearPesos(c.despues)}`}
                            </span>
                          </li>
                        ))}
                      </ul>
                    </>
                  )}

                  <p className="mb-1 text-xs font-semibold text-tinta-2">
                    La lista completa, solo lectura
                  </p>
                  {agruparPorCategoria(version.items).map((grupo) => (
                    <div key={grupo.clave} className="mb-2">
                      <p className="text-[11px] tracking-wide text-tinta-3 uppercase">
                        {grupo.titulo}
                      </p>
                      <ul>
                        {grupo.items.map((item) => (
                          <li
                            key={item.codigo}
                            className="flex justify-between py-0.5 text-xs text-tinta-2"
                          >
                            <span className="truncate pr-2">{item.descripcion}</span>
                            <span className="tabular-nums">${formatearPesos(item.precio)}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  ))}
                </div>
              )}
            </li>
          )
        })}
      </ul>
    </Hoja>
  )
}
