import type { ReactNode } from 'react'
import { useSearchParams } from 'react-router-dom'

/**
 * Hoja sobre la pantalla actual, montada cuando aparece su parametro de
 * busqueda y cerrada al quitarlo.
 *
 * Ese es el mecanismo del hito 0: las superpuestas viajan en el parametro y no
 * en la ruta, asi que el gesto de volver de iOS las cierra en vez de sacar a
 * Fernando de la pantalla en la que estaba. La decision esta en
 * DECISIONES-TECNICAS 2.
 *
 * La hoja no desmonta lo que hay abajo: la pantalla sigue viva y con su estado,
 * asi que cerrar deja todo como estaba, incluidos los cambios sin guardar.
 */
export function Hoja({
  parametro,
  valor = '1',
  titulo,
  sobreLaBarra = false,
  children,
}: {
  parametro: string
  valor?: string
  titulo: string
  /**
   * Deja la barra de abajo afuera de la hoja: visible y tocable.
   *
   * Existe por la pantalla 4. Ahi la barra lleva el total en vivo, que
   * ESPECIFICACION 6.4 pide "visible y actualizandose con cada toque", y la hoja
   * que se abre al tocar un cuerpo es JUSTO donde se escribe el ancho que lo
   * mueve. Con la hoja tapando la barra, el numero desaparece en el unico
   * momento en el que hace falta: Fernando escribiendo y el cliente mirando.
   *
   * Se apoya en las dos variables que ya escribe `Marco`: el alto medido de la
   * barra y lo que tapa el teclado. Va por parametro y no por defecto para no
   * cambiarle el comportamiento a la hoja del historial de precios, que esta
   * cerrada desde la 2.4 y cuya barra si conviene tapar: ahi la barra lleva
   * acciones, no informacion.
   */
  sobreLaBarra?: boolean
  children: ReactNode | ((cerrar: () => void) => ReactNode)
}) {
  const [parametros, ponerParametros] = useSearchParams()
  if (parametros.get(parametro) !== valor) return null

  const cerrar = () => {
    const siguiente = new URLSearchParams(parametros)
    siguiente.delete(parametro)
    ponerParametros(siguiente)
  }

  return (
    <div
      className="fixed inset-x-0 top-0 z-50 flex flex-col justify-end bg-tinta/40"
      style={{
        bottom: sobreLaBarra ? 'calc(var(--alto-barra, 0px) + var(--teclado, 0px))' : 0,
      }}
    >
      {/* Tocar afuera cierra, igual que el gesto de volver. */}
      <button
        type="button"
        aria-label="Cerrar"
        onClick={cerrar}
        className="min-h-16 flex-1 cursor-default"
      />

      <section
        role="dialog"
        aria-modal="true"
        aria-label={titulo}
        // El techo es el ALTO DISPONIBLE menos la franja de tocar afuera, no
        // una fraccion de la pantalla.
        //
        // Con `85dvh` la hoja se medía contra el viewport entero, que no es
        // donde vive: arriba de la barra y arriba del teclado queda bastante
        // menos que eso. Con el teclado numerico abierto —215 px— y la barra de
        // la pantalla 4 —dos filas— una hoja de 85dvh no entra en su propio
        // contenedor y se desborda por arriba, que es justo donde esta el titulo
        // y el boton de cerrar.
        //
        // Aparecio con la hoja de contenido de la 3.6, que es la primera larga
        // de verdad: grilla, pregunta, tres campos, avisos y borrar.
        className={`flex max-h-[calc(100%-4rem)] flex-col rounded-t-2xl border-t border-linea
                    bg-papel ${sobreLaBarra ? '' : 'pb-[env(safe-area-inset-bottom)]'}`}
      >
        <header className="flex items-center gap-3 border-b border-linea px-4 py-3">
          <h2 className="min-w-0 flex-1 truncate text-lg font-semibold text-tinta">{titulo}</h2>
          <button
            type="button"
            onClick={cerrar}
            className="tocable rounded-lg border border-linea bg-white px-3 text-sm text-tinta"
          >
            Cerrar
          </button>
        </header>

        {/* Lo unico que scrollea es el contenido de la hoja: la pantalla de
            abajo se queda donde estaba. */}
        <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-3">
          {typeof children === 'function' ? children(cerrar) : children}
        </div>
      </section>
    </div>
  )
}
