import type { ReactNode } from 'react'
import type { Confianza } from '../../motor/motor.ts'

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
 * Confianza del dato. El color solo no alcanza: esto se lee en un taller, con
 * luz de sol y de reojo, asi que siempre va con la palabra.
 */
export function SelloConfianza({ confianza }: { confianza: Confianza }) {
  const texto: Record<Confianza, string> = {
    confirmado: 'Confirmado',
    inferido: 'Inferido',
    pendiente: 'A confirmar',
  }
  const estilo: Record<Confianza, string> = {
    confirmado: 'border-verde/30 bg-verde/10 text-verde',
    inferido: 'border-linea bg-papel text-tinta-2',
    pendiente: 'border-alerta/30 bg-alerta/10 text-alerta',
  }
  return (
    <span className={`rounded border px-1.5 py-0.5 text-[11px] ${estilo[confianza]}`}>
      {texto[confianza]}
    </span>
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
 * Confirmacion en linea, no un modal.
 *
 * `detalle` es obligatorio a proposito: una confirmacion que solo pregunta
 * "estas seguro" no informa nada y se contesta que si sin leerla.
 */
export function Confirmacion({
  pregunta,
  detalle,
  textoConfirmar,
  tono = 'principal',
  alConfirmar,
  alCancelar,
}: {
  pregunta: string
  detalle: ReactNode
  textoConfirmar: string
  tono?: 'principal' | 'peligro'
  alConfirmar: () => void
  alCancelar: () => void
}) {
  const borde = tono === 'peligro' ? 'border-alerta' : 'border-verde'
  return (
    <div className={`mt-2 rounded-xl border-2 ${borde} bg-white p-3`}>
      <p className="text-sm font-semibold text-tinta">{pregunta}</p>
      <div className="mt-1 text-sm text-tinta-2">{detalle}</div>
      <div className="mt-3 flex gap-2">
        <Boton tono={tono} onClick={alConfirmar}>
          {textoConfirmar}
        </Boton>
        <Boton onClick={alCancelar}>Cancelar</Boton>
      </div>
    </div>
  )
}
