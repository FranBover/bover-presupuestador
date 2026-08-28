import { useState } from 'react'
import type { Confianza } from '../motor/motor.ts'

// El sello de confianza vivia en `pantallas/precios/piezas.tsx`, que fue la
// primera pantalla que lo necesito. La pantalla 3 lo necesita para los
// arquetipos —dos de los seis salen de presupuestos reales y dos de una lectura
// del cuaderno que nadie confirmo— y una pantalla importando de otra es la
// dependencia que ya se saco una vez con `contar` y `formatearPesos`. Vive
// suelto en `componentes/` antes de que sean cuatro.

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
