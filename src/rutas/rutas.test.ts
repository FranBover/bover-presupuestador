import { describe, expect, it } from 'vitest'
import { rutas } from './rutas'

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

  it('escapa los identificadores', () => {
    expect(rutas.mueble('bajo mesada', 'a/b')).toBe('/presupuesto/bajo%20mesada/mueble/a%2Fb')
  })
})
