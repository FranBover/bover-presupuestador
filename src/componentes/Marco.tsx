import type { ReactNode } from 'react'
import { NavegacionDeAndamiaje } from './NavegacionDeAndamiaje'

interface PropsMarco {
  titulo: string
  children?: ReactNode
}

/**
 * Layout comun de las pantallas. El area segura se toma aca y no como padding
 * global del body: asi la barra de total en vivo del hito 3 puede pegarse al
 * borde sin quedar tapada por el indicador de inicio del iPhone.
 */
export function Marco({ titulo, children }: PropsMarco) {
  return (
    <div
      className="min-h-dvh bg-papel pt-[env(safe-area-inset-top)] pr-[env(safe-area-inset-right)]
                 pb-[env(safe-area-inset-bottom)] pl-[env(safe-area-inset-left)]"
    >
      <main className="px-4 py-4">
        <h1 className="text-xl font-semibold text-tinta">{titulo}</h1>
        {children}
        <NavegacionDeAndamiaje />
      </main>
    </div>
  )
}
