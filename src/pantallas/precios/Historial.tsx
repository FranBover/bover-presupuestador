import { useState } from 'react'
import type { ListaPreciosGuardada } from '../../datos/tipos.ts'
import { agruparPorCategoria, cambiosEntre, formatearPesos } from './logica.ts'
import { Seccion, Tarjeta } from './piezas.tsx'

/**
 * Historial navegable, ESPECIFICACION 6.9.
 *
 * No hay "restaurar esta version" a proposito: no esta pedido, y habria que
 * decidir antes que pasa con los presupuestos que la usaron.
 */
export function Historial({ versiones }: { versiones: ListaPreciosGuardada[] }) {
  // versiones viene de la mas nueva a la mas vieja.
  const [abierta, setAbierta] = useState<string | null>(null)

  if (versiones.length === 0) return null

  return (
    <Seccion
      titulo={`Historial · ${versiones.length} ${versiones.length === 1 ? 'versión' : 'versiones'}`}
    >
      <Tarjeta>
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
                  className="flex w-full items-center gap-3 px-3 py-3 text-left"
                >
                  <span className="tabular-nums text-sm font-semibold text-tinta">
                    v{version.version}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm text-tinta">{version.nota}</span>
                    <span className="block text-xs text-tinta-3">
                      {version.vigenteDesde}
                      {i === 0 && ' · vigente'}
                      {anterior
                        ? ` · ${cambios.length} ${cambios.length === 1 ? 'ítem cambió' : 'ítems cambiaron'}`
                        : ' · lista inicial'}
                    </span>
                  </span>
                  <span className="text-tinta-3">{estaAbierta ? '−' : '+'}</span>
                </button>

                {estaAbierta && (
                  <div className="border-t border-linea bg-papel px-3 py-2">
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
      </Tarjeta>
    </Seccion>
  )
}
