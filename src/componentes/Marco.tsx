import { useRef, type ReactNode } from 'react'
import { NavegacionDeAndamiaje } from './NavegacionDeAndamiaje'
import { useAltoDeBarra, useCentrarAlEnfocar, useTeclado } from './barra'

interface PropsMarco {
  titulo: string
  children?: ReactNode
  /**
   * Barra fija abajo. La mide el propio Marco y le deja el espacio justo al
   * contenido, asi que puede crecer y encoger sin que nadie ajuste un numero.
   */
  barra?: ReactNode
}

/**
 * Layout comun de las pantallas. El area segura se toma aca y no como padding
 * global del body: asi la barra puede pegarse al borde sin quedar tapada por el
 * indicador de inicio del iPhone.
 */
export function Marco({ titulo, children, barra }: PropsMarco) {
  const referenciaBarra = useRef<HTMLDivElement>(null)
  useAltoDeBarra(referenciaBarra, !!barra)
  useTeclado()
  useCentrarAlEnfocar()

  return (
    <div
      className="min-h-dvh bg-papel pt-[env(safe-area-inset-top)] pr-[env(safe-area-inset-right)]
                 pl-[env(safe-area-inset-left)]"
    >
      {/* El espacio de abajo sale de la barra medida, no de un numero a ojo. */}
      <main className="px-4 py-4" style={{ paddingBottom: 'calc(var(--alto-barra, 0px) + 1rem)' }}>
        <h1 className="text-xl font-semibold text-tinta">{titulo}</h1>
        {children}
        <NavegacionDeAndamiaje />
      </main>

      {barra && (
        <div
          ref={referenciaBarra}
          // bottom sale del teclado: 0 cuando esta cerrado, el alto tapado
          // cuando esta abierto. El padding de abajo es el area segura.
          className="fixed inset-x-0 z-30 border-t border-linea bg-white px-4 pt-3
                     pb-[calc(0.75rem+env(safe-area-inset-bottom))]"
          style={{ bottom: 'var(--teclado, 0px)' }}
        >
          {barra}
        </div>
      )}
    </div>
  )
}
