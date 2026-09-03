import { describe, expect, test } from 'vitest'
import { cuerpoPorDefecto, LISTA_CUADERNO, MULTIPLICADOR_MANO_OBRA } from '../../motor/motor.ts'
import type {
  Acabado,
  Cliente,
  ListaPreciosGuardada,
  MuebleGuardado,
  SnapshotCalculo,
  SnapshotMueble,
} from '../../datos/tipos.ts'
import {
  alEscribirMultiplicador,
  cadenaDesde,
  conDescripcion,
  cotizarCadaMueble,
  datosPdfEmpresa,
  datosPdfParticular,
  efectivoSinRedondear,
  interpretarMultiplicador,
  primeraFalla,
  redondeoDesactualizado,
  textoDeMultiplicador,
  valorElegido,
} from './logica.ts'

function unMueble(extra: Partial<MuebleGuardado> = {}): MuebleGuardado {
  return {
    id: 'm1',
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

const lista: ListaPreciosGuardada = {
  id: 'l1',
  version: 1,
  vigenteDesde: LISTA_CUADERNO.vigenteDesde,
  nota: 'test',
  items: LISTA_CUADERNO.items,
}
const acabados: Acabado[] = []

// ─────────────────────────────────────────────────────────────────────────────
// Cotizar cada mueble por separado
// ─────────────────────────────────────────────────────────────────────────────

describe('cotizarCadaMueble', () => {
  test('devuelve una cotizacion por mueble, con sus propias lineas', () => {
    const [c1] = cotizarCadaMueble([unMueble()], lista, acabados)
    expect(c1.muebleId).toBe('m1')
    expect(c1.intento.ok).toBe(true)
    if (c1.intento.ok) {
      expect(c1.intento.cotizacion.lineas.length).toBeGreaterThan(0)
      expect(c1.intento.cotizacion.efectivo).toBeGreaterThan(0)
    }
  })

  test('un mueble roto no tira abajo a los demas', () => {
    // Un ancho de seccion de mas de 275 hace que el fondo no entre en ninguna
    // placa: DEUDA-MOTOR 18. Es el mismo limite que usa validarMueble.
    const roto = unMueble({
      id: 'm-roto',
      tramos: [
        {
          anchoEspacio: 300,
          cuerpos: [cuerpoPorDefecto('c1', 'puertas', 300)],
          uniones: [],
          extremoIzq: 'oculto',
          extremoDer: 'oculto',
          profundidad: 56,
        },
      ],
    })
    const cotizaciones = cotizarCadaMueble([unMueble(), roto], lista, acabados)
    expect(cotizaciones[0].intento.ok).toBe(true)
    expect(cotizaciones[1].intento.ok).toBe(false)
  })
})

describe('efectivoSinRedondear', () => {
  test('suma el efectivo de todos los muebles', () => {
    const cotizaciones = cotizarCadaMueble(
      [unMueble({ id: 'a' }), unMueble({ id: 'b' })],
      lista,
      acabados,
    )
    const suma = efectivoSinRedondear(cotizaciones)
    const [{ intento: i1 }, { intento: i2 }] = cotizaciones
    expect(i1.ok && i2.ok).toBe(true)
    if (i1.ok && i2.ok) {
      expect(suma).toBe(Math.round(i1.cotizacion.efectivo + i2.cotizacion.efectivo))
    }
  })

  test('null si algun mueble no se pudo cotizar: una suma parcial mentiria', () => {
    const roto = unMueble({
      id: 'm-roto',
      tramos: [
        {
          anchoEspacio: 300,
          cuerpos: [cuerpoPorDefecto('c1', 'puertas', 300)],
          uniones: [],
          extremoIzq: 'oculto',
          extremoDer: 'oculto',
          profundidad: 56,
        },
      ],
    })
    const cotizaciones = cotizarCadaMueble([unMueble(), roto], lista, acabados)
    expect(efectivoSinRedondear(cotizaciones)).toBe(null)
  })
})

describe('primeraFalla', () => {
  test('undefined cuando todos los muebles se pudieron cotizar', () => {
    const cotizaciones = cotizarCadaMueble([unMueble()], lista, acabados)
    expect(primeraFalla(cotizaciones)).toBeUndefined()
  })

  test('el motivo del primero que fallo', () => {
    const roto = unMueble({
      id: 'm-roto',
      tramos: [
        {
          anchoEspacio: 300,
          cuerpos: [cuerpoPorDefecto('c1', 'puertas', 300)],
          uniones: [],
          extremoIzq: 'oculto',
          extremoDer: 'oculto',
          profundidad: 56,
        },
      ],
    })
    const cotizaciones = cotizarCadaMueble([unMueble(), roto], lista, acabados)
    expect(primeraFalla(cotizaciones)?.motivo).toBe('otro')
  })
})

// ─────────────────────────────────────────────────────────────────────────────
// La cadena de porcentajes, a partir de un monto elegido
// ─────────────────────────────────────────────────────────────────────────────

describe('cadenaDesde', () => {
  test('reproduce la escalera de pagos de Daniela Jerez: 2.000.000 → 2.420.000 → 2.904.000', () => {
    const { bancarizado, tarjeta } = cadenaDesde(2_000_000)
    expect(bancarizado).toBe(2_420_000)
    expect(tarjeta).toBe(2_904_000)
  })
})

describe('valorElegido', () => {
  test('sin redondeo elegido, es el efectivo en vivo', () => {
    expect(valorElegido(undefined, 500_000)).toBe(500_000)
  })

  test('con un redondeo elegido, gana ese', () => {
    expect(valorElegido(400_000, 500_000)).toBe(400_000)
  })

  test('sin poder calcular el efectivo, null', () => {
    expect(valorElegido(undefined, null)).toBe(null)
  })
})

describe('redondeoDesactualizado', () => {
  test('sin totalCobrado nunca esta desactualizado: no hay nada que proteger', () => {
    expect(
      redondeoDesactualizado({ totalCobrado: undefined, totalCobradoBasadoEn: undefined }, 500_000),
    ).toBe(false)
  })

  test('con totalCobrado y el mismo efectivo de base, no esta desactualizado', () => {
    expect(
      redondeoDesactualizado({ totalCobrado: 400_000, totalCobradoBasadoEn: 500_000 }, 500_000),
    ).toBe(false)
  })

  test('con totalCobrado y el efectivo movido, esta desactualizado', () => {
    expect(
      redondeoDesactualizado({ totalCobrado: 400_000, totalCobradoBasadoEn: 500_000 }, 600_000),
    ).toBe(true)
  })

  test('sin poder calcular el efectivo en vivo no se avisa de mas', () => {
    expect(
      redondeoDesactualizado({ totalCobrado: 400_000, totalCobradoBasadoEn: 500_000 }, null),
    ).toBe(false)
  })
})

// ─────────────────────────────────────────────────────────────────────────────
// Editar un mueble
// ─────────────────────────────────────────────────────────────────────────────

describe('conDescripcion', () => {
  test('cambia solo la descripcion del mueble pedido', () => {
    const muebles = [unMueble({ id: 'a' }), unMueble({ id: 'b' })]
    const editados = conDescripcion(muebles, 'a', 'Texto a mano')
    expect(editados.find((m) => m.id === 'a')?.descripcion).toBe('Texto a mano')
    expect(editados.find((m) => m.id === 'b')?.descripcion).toBeUndefined()
  })
})

describe('interpretarMultiplicador', () => {
  test('acepta decimales, sin redondear a entero', () => {
    expect(interpretarMultiplicador('2.5')).toBe(2.5)
    expect(interpretarMultiplicador('2,5')).toBe(2.5)
  })

  test('rechaza cero y negativos: cotizarian el mueble gratis o al reves', () => {
    expect(interpretarMultiplicador('0')).toBe(null)
    expect(interpretarMultiplicador('-1')).toBe(null)
  })

  test('un campo vacio no es un numero', () => {
    expect(interpretarMultiplicador('')).toBe(null)
  })
})

describe('alEscribirMultiplicador y textoDeMultiplicador', () => {
  test('un numero valido se aplica al mueble correcto, y solo a ese', () => {
    const muebles = [unMueble({ id: 'a' }), unMueble({ id: 'b' })]
    const { muebles: editados, escrito } = alEscribirMultiplicador(muebles, 'a', '3')
    expect(editados.find((m) => m.id === 'a')?.multiplicadorManoObra).toBe(3)
    expect(editados.find((m) => m.id === 'b')?.multiplicadorManoObra).toBe(MULTIPLICADOR_MANO_OBRA)
    expect(escrito).toStrictEqual({ muebleId: 'a', texto: '3' })
  })

  test('un campo a medio borrar no toca el multiplicador guardado', () => {
    const muebles = [unMueble({ id: 'a', multiplicadorManoObra: 2.5 })]
    const { muebles: editados, escrito } = alEscribirMultiplicador(muebles, 'a', '')
    expect(editados[0].multiplicadorManoObra).toBe(2.5)
    expect(escrito.texto).toBe('')
  })

  test('textoDeMultiplicador prioriza lo tipeado del mueble que corresponde', () => {
    const muebles = [unMueble({ id: 'a', multiplicadorManoObra: 2.5 }), unMueble({ id: 'b' })]
    expect(textoDeMultiplicador(muebles, 'a', { muebleId: 'a', texto: '3' })).toBe('3')
    // Lo tipeado en OTRO mueble no se cuela en este campo.
    expect(textoDeMultiplicador(muebles, 'b', { muebleId: 'a', texto: '3' })).toBe(
      String(MULTIPLICADOR_MANO_OBRA),
    )
    expect(textoDeMultiplicador(muebles, 'a', null)).toBe('2.5')
  })
})

// ─────────────────────────────────────────────────────────────────────────────
// Los datos del PDF, leidos del snapshot congelado (tareas 4.3 y 4.4)
// ─────────────────────────────────────────────────────────────────────────────

const acabadosDePrueba: Acabado[] = [
  {
    id: 'blanco',
    nombre: 'Blanco',
    colorHex: '#FFFFFF',
    codigoPrecio: 'melamina_blanca',
    esBlanco: true,
    confianzaPrecio: 'inferido',
    origen: 'test',
  },
]

function unaCotizacion(efectivo: number) {
  return {
    lineas: [],
    subtotalMateriales: efectivo / MULTIPLICADOR_MANO_OBRA,
    varios: 0,
    totalMateriales: efectivo / MULTIPLICADOR_MANO_OBRA,
    efectivo,
    mitadYMitad: 0,
    bancarizado: 0,
    tarjeta: 0,
  }
}

function unSnapshotMueble(
  muebleId: string,
  efectivo: number,
  extra: Partial<SnapshotMueble> = {},
): SnapshotMueble {
  return {
    muebleId,
    nombre: 'Bajo mesada',
    descripcion: 'Bajo mesada de 90×74×56.',
    cotizacion: unaCotizacion(efectivo),
    consumo: [],
    herrajes: { bisagras: 0, correderas: 0, manijas: 0 },
    ...extra,
  }
}

function unSnapshot(
  muebles: SnapshotMueble[],
  extra: Partial<SnapshotCalculo> = {},
): SnapshotCalculo {
  const efectivo = Math.round(muebles.reduce((a, m) => a + m.cotizacion.efectivo, 0))
  return {
    generadoEn: '2026-08-28T12:00:00.000Z',
    listaPreciosId: 'l1',
    muebles,
    subtotalMateriales: 0,
    varios: 0,
    totalMateriales: 0,
    efectivo,
    mitadYMitad: Math.round(efectivo * 1.05),
    bancarizado: Math.round(efectivo * 1.21),
    tarjeta: Math.round(efectivo * 1.21 * 1.2),
    constantes: {
      margenVarios: 0.1,
      multiplicadorManoObra: MULTIPLICADOR_MANO_OBRA,
      recargoMitadYMitad: 0.05,
      recargoBancarizado: 0.21,
      recargoTarjeta: 0.2,
    },
    ...extra,
  }
}

const clienteEmpresa: Cliente = {
  id: 'c1',
  nombre: 'Juan Pérez',
  tipo: 'empresa',
  razonSocial: 'QTH SRL',
  cuit: '30712345671',
  creadoEn: '2026-01-01T00:00:00.000Z',
}

describe('datosPdfParticular', () => {
  test('tira si el presupuesto no tiene snapshot: no hay de donde leer los numeros', () => {
    const presupuesto = {
      muebles: [unMueble()],
      fecha: '2026-08-28',
      diasEntrega: 25,
      diasValidez: 5,
    }
    expect(() => datosPdfParticular(presupuesto, null, acabadosDePrueba)).toThrow()
  })

  test('la descripcion y los totales salen del snapshot, no se recalculan', () => {
    const snapshot = unSnapshot([
      unSnapshotMueble('m1', 500_000, { descripcion: 'Descripción congelada' }),
    ])
    const presupuesto = {
      muebles: [unMueble()],
      fecha: '2026-08-28',
      diasEntrega: 25,
      diasValidez: 5,
      snapshot,
    }
    const datos = datosPdfParticular(presupuesto, null, acabadosDePrueba)

    expect(datos.muebles[0].identificador).toBe('Bajo mesada · 74 × 56 cm')
    expect(datos.muebles[0].descripcion).toBe('Descripción congelada')
    expect(datos.muebles[0].acabadoInterior).toBe('Blanco')
    expect(datos.montoElegido).toBe(500_000)
    expect(datos.bancarizado).toBe(snapshot.bancarizado)
    expect(datos.tarjeta).toBe(snapshot.tarjeta)
  })

  test('con un redondeo congelado, el monto elegido es ese y no el efectivo', () => {
    const snapshot = unSnapshot([unSnapshotMueble('m1', 500_000)], { totalCobrado: 480_000 })
    const presupuesto = {
      muebles: [unMueble()],
      fecha: '2026-08-28',
      diasEntrega: 25,
      diasValidez: 5,
      snapshot,
    }
    expect(datosPdfParticular(presupuesto, null, acabadosDePrueba).montoElegido).toBe(480_000)
  })
})

describe('datosPdfEmpresa', () => {
  test('arma una linea de tabla por mueble, cantidad 1', () => {
    const snapshot = unSnapshot([
      unSnapshotMueble('m1', 500_000),
      unSnapshotMueble('m2', 300_000, { nombre: 'Placard' }),
    ])
    const presupuesto = {
      muebles: [unMueble({ id: 'm1' }), unMueble({ id: 'm2', nombre: 'Placard' })],
      fecha: '2026-08-28',
      diasEntrega: 25,
      diasValidez: 5,
      snapshot,
    }
    const datos = datosPdfEmpresa(presupuesto, clienteEmpresa, acabadosDePrueba)

    expect(datos.lineas).toHaveLength(2)
    expect(datos.lineas[0]).toStrictEqual({
      identificador: 'Bajo mesada · 74 × 56 cm',
      cantidad: 1,
      precioUnitario: 500_000,
      total: 500_000,
    })
  })

  test('el IVA sale de restarle el bancarizado congelado al subtotal, no de recalcular el 21 %', () => {
    const snapshot = unSnapshot([unSnapshotMueble('m1', 500_000)])
    const presupuesto = {
      muebles: [unMueble()],
      fecha: '2026-08-28',
      diasEntrega: 25,
      diasValidez: 5,
      snapshot,
    }
    const datos = datosPdfEmpresa(presupuesto, clienteEmpresa, acabadosDePrueba)

    expect(datos.subtotal).toBe(500_000)
    expect(datos.total).toBe(snapshot.bancarizado)
    expect(datos.iva).toBe(snapshot.bancarizado - 500_000)
  })

  test('la validez es una fecha concreta, no dias', () => {
    const snapshot = unSnapshot([unSnapshotMueble('m1', 500_000)])
    const presupuesto = {
      muebles: [unMueble()],
      fecha: '2026-08-28',
      diasEntrega: 25,
      diasValidez: 5,
      snapshot,
    }
    expect(datosPdfEmpresa(presupuesto, clienteEmpresa, acabadosDePrueba).validezHasta).toBe(
      '2026-09-02',
    )
  })
})
