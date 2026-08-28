import type { ItemPrecio } from '../../motor/motor.ts'
import type { Acabado } from '../../datos/tipos.ts'
import { formatearPesos } from '../../formato.ts'
import { avisoDeGamasSupuestas, explicacionDeGama } from './textos.ts'

const SELLO_GAMA = {
  confirmado: 'Gama confirmada',
  inferido: 'Gama supuesta',
  pendiente: 'Gama a confirmar',
} as const
import { Seccion, Tarjeta } from './piezas.tsx'
import { SelloConfianza } from '../../componentes/SelloConfianza.tsx'

/**
 * ESPECIFICACION 6.9 pone los acabados en esta misma pantalla, y por una razon:
 * nombre, color, textura y precio de placa juntos. Si un acabado existe, tiene
 * precio y tiene como dibujarse.
 */
export function Acabados({
  acabados,
  items,
}: {
  acabados: Acabado[]
  items: Record<string, ItemPrecio>
}) {
  const avisoDeGamas = avisoDeGamasSupuestas(
    acabados.filter((a) => a.confianzaPrecio !== 'confirmado').length,
    acabados.length,
  )

  return (
    <Seccion titulo="Acabados">
      {avisoDeGamas && <p className="mb-2 text-xs text-alerta">{avisoDeGamas}</p>}

      <Tarjeta>
        <ul>
          {acabados.map((acabado) => {
            const item = items[acabado.codigoPrecio]
            return (
              <li
                key={acabado.id}
                className="flex items-center gap-3 border-b border-linea px-3 py-2 last:border-b-0"
              >
                <span
                  aria-hidden
                  className="size-11 shrink-0 rounded-lg border border-linea"
                  style={{ backgroundColor: acabado.colorHex }}
                />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm text-tinta">{acabado.nombre}</p>
                  {/* La etiqueta de veta salio de aca en la tarea 2.4. Decia
                      "con veta" de un grafito liso, que no la tiene: el modelo
                      no puede responder esa pregunta, porque esBlanco contesta
                      otra. Ver DEUDA-MOTOR 14 y 15. Las texturas llegan en el
                      hito 5. */}
                  <p className="text-xs text-tinta-3">
                    {acabado.colorHex}
                    {acabado.texturaUrl ? ' · con textura' : ' · sin textura'}
                  </p>
                  <p className="mt-1 flex flex-wrap items-center gap-2 text-xs">
                    <span className="text-tinta-2">
                      {item ? item.descripcion : 'Sin precio asociado'}
                      {item && (
                        <span className="tabular-nums"> · ${formatearPesos(item.precio)}</span>
                      )}
                    </span>
                    <SelloConfianza
                      confianza={acabado.confianzaPrecio}
                      texto={SELLO_GAMA[acabado.confianzaPrecio]}
                      explicacion={explicacionDeGama(
                        acabado.confianzaPrecio,
                        item ? item.descripcion : 'ningún ítem de la lista',
                      )}
                      detalle={acabado.origen}
                    />
                  </p>
                </div>
              </li>
            )
          })}
        </ul>
      </Tarjeta>
    </Seccion>
  )
}
