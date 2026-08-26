import { useState, type ReactNode } from 'react'
import type { Confianza } from '../../motor/motor.ts'
import type { Mensaje } from './textos.ts'

// Piezas chicas que se repiten en la pantalla 9.

export function Seccion({ titulo, children }: { titulo: string; children: ReactNode }) {
  return (
    <section className="mt-8">
      <h2 className="mb-2 text-sm font-semibold tracking-wide text-tinta-2 uppercase">{titulo}</h2>
      {children}
    </section>
  )
}

export function Tarjeta({ children }: { children: ReactNode }) {
  return <div className="rounded-xl border border-linea bg-white">{children}</div>
}

/**
 * Confianza del dato, y por que.
 *
 * El color solo no alcanza: esto se lee en un taller, con luz de sol y de
 * reojo, asi que siempre va con la palabra.
 *
 * Y tocarlo revela la explicacion. CLAUDE.md lo pide con todas las letras: todo
 * lo que es juicio queda a un toque de distancia. El sello dice que el dato es
 * dudoso; lo que se revela dice por que, y con eso Fernando puede decidir si
 * estaba bien o mal. Es la diferencia entre desconfiar de un numero y poder
 * corregirlo.
 */
export function SelloConfianza({
  confianza,
  texto,
  explicacion,
  detalle,
}: {
  confianza: Confianza
  texto: string
  explicacion: string
  /** Segunda linea, mas concreta. Para los precios es el origen del numero. */
  detalle?: string
}) {
  const [abierto, setAbierto] = useState(false)

  const estilo: Record<Confianza, string> = {
    confirmado: 'border-verde/30 bg-verde/10 text-verde',
    inferido: 'border-linea bg-papel text-tinta-2',
    pendiente: 'border-alerta/30 bg-alerta/10 text-alerta',
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setAbierto((antes) => !antes)}
        aria-expanded={abierto}
        // El sello es chico, asi que el area tocable se agranda con padding
        // vertical negativo compensado: nunca menos de 44 px de alto real.
        className={`-my-2 inline-flex min-h-11 items-center rounded border px-1.5 text-[11px] ${estilo[confianza]}`}
      >
        {texto}
        <span aria-hidden className="ml-1 opacity-60">
          {abierto ? '−' : '?'}
        </span>
      </button>

      {abierto && (
        <p className="mt-1 basis-full rounded-lg bg-papel px-2 py-1.5 text-xs text-tinta-2">
          {explicacion}
          {detalle && <span className="mt-1 block text-tinta-3">{detalle}</span>}
        </p>
      )}
    </>
  )
}

export function Boton({
  children,
  onClick,
  tono = 'normal',
  deshabilitado = false,
  ancho = false,
  type = 'button',
}: {
  children: ReactNode
  onClick?: () => void
  tono?: 'principal' | 'normal' | 'peligro'
  deshabilitado?: boolean
  ancho?: boolean
  type?: 'button' | 'submit'
}) {
  const estilo = {
    principal: 'bg-verde text-white',
    normal: 'border border-linea bg-white text-tinta',
    peligro: 'border border-alerta bg-white text-alerta',
  }[tono]

  return (
    <button
      type={type}
      onClick={onClick}
      disabled={deshabilitado}
      className={`tocable rounded-lg px-4 text-sm font-medium ${estilo} ${
        ancho ? 'w-full' : ''
      } ${deshabilitado ? 'opacity-40' : ''}`}
    >
      {children}
    </button>
  )
}

/**
 * La UNICA confirmacion de la aplicacion.
 *
 * En la tarea 2.3 habia tres, y se leian como tres cosas distintas porque cada
 * una caia en un contenedor distinto. Son la misma cosa: una pregunta, lo que
 * va a pasar, y dos salidas.
 *
 * Toma un Mensaje ya armado, no pedazos. Eso obliga a que el texto pase por una
 * funcion pura de textos.ts y se testee entero: es lo que impide que vuelva a
 * aparecer un "$38500" sin formatear o un "se pierden 1 cambio".
 *
 * `detalle` viene dentro del Mensaje y nunca esta vacio a proposito: una
 * confirmacion que solo pregunta "estas seguro" no informa nada y se contesta
 * que si sin leerla.
 */
export function Confirmacion({
  mensaje,
  tono = 'principal',
  alConfirmar,
  alCancelar,
}: {
  mensaje: Mensaje
  tono?: 'principal' | 'peligro'
  alConfirmar: () => void
  alCancelar: () => void
}) {
  const color = tono === 'peligro' ? 'text-alerta' : 'text-tinta'
  return (
    <div>
      <p className={`text-sm font-semibold ${color}`}>{mensaje.pregunta}</p>
      <div className="mt-1 space-y-0.5">
        {mensaje.detalle.map((parrafo) => (
          <p key={parrafo} className="text-sm text-tinta-2">
            {parrafo}
          </p>
        ))}
      </div>
      <div className="mt-3 flex gap-2">
        <Boton tono={tono} onClick={alConfirmar}>
          {mensaje.confirmar}
        </Boton>
        <Boton onClick={alCancelar}>Cancelar</Boton>
      </div>
    </div>
  )
}
