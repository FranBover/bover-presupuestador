import { useRef, type ReactNode } from 'react'
import { useAltoDeBarra, useCentrarAlEnfocar, useTeclado } from './barra'

interface PropsMarco {
  titulo: string
  children?: ReactNode
  /**
   * Barra fija abajo. La mide el propio Marco y le deja el espacio justo al
   * contenido, asi que puede crecer y encoger sin que nadie ajuste un numero.
   */
  barra?: ReactNode
  /**
   * Pantalla 4, hito 6: el 3D pasa a ser el fondo permanente de la pantalla
   * (ver Cuerpos.tsx), y este Marco deja de pintar un fondo opaco encima.
   * `bg-papel` se lo pone cada panel flotante por su cuenta —el titulo, cada
   * tramo, la barra de abajo— para que el mueble se perciba por detras. Nadie
   * mas pasa esta prop, asi que el resto de las pantallas queda igual.
   */
  capaFlotante?: boolean
}

/**
 * Layout comun de las pantallas. El area segura se toma aca y no como padding
 * global del body: asi la barra puede pegarse al borde sin quedar tapada por el
 * indicador de inicio del iPhone.
 */
export function Marco({ titulo, children, barra, capaFlotante = false }: PropsMarco) {
  const referenciaBarra = useRef<HTMLDivElement>(null)
  useAltoDeBarra(referenciaBarra, !!barra)
  useTeclado()
  useCentrarAlEnfocar()

  return (
    <div
      className={`min-h-dvh pt-[env(safe-area-inset-top)] pr-[env(safe-area-inset-right)]
                 pl-[env(safe-area-inset-left)] ${capaFlotante ? '' : 'bg-papel'}`}
    >
      {/* El espacio de abajo sale de la barra medida, no de un numero a ojo.
          `z-10` solo importa en modo capa flotante, donde hay un fondo fijo
          en z-0 detras (el 3D); en el resto de las pantallas no hay nada
          debajo con lo que competir. */}
      <main
        className="relative z-10 px-4 py-4"
        style={{ paddingBottom: 'calc(var(--alto-barra, 0px) + 1rem)' }}
      >
        <h1
          className={
            capaFlotante
              ? 'inline-block rounded-lg bg-papel/90 px-2 py-1 text-xl font-semibold text-tinta backdrop-blur-sm'
              : 'text-xl font-semibold text-tinta'
          }
        >
          {titulo}
        </h1>
        {children}
      </main>

      {barra && (
        <div
          ref={referenciaBarra}
          // bottom sale del teclado: 0 cuando esta cerrado, el alto tapado
          // cuando esta abierto. El padding de abajo es el area segura.
          className={`fixed inset-x-0 z-30 border-t border-linea px-4 pt-3
                     pb-[calc(0.75rem+env(safe-area-inset-bottom))] ${
                       capaFlotante ? 'bg-papel/90 backdrop-blur-sm' : 'bg-white'
                     }`}
          style={{ bottom: 'var(--teclado, 0px)' }}
        >
          {barra}
        </div>
      )}
    </div>
  )
}
