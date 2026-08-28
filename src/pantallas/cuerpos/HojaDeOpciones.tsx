import { PARAM_UNION, PARAM_EXTREMO } from '../../rutas/rutas'
import { Hoja } from '../../superpuestas/Hoja'
import type { OpcionConPrecio } from './logica.ts'
import { AHORA, diferenciaDePrecio, totalDeOpcion } from './textos.ts'

/**
 * Una hoja de opciones con su precio, para la unión y para el extremo.
 *
 * Las dos muestran lo mismo y por el mismo motivo: **la app sabe calcular lo que
 * cuesta cada opción, y no sabe cuál corresponde.** Compartir un panel o no es
 * carpintería; que compartirlo ahorre un panel entero y 1,8 cm de pared es
 * aritmética. Se muestran los dos números y decide Fernando, que es el principio
 * de CLAUDE.md en su forma más literal.
 *
 * Va sobre la barra, como la del cuerpo: el total en vivo tiene que seguir
 * viéndose mientras elige, porque es contra ese número que está decidiendo.
 */
export function HojaDeOpciones<T extends string>({
  parametro,
  valor,
  titulo,
  encabezado,
  opciones,
  nombreDe,
  explicacionDe,
  nota,
  alElegir,
}: {
  parametro: typeof PARAM_UNION | typeof PARAM_EXTREMO
  valor: string
  titulo: string
  encabezado: string
  opciones: OpcionConPrecio<T>[]
  nombreDe: (valor: T) => string
  explicacionDe: (valor: T) => string
  /** Lo que hay que aclarar cuando los numeros solos no alcanzan. */
  nota?: string | null
  alElegir: (valor: T) => void
}) {
  return (
    <Hoja parametro={parametro} valor={valor} titulo={titulo} sobreLaBarra>
      {(cerrar) => (
        <div className="pb-2">
          <p className="text-sm text-tinta-2">{encabezado}</p>

          <ul className="mt-3 flex flex-col gap-2">
            {opciones.map((opcion) => (
              <li key={opcion.valor}>
                <button
                  type="button"
                  aria-pressed={opcion.esActual}
                  onClick={() => {
                    // Elegir la que ya está puesta no cambia nada: cerrar es lo
                    // único que puede querer quien la toca.
                    if (!opcion.esActual) alElegir(opcion.valor)
                    cerrar()
                  }}
                  className={`w-full rounded-xl border p-3 text-left ${
                    opcion.esActual ? 'border-verde bg-verde/5' : 'border-linea bg-white'
                  }`}
                >
                  <span className="flex items-baseline justify-between gap-3">
                    <span className="text-base font-medium text-tinta">
                      {nombreDe(opcion.valor)}
                    </span>
                    <span className="shrink-0 text-base tabular-nums text-tinta">
                      {totalDeOpcion(opcion.total)}
                    </span>
                  </span>

                  <span className="mt-1 flex items-baseline justify-between gap-3">
                    <span className="text-xs text-tinta-2">{explicacionDe(opcion.valor)}</span>
                    {/* El número que decide. La que está puesta no lleva
                        diferencia contra sí misma: lleva que es la que está. */}
                    <span
                      className={`shrink-0 text-xs font-semibold ${
                        opcion.esActual
                          ? 'text-verde'
                          : (opcion.diferencia ?? 0) < 0
                            ? 'text-verde'
                            : 'text-tinta-2'
                      }`}
                    >
                      {opcion.esActual ? AHORA : diferenciaDePrecio(opcion.diferencia)}
                    </span>
                  </span>
                </button>
              </li>
            ))}
          </ul>

          {/* Cuando todas cuestan lo mismo, tres numeros iguales sin explicar
              parecen un error de la app. Con la nota dicen algo cierto: que ahi
              no hay plata en juego. */}
          {nota && <p className="mt-3 text-xs text-tinta-2">{nota}</p>}
        </div>
      )}
    </Hoja>
  )
}
