import { useState } from 'react'
import type { ItemPrecio } from '../../motor/motor.ts'
import { diasEntre, estadoDelItem, formatearPesos, interpretarPesos } from './logica.ts'
import { SelloConfianza } from './piezas.tsx'

interface Props {
  item: ItemPrecio
  original: ItemPrecio
  hoy: string
  alCambiar: (precio: number) => void
}

export function ItemDePrecio({ item, original, hoy, alCambiar }: Props) {
  // El texto crudo mientras se edita. Fuera del foco se muestra formateado,
  // que es como Fernando lee un precio: 93.000 y no 93000.
  const [enFoco, setEnFoco] = useState(false)
  const [texto, setTexto] = useState('')

  const estado = estadoDelItem(item, hoy)
  const dias = diasEntre(item.actualizadoEn, hoy)
  const sinGuardar = item.precio !== original.precio

  const antiguedad = {
    sin_cargar: <span className="font-semibold text-alerta">Sin precio cargado</span>,
    vencido: <span className="font-semibold text-alerta">Desactualizado · {dias} días</span>,
    al_dia: <span className="text-tinta-3">Actualizado hace {dias} días</span>,
  }[estado]

  return (
    <li
      className={`border-b border-linea px-3 py-2 last:border-b-0 ${
        sinGuardar ? 'bg-verde/5' : ''
      }`}
    >
      <div className="flex items-center gap-3">
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm text-tinta">{item.descripcion}</p>
          <p className="text-xs text-tinta-3">por {item.unidad}</p>
        </div>

        <div className="flex items-center gap-1">
          <span className="text-sm text-tinta-3">$</span>
          <input
            // inputMode y no type="number": en iOS el number trae rarezas con
            // la coma y el punto, y muestra flechitas que en un telefono no
            // sirven para nada.
            inputMode="numeric"
            aria-label={`Precio de ${item.descripcion}`}
            value={enFoco ? texto : formatearPesos(item.precio)}
            onFocus={() => {
              setTexto(item.precio === 0 ? '' : String(item.precio))
              setEnFoco(true)
            }}
            onChange={(e) => {
              setTexto(e.target.value)
              const valor = interpretarPesos(e.target.value)
              if (valor !== null && valor >= 0) alCambiar(valor)
            }}
            onBlur={() => setEnFoco(false)}
            className={`h-11 w-28 rounded-lg border px-2 text-right text-base tabular-nums
                        ${estado === 'sin_cargar' ? 'border-alerta text-alerta' : 'border-linea text-tinta'}`}
          />
        </div>
      </div>

      <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
        {antiguedad}
        <SelloConfianza confianza={item.confianza} />
        {sinGuardar && (
          <span className="text-verde">Sin guardar · antes {formatearPesos(original.precio)}</span>
        )}
      </div>
    </li>
  )
}
