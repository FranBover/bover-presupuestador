// Vivia en `pantallas/cuerpos/campos.tsx`, que fue la primera pantalla que lo
// necesito. La pantalla 6 necesita el mismo control para sus cuatro sí/no
// —cierre suave de puertas, cierre suave de cajones, manijas, zócalo— y una
// pantalla importando de otra es la dependencia que ya se saco con
// `SelloConfianza`, `Campo`, `contar` y `formatearPesos`. Vive suelto en
// `componentes/` antes de que sean tres.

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
