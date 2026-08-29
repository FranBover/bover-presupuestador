/**
 * Los dos controles chicos de la hoja de contenido.
 *
 * Los dos son de tocar y ninguno abre el teclado: en esta pantalla el teclado
 * aparece una sola vez —para el ancho— y cada vez que aparece se come media
 * pantalla y tapa el total. Contar puertas con dos botones grandes es un gesto
 * que se hace con el pulgar, parado, con el cliente al lado.
 */

/**
 * Una cantidad, con menos y mas.
 *
 * El menos se deshabilita en cero y no se esconde: un boton que desaparece
 * mueve al de al lado justo cuando el dedo va bajando.
 *
 * `destacada` es la unica pregunta de la hoja (ESPECIFICACION 6.5). Es la misma
 * pieza en los dos lugares porque es el mismo control: lo que cambia es cuanta
 * atencion pide, que es una decision de tamaño y no de comportamiento.
 */
export function Cantidad({
  etiqueta,
  mas,
  menos,
  valor,
  alCambiar,
  destacada = false,
}: {
  etiqueta: string
  /** Como se llama el boton de sumar, para quien no ve el signo. */
  mas: string
  menos: string
  valor: number
  alCambiar: (valor: number) => void
  destacada?: boolean
}) {
  const boton =
    'tocable w-11 shrink-0 rounded-lg border border-linea bg-white text-xl text-tinta ' +
    'disabled:opacity-30'

  return (
    <div role="group" aria-label={etiqueta} className="flex items-center justify-between gap-3">
      <span className={destacada ? 'text-base font-medium text-tinta' : 'text-sm text-tinta-2'}>
        {etiqueta}
      </span>

      <span className="flex shrink-0 items-center gap-2">
        <button
          type="button"
          aria-label={menos}
          disabled={valor <= 0}
          onClick={() => alCambiar(valor - 1)}
          className={boton}
        >
          −
        </button>
        <span
          className={`w-6 text-center tabular-nums ${
            destacada ? 'text-xl font-semibold text-tinta' : 'text-base text-tinta'
          }`}
        >
          {valor}
        </span>
        <button
          type="button"
          aria-label={mas}
          onClick={() => alCambiar(valor + 1)}
          className={boton}
        >
          +
        </button>
      </span>
    </div>
  )
}

/**
 * Dos opciones excluyentes, en una fila.
 *
 * Con dos valores no hace falta una hoja aparte: las dos entran al lado de su
 * etiqueta y se ve cual esta puesta sin abrir nada.
 */
export function DosOpciones<T extends string | number | boolean>({
  etiqueta,
  opciones,
  valor,
  alElegir,
}: {
  etiqueta: string
  opciones: { valor: T; nombre: string }[]
  valor: T
  alElegir: (valor: T) => void
}) {
  return (
    <div role="group" aria-label={etiqueta} className="flex items-center justify-between gap-3">
      <span className="text-sm text-tinta-2">{etiqueta}</span>
      <span className="flex shrink-0 gap-2">
        {opciones.map((opcion) => {
          const elegida = opcion.valor === valor
          return (
            <button
              key={String(opcion.valor)}
              type="button"
              aria-pressed={elegida}
              onClick={() => alElegir(opcion.valor)}
              className={`tocable rounded-lg border px-3 text-sm ${
                elegida
                  ? 'border-verde bg-verde/5 font-medium text-verde'
                  : 'border-linea bg-white text-tinta-2'
              }`}
            >
              {opcion.nombre}
            </button>
          )
        })}
      </span>
    </div>
  )
}
