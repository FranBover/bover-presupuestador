import { describe, expect, it } from 'vitest'
import { faltaParaEmitir, type EstadoPresupuesto, type Presupuesto } from '../datos/tipos.ts'
import { dondeQuedo, rutas } from './rutas'

describe('rutas', () => {
  it('arma las siete URL', () => {
    expect(rutas.inicio()).toBe('/')
    expect(rutas.cliente('p1')).toBe('/presupuesto/p1/cliente')
    expect(rutas.mueble('p1', 'm2')).toBe('/presupuesto/p1/mueble/m2')
    expect(rutas.cuerpos('p1', 'm2')).toBe('/presupuesto/p1/mueble/m2/cuerpos')
    expect(rutas.terminaciones('p1', 'm2')).toBe('/presupuesto/p1/mueble/m2/terminaciones')
    expect(rutas.resumen('p1')).toBe('/presupuesto/p1/resumen')
    expect(rutas.precios()).toBe('/precios')
  })

  it('el mueble que todavia no existe va sin id', () => {
    expect(rutas.muebleNuevo('p1')).toBe('/presupuesto/p1/mueble')
  })

  it('escapa los identificadores', () => {
    expect(rutas.mueble('bajo mesada', 'a/b')).toBe('/presupuesto/bajo%20mesada/mueble/a%2Fb')
  })
})

// Un presupuesto minimo, solo con lo que la decision mira.
function presupuesto(estado: EstadoPresupuesto, clienteId: string | null, muebles: number) {
  const p = {
    id: 'p1',
    clienteId,
    estado,
    muebles: Array.from({ length: muebles }, (_, i) => ({ id: `m${i}` })),
  } as unknown as Presupuesto
  return { id: p.id, estado, falta: faltaParaEmitir(p) }
}

describe('adonde lleva tocar una fila', () => {
  it('sin cliente, a la pantalla de cliente', () => {
    expect(dondeQuedo(presupuesto('borrador', null, 0))).toBe('/presupuesto/p1/cliente')
    // Aunque ya tenga muebles: lo primero que falta manda.
    expect(dondeQuedo(presupuesto('borrador', null, 2))).toBe('/presupuesto/p1/cliente')
  })

  it('con cliente y sin muebles, a la pantalla de mueble', () => {
    expect(dondeQuedo(presupuesto('borrador', 'c1', 0))).toBe('/presupuesto/p1/mueble')
  })

  it('con cliente y con muebles, al resumen', () => {
    expect(dondeQuedo(presupuesto('borrador', 'c1', 1))).toBe('/presupuesto/p1/resumen')
  })

  it('uno que ya no es borrador va siempre al resumen', () => {
    // Aunque le falte algo: no hay nada que completar, ya salio.
    for (const estado of ['enviado', 'aceptado', 'rechazado'] as const) {
      expect(dondeQuedo(presupuesto(estado, null, 0))).toBe('/presupuesto/p1/resumen')
      expect(dondeQuedo(presupuesto(estado, 'c1', 1))).toBe('/presupuesto/p1/resumen')
    }
  })
})
