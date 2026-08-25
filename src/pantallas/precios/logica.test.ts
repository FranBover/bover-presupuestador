import { describe, expect, test } from 'vitest'
import { LISTA_CUADERNO, type ItemPrecio } from '../../motor/motor.ts'
import {
  agruparPorCategoria,
  cambiosEntre,
  contarCambios,
  diasEntre,
  DIAS_PARA_VENCER,
  estadoDelItem,
  estaSinCargar,
  estaVencido,
  formatearPesos,
  formatearPorcentaje,
  interpretarPesos,
  interpretarPorcentaje,
  resumirAjuste,
} from './logica.ts'

const items = LISTA_CUADERNO.items

function conFecha(actualizadoEn: string, precio = 1000): ItemPrecio {
  return {
    codigo: 'x',
    descripcion: 'Item de prueba',
    unidad: 'unidad',
    categoria: 'otros',
    precio,
    actualizadoEn,
    confianza: 'inferido',
    origen: 'prueba',
  }
}

describe('antiguedad de un precio', () => {
  // La fecha de hoy se pasa siempre: ningun test depende del reloj.
  const HOY = '2026-08-25'

  test('el corte esta en 30 dias', () => {
    expect(DIAS_PARA_VENCER).toBe(30)
  })

  test('justo en el dia 30 todavia no esta vencido', () => {
    // 2026-07-26 + 30 dias = 2026-08-25
    expect(diasEntre('2026-07-26', HOY)).toBe(30)
    expect(estaVencido(conFecha('2026-07-26'), HOY)).toBe(false)
  })

  test('al dia 31 si esta vencido', () => {
    expect(diasEntre('2026-07-25', HOY)).toBe(31)
    expect(estaVencido(conFecha('2026-07-25'), HOY)).toBe(true)
  })

  test('un precio de ayer no esta vencido', () => {
    expect(estaVencido(conFecha('2026-08-24'), HOY)).toBe(false)
  })

  test('la lista del cuaderno esta vencida hace rato', () => {
    expect(estaVencido(items.placa_blanca, HOY)).toBe(true)
    expect(diasEntre('2025-06-01', HOY)).toBeGreaterThan(400)
  })

  test('un precio en 0 es un estado aparte, no un precio viejo', () => {
    // Recien puesto, pero en 0.
    const reciente = conFecha(HOY, 0)
    expect(estaVencido(reciente, HOY)).toBe(false)
    expect(estaSinCargar(reciente)).toBe(true)
    expect(estadoDelItem(reciente, HOY)).toBe('sin_cargar')

    // Con precio y viejo.
    expect(estadoDelItem(conFecha('2025-06-01', 93000), HOY)).toBe('vencido')
    // Con precio y fresco.
    expect(estadoDelItem(conFecha(HOY, 93000), HOY)).toBe('al_dia')
  })

  test('sin cargar gana sobre vencido: es lo mas grave', () => {
    expect(estadoDelItem(conFecha('2020-01-01', 0), HOY)).toBe('sin_cargar')
  })
})

describe('categorias de los trece items', () => {
  test('cada item cae en la categoria que le corresponde', () => {
    const esperado: Record<string, string> = {
      placa_blanca: 'placas',
      placa_revestida_a: 'placas',
      placa_revestida_b: 'placas',
      fondo: 'placas',
      bisagra_simple: 'herrajes',
      bisagra_suave: 'herrajes',
      corredera_simple: 'herrajes',
      corredera_suave: 'herrajes',
      manija: 'herrajes',
      perfil_aluminio: 'herrajes',
      zocalo: 'otros',
      tapacantos: 'otros',
      kit: 'otros',
    }
    expect(Object.keys(items).length).toBe(13)
    for (const [codigo, categoria] of Object.entries(esperado)) {
      expect(items[codigo].categoria).toBe(categoria)
    }
  })

  test('agrupa en tres grupos, en orden, sin perder ni repetir items', () => {
    const grupos = agruparPorCategoria(items)
    expect(grupos.map((g) => g.clave)).toStrictEqual(['placas', 'herrajes', 'otros'])
    expect(grupos.map((g) => g.items.length)).toStrictEqual([4, 6, 3])

    const codigos = grupos.flatMap((g) => g.items.map((i) => i.codigo))
    expect(codigos.length).toBe(13)
    expect(new Set(codigos).size).toBe(13)
  })

  test('un grupo vacio no aparece', () => {
    const soloPlacas = { placa_blanca: items.placa_blanca }
    expect(agruparPorCategoria(soloPlacas).map((g) => g.clave)).toStrictEqual(['placas'])
  })
})

describe('pesos a la argentina', () => {
  test('se formatea con punto de miles y sin decimales', () => {
    expect(formatearPesos(93000)).toBe('93.000')
    expect(formatearPesos(0)).toBe('0')
    expect(formatearPesos(999)).toBe('999')
    expect(formatearPesos(1000)).toBe('1.000')
    expect(formatearPesos(1234567)).toBe('1.234.567')
    expect(formatearPesos(122200)).toBe('122.200')
  })

  test('redondea, no trunca', () => {
    expect(formatearPesos(1000.6)).toBe('1.001')
    expect(formatearPesos(1000.4)).toBe('1.000')
  })

  test('lo que se tipea se interpreta bien', () => {
    expect(interpretarPesos('93000')).toBe(93000)
    expect(interpretarPesos('93.000')).toBe(93000)
    expect(interpretarPesos('1.234.567')).toBe(1234567)
    // Con espacios y con el signo de pesos, que alguien puede pegar.
    expect(interpretarPesos(' $ 93.000 ')).toBe(93000)
    // Coma decimal: los precios van enteros, asi que redondea.
    expect(interpretarPesos('93.000,60')).toBe(93001)
  })

  test('lo que no se entiende devuelve null, no cero', () => {
    // Devolver 0 seria peor que devolver null: 0 significa "sin cargar".
    expect(interpretarPesos('')).toBe(null)
    expect(interpretarPesos('   ')).toBe(null)
    expect(interpretarPesos('abc')).toBe(null)
  })

  test('formatear y volver da el mismo numero', () => {
    for (const n of [0, 999, 1000, 93000, 122200, 1234567]) {
      expect(interpretarPesos(formatearPesos(n))).toBe(n)
    }
  })
})

describe('cambios entre dos versiones', () => {
  const base = { a: conFecha('2026-01-01', 100), b: conFecha('2026-01-01', 200) }

  test('sin cambios devuelve cero', () => {
    expect(contarCambios(base, { ...base })).toBe(0)
    expect(cambiosEntre(base, { ...base })).toStrictEqual([])
  })

  test('cuenta solo los precios que se movieron', () => {
    const nueva = { ...base, a: { ...base.a, precio: 150 } }
    expect(contarCambios(base, nueva)).toBe(1)
    expect(cambiosEntre(base, nueva)[0]).toMatchObject({ antes: 100, despues: 150 })
  })

  test('un item que aparece o desaparece tambien es un cambio', () => {
    const conUnoMas = { ...base, c: conFecha('2026-01-01', 300) }
    expect(contarCambios(base, conUnoMas)).toBe(1)
    expect(cambiosEntre(base, conUnoMas)[0]).toMatchObject({ antes: null, despues: 300 })

    const sinUno = { a: base.a }
    expect(contarCambios(base, sinUno)).toBe(1)
    expect(cambiosEntre(base, sinUno)[0]).toMatchObject({ antes: 200, despues: null })
  })

  test('un ajuste general mueve los que tienen precio y no los que estan en 0', () => {
    const antes = items
    const despues = Object.fromEntries(
      Object.entries(antes).map(([codigo, i]) => [
        codigo,
        i.precio === 0 ? i : { ...i, precio: Math.round(i.precio * 1.15) },
      ]),
    )
    // 13 items, 2 en cero (zocalo y tapacantos).
    expect(contarCambios(antes, despues)).toBe(11)
  })
})

describe('resumen del ajuste general', () => {
  test('dice cuantos se ajustan y cuantos quedan en cero', () => {
    const r = resumirAjuste(items, 15)
    expect(r.seAjustan).toBe(11)
    expect(r.enCero).toBe(2)
  })

  test('el ejemplo sale del item mas caro, que es donde mas se nota un error', () => {
    const r = resumirAjuste(items, 15)
    // El mas caro de la lista del cuaderno es placa_revestida_b, 138.300.
    expect(r.ejemplo).toStrictEqual({
      descripcion: items.placa_revestida_b.descripcion,
      antes: 138300,
      despues: Math.round(138300 * 1.15),
    })
  })

  test('un 150 mal tipeado se ve en el ejemplo', () => {
    const r = resumirAjuste(items, 150)
    expect(r.ejemplo?.despues).toBe(345750)
    expect(formatearPesos(r.ejemplo?.despues ?? 0)).toBe('345.750')
  })

  test('sin items no hay ejemplo y no rompe', () => {
    expect(resumirAjuste({}, 15)).toStrictEqual({
      porcentaje: 15,
      seAjustan: 0,
      enCero: 0,
      ejemplo: undefined,
    })
  })
})

describe('porcentaje', () => {
  test('se interpreta con coma o con punto', () => {
    expect(interpretarPorcentaje('15')).toBe(15)
    expect(interpretarPorcentaje('7,3')).toBe(7.3)
    expect(interpretarPorcentaje('7.3')).toBe(7.3)
    expect(interpretarPorcentaje('15 %')).toBe(15)
    expect(interpretarPorcentaje('-5')).toBe(-5)
  })

  test('lo que no se entiende devuelve null', () => {
    expect(interpretarPorcentaje('')).toBe(null)
    expect(interpretarPorcentaje('abc')).toBe(null)
  })

  test('se muestra con el signo adelante', () => {
    expect(formatearPorcentaje(15)).toBe('+15 %')
    expect(formatearPorcentaje(7.3)).toBe('+7,3 %')
    expect(formatearPorcentaje(-5)).toBe('-5 %')
  })
})
