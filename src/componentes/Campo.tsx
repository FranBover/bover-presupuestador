import { useId, type ReactNode } from 'react'

// Etiqueta arriba y campo abajo, con el alto tocable de 44 px.
//
// Nacio adentro de la pantalla 2 y se mudo aca en la 3.3, cuando la pantalla 3
// necesito el mismo campo para las medidas. Dos copias del mismo input es lo
// que hace que un dia una tenga el alto tocable y la otra no.

interface PropsCampo {
  etiqueta: string
  valor: string
  alCambiar: (valor: string) => void
  tipo?: string
  inputMode?: 'tel' | 'numeric' | 'decimal'
  autoCapitalize?: 'none' | 'words'
  ayuda?: string
  /** La ayuda es un aviso: se pinta en rojo. Nunca bloquea. */
  ayudaEsAviso?: boolean
}

export function Campo({
  etiqueta,
  valor,
  alCambiar,
  tipo = 'text',
  inputMode,
  autoCapitalize = 'none',
  ayuda,
  ayudaEsAviso = false,
}: PropsCampo): ReactNode {
  const id = useId()
  return (
    <div>
      <label htmlFor={id} className="text-sm text-tinta-2">
        {etiqueta}
      </label>
      <input
        id={id}
        type={tipo}
        value={valor}
        inputMode={inputMode}
        autoCapitalize={autoCapitalize}
        autoCorrect="off"
        onChange={(e) => alCambiar(e.target.value)}
        className="mt-1 h-11 w-full rounded-lg border border-linea bg-white px-3 text-base text-tinta"
      />
      {ayuda && (
        <p className={`mt-1 text-xs ${ayudaEsAviso ? 'text-alerta' : 'text-tinta-3'}`}>{ayuda}</p>
      )}
    </div>
  )
}
