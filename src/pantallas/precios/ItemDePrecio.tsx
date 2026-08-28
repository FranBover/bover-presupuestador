import { useState } from 'react'
import type { ItemPrecio } from '../../motor/motor.ts'
import { formatearPesos } from '../../formato.ts'
import { interpretarPesos } from './logica.ts'
import { textoDeEstado, textoDeOrigen } from './textos.ts'
import { SelloConfianza } from '../../componentes/SelloConfianza.tsx'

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

  const estado = textoDeEstado(item, hoy)
  const sinGuardar = item.precio !== original.precio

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
                        ${estado.esAlerta && item.precio === 0 ? 'border-alerta text-alerta' : 'border-linea text-tinta'}`}
          />
        </div>
      </div>

      <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
        <span className={estado.esAlerta ? 'font-semibold text-alerta' : 'text-tinta-3'}>
          {estado.antiguedad}
        </span>
        <SelloConfianza
          confianza={item.confianza}
          texto={estado.confianza}
          explicacion={estado.explicacionConfianza}
          // De donde salio el numero. Es lo que permite decidir si estaba bien
          // o mal, en vez de solo desconfiar.
          detalle={textoDeOrigen(item)}
        />
        {sinGuardar && (
          <span className="text-verde">Sin guardar · antes {formatearPesos(original.precio)}</span>
        )}
      </div>
    </li>
  )
}
