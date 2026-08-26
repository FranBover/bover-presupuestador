import { describe, expect, test } from 'vitest'
import { LISTA_CUADERNO, type ItemPrecio } from '../../motor/motor.ts'
import type { Respaldo } from '../../datos/respaldo.ts'
import { cambiosEntre, resumirAjuste, type CambioDePrecio } from './logica.ts'
import {
  antiguedadDeLaLista,
  avisoDeGamasSupuestas,
  avisoDeSinCargar,
  contar,
  origenAMano,
  textoDeEnlaceAHistorial,
  explicacionDeGama,
  mensajeDeAjuste,
  mensajeDeDescarte,
  mensajeDeRestauracion,
  mensajeDeSalida,
  notaDeEdicion,
  resumenDeCambios,
  resumenDeVersion,
  textoDeEstado,
  textoDeOrigen,
} from './textos.ts'

// Se comprueba el TEXTO ENTERO, no los pedazos. Un formatearPesos que existe y
// no se llama pasa cualquier test de pedazos y falla estos.

const items = LISTA_CUADERNO.items
const HOY = '2026-08-26'

function item(precio: number, actualizadoEn = HOY, extra: Partial<ItemPrecio> = {}): ItemPrecio {
  return {
    codigo: 'x',
    descripcion: 'Placa de fondo 3mm',
    unidad: 'placa',
    categoria: 'placas',
    precio,
    actualizadoEn,
    confianza: 'inferido',
    origen: 'Foto 2: 2 1/2 placas = 230.000',
    ...extra,
  }
}

function cambio(descripcion: string, antes: number, despues: number): CambioDePrecio {
  return { codigo: 'x', descripcion, antes, despues }
}

describe('contar', () => {
  test('concuerda en singular y en plural', () => {
    expect(contar(0, 'cambio', 'cambios')).toBe('0 cambios')
    expect(contar(1, 'cambio', 'cambios')).toBe('1 cambio')
    expect(contar(2, 'cambio', 'cambios')).toBe('2 cambios')
  })
})

describe('estado de un ítem, texto entero', () => {
  test('sin precio cargado', () => {
    const t = textoDeEstado(item(0), HOY)
    expect(t.antiguedad).toBe('Sin precio cargado')
    expect(t.esAlerta).toBe(true)
  })

  test('actualizado hoy no dice "hace 0 días"', () => {
    const t = textoDeEstado(item(93000, HOY), HOY)
    expect(t.antiguedad).toBe('Actualizado hoy')
    expect(t.esAlerta).toBe(false)
  })

  test('un solo día va en singular', () => {
    expect(textoDeEstado(item(93000, '2026-08-25'), HOY).antiguedad).toBe('Actualizado hace 1 día')
  })

  test('varios días, en plural', () => {
    expect(textoDeEstado(item(93000, '2026-08-20'), HOY).antiguedad).toBe('Actualizado hace 6 días')
  })

  test('pasados 30 días cambia la palabra y se marca', () => {
    const t = textoDeEstado(item(93000, '2025-06-01'), HOY)
    expect(t.antiguedad).toBe('Desactualizado · 451 días')
    expect(t.esAlerta).toBe(true)
  })

  test('el sello y su explicación', () => {
    expect(textoDeEstado(item(1, HOY, { confianza: 'confirmado' }), HOY)).toMatchObject({
      confianza: 'Confirmado',
      explicacionConfianza: 'Este precio está confirmado y el cálculo lo usa con confianza.',
    })
    expect(textoDeEstado(item(1, HOY, { confianza: 'inferido' }), HOY).confianza).toBe('Inferido')
    expect(textoDeEstado(item(1, HOY, { confianza: 'pendiente' }), HOY).confianza).toBe(
      'A confirmar',
    )
  })

  test('el origen sale tal cual está guardado', () => {
    expect(textoDeOrigen(items.placa_blanca)).toBe(
      'Foto 2: 2 1/2 placas = 230.000. Foto 3: 1 placa = 93.000',
    )
  })
})

describe('descartar cambios', () => {
  test('un solo cambio, con el precio formateado', () => {
    const m = mensajeDeDescarte([cambio('Placa de fondo 3mm', 38500, 44444)])
    expect(m.pregunta).toBe('¿Descartar 1 cambio?')
    // El defecto de la 2.3 era exactamente este renglon, con $38500.
    expect(m.detalle).toStrictEqual(['Placa de fondo 3mm vuelve a $38.500.'])
    expect(m.confirmar).toBe('Descartar')
  })

  test('varios cambios', () => {
    const m = mensajeDeDescarte([cambio('Placa de fondo 3mm', 38500, 1), cambio('Manija', 5000, 2)])
    expect(m.pregunta).toBe('¿Descartar 2 cambios?')
    expect(m.detalle).toStrictEqual([
      'Placa de fondo 3mm vuelve a $38.500.',
      'Manija vuelve a $5.000.',
    ])
  })

  test('un ítem que no existía vuelve a cero', () => {
    const m = mensajeDeDescarte([{ codigo: 'x', descripcion: 'Zocalo', antes: null, despues: 100 }])
    expect(m.detalle).toStrictEqual(['Zocalo vuelve a $0.'])
  })
})

describe('salir sin guardar', () => {
  test('un cambio: el verbo va en singular', () => {
    // El otro defecto de la 2.3: decia "se pierden 1 cambio".
    expect(mensajeDeSalida([cambio('a', 1, 2)]).detalle).toStrictEqual([
      'Si salís ahora se pierde 1 cambio.',
    ])
  })

  test('varios cambios: el verbo va en plural', () => {
    expect(mensajeDeSalida([cambio('a', 1, 2), cambio('b', 1, 2)]).detalle).toStrictEqual([
      'Si salís ahora se pierden 2 cambios.',
    ])
  })
})

describe('confirmación del ajuste', () => {
  test('la lista del cuaderno, +10 %', () => {
    const m = mensajeDeAjuste(resumirAjuste(items, 10))
    expect(m.pregunta).toBe('¿Ajustar 11 precios +10 %?')
    expect(m.detalle).toStrictEqual([
      'Placa MDF revestida gama B 18mm: de $138.300 a $152.130.',
      '2 ítems sin precio cargado quedan como están, en cero.',
      'Se crea una versión nueva de la lista.',
    ])
    expect(m.confirmar).toBe('Sí, ajustar')
  })

  test('un 150 mal tipeado se lee en el ejemplo', () => {
    const m = mensajeDeAjuste(resumirAjuste(items, 150))
    expect(m.pregunta).toBe('¿Ajustar 11 precios +150 %?')
    expect(m.detalle[0]).toBe('Placa MDF revestida gama B 18mm: de $138.300 a $345.750.')
  })

  test('un porcentaje con decimales', () => {
    expect(mensajeDeAjuste(resumirAjuste(items, 7.3)).pregunta).toBe('¿Ajustar 11 precios +7,3 %?')
  })

  test('un solo ítem en cero concuerda en singular', () => {
    const uno = { a: item(100), b: item(0) }
    const m = mensajeDeAjuste(resumirAjuste(uno, 10))
    expect(m.pregunta).toBe('¿Ajustar 1 precio +10 %?')
    expect(m.detalle[1]).toBe('1 ítem sin precio cargado queda como está, en cero.')
  })

  test('sin ítems en cero, ese renglón no aparece', () => {
    const m = mensajeDeAjuste(resumirAjuste({ a: item(100) }, 10))
    expect(m.detalle).toStrictEqual([
      'Placa de fondo 3mm: de $100 a $110.',
      'Se crea una versión nueva de la lista.',
    ])
  })
})

describe('confirmación de restaurar el respaldo', () => {
  const respaldo = (n: Partial<Record<string, number>> = {}): Respaldo =>
    ({
      formato: 1,
      exportadoEn: '2026-08-25T13:04:00.000Z',
      presupuestos: Array.from({ length: n.presupuestos ?? 3 }),
      clientes: Array.from({ length: n.clientes ?? 2 }),
      listasPrecios: Array.from({ length: n.listasPrecios ?? 4 }),
      acabados: Array.from({ length: n.acabados ?? 4 }),
    }) as Respaldo

  test('dice qué se pierde, no "¿estás seguro?"', () => {
    const m = mensajeDeRestauracion(respaldo())
    expect(m.pregunta).toBe('Restaurar reemplaza todo lo que hay ahora')
    expect(m.detalle).toStrictEqual([
      'Se borran los presupuestos, los clientes, las listas de precios y los acabados que tenés hoy, y quedan los del archivo. No se mezclan.',
      'El archivo es del 2026-08-25 y trae 3 presupuestos, 2 clientes, 4 versiones de precios y 4 acabados.',
      'Todo lo posterior a esa fecha se pierde. Si no estás seguro, exportá primero.',
    ])
    expect(m.confirmar).toBe('Reemplazar todo')
  })

  test('los cuatro conteos concuerdan en singular', () => {
    const m = mensajeDeRestauracion(
      respaldo({ presupuestos: 1, clientes: 1, listasPrecios: 1, acabados: 1 }),
    )
    expect(m.detalle[1]).toBe(
      'El archivo es del 2026-08-25 y trae 1 presupuesto, 1 cliente, 1 versión de precios y 1 acabado.',
    )
  })

  test('un respaldo vacío no rompe la frase', () => {
    const m = mensajeDeRestauracion(
      respaldo({ presupuestos: 0, clientes: 0, listasPrecios: 0, acabados: 0 }),
    )
    expect(m.detalle[1]).toBe(
      'El archivo es del 2026-08-25 y trae 0 presupuestos, 0 clientes, 0 versiones de precios y 0 acabados.',
    )
  })
})

describe('textos de la barra y del historial', () => {
  test('el resumen de cambios concuerda', () => {
    expect(resumenDeCambios([cambio('a', 1, 2)])).toStrictEqual({
      titulo: '1 precio cambiado',
      aclaracion: 'Todavía no se guardó',
    })
    expect(resumenDeCambios([cambio('a', 1, 2), cambio('b', 1, 2)])).toStrictEqual({
      titulo: '2 precios cambiados',
      aclaracion: 'Todavía no se guardaron',
    })
  })

  test('la nota que queda en el historial', () => {
    expect(notaDeEdicion(1)).toBe('Edición a mano · 1 precio')
    expect(notaDeEdicion(4)).toBe('Edición a mano · 4 precios')
  })

  test('el renglón de una versión', () => {
    expect(resumenDeVersion('2026-08-26', true, 11)).toBe(
      '2026-08-26 · vigente · 11 ítems cambiaron',
    )
    expect(resumenDeVersion('2026-08-25', false, 1)).toBe('2026-08-25 · 1 ítem cambió')
    expect(resumenDeVersion('2025-06-01', false, null)).toBe('2025-06-01 · lista inicial')
  })

  test('sobre dos versiones de verdad', () => {
    const nueva = { ...items, manija: { ...items.manija, precio: 6000 } }
    expect(resumenDeVersion('2026-08-26', true, cambiosEntre(items, nueva).length)).toBe(
      '2026-08-26 · vigente · 1 ítem cambió',
    )
  })
})

describe('la gama de precio de un acabado', () => {
  test('cuando es suposición lo dice, y dice que falta preguntarlo', () => {
    expect(explicacionDeGama('inferido', 'Placa MDF revestida gama A 18mm')).toBe(
      'Suponemos que este acabado se cobra como Placa MDF revestida gama A 18mm, pero no está confirmado a qué gama pertenece. Falta preguntártelo.',
    )
  })

  test('cuando está confirmado, no siembra dudas', () => {
    expect(explicacionDeGama('confirmado', 'Placa MDF blanca 18mm 183x275')).toBe(
      'Este acabado se cobra como Placa MDF blanca 18mm 183x275, y eso está confirmado.',
    )
  })
})

// ─────────────────────────────────────────────────────────────────────────────
// El caso borde de la cantidad 1, en TODA frase que lleve una cantidad.
//
// El defecto que quedaba era justo este: la funcion pura existia para la
// antiguedad, pero cuatro frases mas seguian armadas dentro de los componentes
// y las cuatro fallaban en singular.
// ─────────────────────────────────────────────────────────────────────────────

describe('cantidad 1, una por una', () => {
  test('aviso de items sin precio cargado', () => {
    expect(avisoDeSinCargar(1)).toStrictEqual({
      titulo: '1 ítem sin precio cargado.',
      explicacion:
        'No es que esté desactualizado: nunca tuvo precio. Un mueble que lo use se va a cotizar de menos sin que nadie avise.',
    })
    expect(avisoDeSinCargar(2)).toStrictEqual({
      titulo: '2 ítems sin precio cargado.',
      explicacion:
        'No es que estén desactualizados: nunca tuvieron precio. Un mueble que los use se va a cotizar de menos sin que nadie avise.',
    })
    // Sin ninguno, no hay aviso.
    expect(avisoDeSinCargar(0)).toBe(null)
  })

  test('antigüedad de la lista entera', () => {
    // Hasta los 30 días no se avisa.
    expect(antiguedadDeLaLista(30)).toBe(null)
    expect(antiguedadDeLaLista(31)).toBe('hace 31 días')
    // El singular no puede darse hoy porque el corte son 30 días, pero la
    // función tiene que estar bien igual: mañana el corte puede ser otro.
    expect(antiguedadDeLaLista(1)).toBe(null)
  })

  test('el renglón que abre el historial', () => {
    // "Ver las 1 versión" era lo que salía.
    expect(textoDeEnlaceAHistorial(1)).toBe('Ver la única versión de la lista')
    expect(textoDeEnlaceAHistorial(2)).toBe('Ver las 2 versiones de la lista')
    expect(textoDeEnlaceAHistorial(13)).toBe('Ver las 13 versiones de la lista')
  })

  test('aviso de gamas supuestas', () => {
    // "1 de 4 apuntan" era lo que salía.
    expect(avisoDeGamasSupuestas(1, 4)).toBe(
      '1 de 4 apunta a una gama de precio que es una suposición nuestra. Falta que digas a qué gama pertenece cada acabado.',
    )
    expect(avisoDeGamasSupuestas(3, 4)).toBe(
      '3 de 4 apuntan a una gama de precio que es una suposición nuestra. Falta que digas a qué gama pertenece cada acabado.',
    )
    // Sin ninguna suposición, no hay aviso.
    expect(avisoDeGamasSupuestas(0, 4)).toBe(null)
  })

  test('la antigüedad de un ítem, con 0, 1 y 2 días', () => {
    expect(textoDeEstado(item(93000, HOY), HOY).antiguedad).toBe('Actualizado hoy')
    expect(textoDeEstado(item(93000, '2026-08-25'), HOY).antiguedad).toBe('Actualizado hace 1 día')
    expect(textoDeEstado(item(93000, '2026-08-24'), HOY).antiguedad).toBe('Actualizado hace 2 días')
    // Y del otro lado del corte.
    expect(textoDeEstado(item(93000, '2025-06-01'), HOY).antiguedad).toBe(
      'Desactualizado · 451 días',
    )
  })

  test('las demás frases con cantidad, en 1', () => {
    expect(mensajeDeDescarte([cambio('a', 1, 2)]).pregunta).toBe('¿Descartar 1 cambio?')
    expect(mensajeDeSalida([cambio('a', 1, 2)]).detalle[0]).toBe(
      'Si salís ahora se pierde 1 cambio.',
    )
    expect(resumenDeCambios([cambio('a', 1, 2)]).titulo).toBe('1 precio cambiado')
    expect(resumenDeCambios([cambio('a', 1, 2)]).aclaracion).toBe('Todavía no se guardó')
    expect(notaDeEdicion(1)).toBe('Edición a mano · 1 precio')
    expect(resumenDeVersion('2026-08-26', false, 1)).toBe('2026-08-26 · 1 ítem cambió')
    expect(mensajeDeAjuste(resumirAjuste({ a: item(100), b: item(0) }, 10)).pregunta).toBe(
      '¿Ajustar 1 precio +10 %?',
    )
  })
})

describe('un precio escrito a mano', () => {
  test('el origen dice que lo cargó él, con la fecha', () => {
    expect(origenAMano('2026-08-26')).toBe('Cargado a mano el 2026-08-26')
  })

  test('la explicación de confirmado no afirma una fuente concreta', () => {
    // Un item confirmado puede venir del cuaderno o de la mano de Fernando: la
    // explicacion no puede decir "aparece repetido en dos bloques del cuaderno"
    // de algo que el acaba de escribir. El origen de abajo dice cual es.
    const t = textoDeEstado(item(1, HOY, { confianza: 'confirmado' }), HOY)
    expect(t.explicacionConfianza).toBe(
      'Este precio está confirmado y el cálculo lo usa con confianza.',
    )
    expect(t.explicacionConfianza).not.toContain('cuaderno')
  })
})
