import { describe, expect, test } from 'vitest'
import {
  cuerpoPorDefecto,
  LISTA_CUADERNO,
  MARGEN_VARIOS,
  MULTIPLICADOR_MANO_OBRA,
  RECARGO_50_50,
  RECARGO_BANCARIZADO,
  RECARGO_TARJETA,
  type ListaPrecios,
} from '../motor/motor.ts'
import type { Acabado, MuebleGuardado } from './tipos.ts'
import { construirSnapshot } from './snapshot.ts'

function unMueble(id: string, extra: Partial<MuebleGuardado> = {}): MuebleGuardado {
  return {
    id,
    nombre: 'Bajo mesada',
    arquetipo: 'bajo_mesada',
    alto: 74,
    profundidad: 56,
    tramos: [
      {
        anchoEspacio: 90,
        cuerpos: [cuerpoPorDefecto('c1', 'puertas', 90)],
        uniones: [],
        extremoIzq: 'oculto',
        extremoDer: 'oculto',
        profundidad: 56,
      },
    ],
    acabadoInterior: 'blanco',
    acabadoExterior: 'blanco',
    cierreSuavePuertas: false,
    cierreSuaveCajones: false,
    llevaManijas: true,
    llevaZocalo: false,
    multiplicadorManoObra: MULTIPLICADOR_MANO_OBRA,
    ...extra,
  }
}

const acabados: Acabado[] = [
  {
    id: 'blanco',
    nombre: 'Blanco liso',
    colorHex: '#FFFFFF',
    codigoPrecio: 'melamina_blanca',
    esBlanco: true,
    confianzaPrecio: 'inferido',
    origen: 'test',
  },
]

const lista: ListaPrecios = LISTA_CUADERNO

describe('construirSnapshot', () => {
  test('congela un mueble por mueble: descripcion, cotizacion, consumo y herrajes', () => {
    const snapshot = construirSnapshot({ muebles: [unMueble('a')], totalCobrado: undefined }, lista, acabados)

    expect(snapshot.listaPreciosId).toBe(lista.id)
    expect(snapshot.muebles).toHaveLength(1)

    const [m] = snapshot.muebles
    expect(m.muebleId).toBe('a')
    expect(m.descripcion.length).toBeGreaterThan(0)
    expect(m.cotizacion.efectivo).toBeGreaterThan(0)
    expect(m.consumo.length).toBeGreaterThan(0)
    expect(m.herrajes.manijas).toBeGreaterThan(0)
  })

  test('la descripcion editada a mano gana sobre la generada', () => {
    const snapshot = construirSnapshot(
      { muebles: [unMueble('a', { descripcion: 'Descripción escrita a mano' })], totalCobrado: undefined },
      lista,
      acabados,
    )
    expect(snapshot.muebles[0].descripcion).toBe('Descripción escrita a mano')
  })

  test('los totales del presupuesto son la suma de los de cada mueble', () => {
    const snapshot = construirSnapshot(
      { muebles: [unMueble('a'), unMueble('b')], totalCobrado: undefined },
      lista,
      acabados,
    )
    const [a, b] = snapshot.muebles
    expect(snapshot.subtotalMateriales).toBeCloseTo(
      a.cotizacion.subtotalMateriales + b.cotizacion.subtotalMateriales,
    )
    expect(snapshot.varios).toBeCloseTo(a.cotizacion.varios + b.cotizacion.varios)
    expect(snapshot.totalMateriales).toBeCloseTo(a.cotizacion.totalMateriales + b.cotizacion.totalMateriales)
    expect(snapshot.efectivo).toBe(Math.round(a.cotizacion.efectivo + b.cotizacion.efectivo))
  })

  test('sin redondeo elegido, bancarizado y tarjeta salen del efectivo', () => {
    const snapshot = construirSnapshot({ muebles: [unMueble('a')], totalCobrado: undefined }, lista, acabados)
    expect(snapshot.bancarizado).toBe(Math.round(snapshot.efectivo * 1.21))
    expect(snapshot.tarjeta).toBe(Math.round(snapshot.bancarizado * 1.2))
    expect(snapshot.totalCobrado).toBeUndefined()
  })

  test('con un redondeo elegido, bancarizado y tarjeta salen de ESE numero', () => {
    const snapshot = construirSnapshot({ muebles: [unMueble('a')], totalCobrado: 500_000 }, lista, acabados)
    expect(snapshot.bancarizado).toBe(605_000)
    expect(snapshot.tarjeta).toBe(726_000)
    expect(snapshot.totalCobrado).toBe(500_000)
  })

  test('reproduce la escalera de pagos de Daniela Jerez', () => {
    const snapshot = construirSnapshot(
      { muebles: [unMueble('a')], totalCobrado: 2_000_000 },
      lista,
      acabados,
    )
    expect(snapshot.bancarizado).toBe(2_420_000)
    expect(snapshot.tarjeta).toBe(2_904_000)
  })

  test('las constantes vigentes quedan guardadas', () => {
    const snapshot = construirSnapshot({ muebles: [unMueble('a')], totalCobrado: undefined }, lista, acabados)
    expect(snapshot.constantes).toStrictEqual({
      margenVarios: MARGEN_VARIOS,
      multiplicadorManoObra: MULTIPLICADOR_MANO_OBRA,
      recargoMitadYMitad: RECARGO_50_50,
      recargoBancarizado: RECARGO_BANCARIZADO,
      recargoTarjeta: RECARGO_TARJETA,
    })
  })
})
