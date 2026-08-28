import { describe, expect, test } from 'vitest'
import type { EstadoDelTramo } from './logica.ts'
import {
  agregarEnLaPared,
  diferenciaDePrecio,
  encabezadoDeExtremo,
  encabezadoDeUnion,
  ESTADO_DE_EXTREMO,
  ESTADO_DE_UNION,
  ETIQUETA_DE_UNION,
  etiquetaDeExtremo,
  EXTERIOR_BLANCO,
  NOMBRE_DE_LADO,
  notaDeIgualPrecio,
  tituloDeUnion,
  totalDeOpcion,
  anchoDelRincon,
  avisoDelAncho,
  contadorDeTramo,
  enCentimetros,
  etiquetaDeBloque,
  NOMBRE_DE_TIPO,
  tituloDeLaHoja,
  tituloDeTramo,
} from './textos.ts'

// La regla de DECISIONES-TECNICAS 0: los textos con una cantidad adentro se
// prueban enteros, no por partes.

const estado = (pared: number, ocupado: number): EstadoDelTramo => ({
  pared,
  ocupado,
  libre: pared - ocupado,
  sinPared: pared <= 0,
})

// ─────────────────────────────────────────────────────────────────────────────
// El contador
// ─────────────────────────────────────────────────────────────────────────────

describe('el contador de ancho', () => {
  test('con espacio de sobra dice cuánto ocupó y cuánto queda', () => {
    expect(contadorDeTramo(estado(300, 90))).toStrictEqual({
      texto: 'Ocupaste 90 de 300 cm. Quedan 210.',
      esAviso: false,
    })
  })

  test('justo: la pared llena no es un aviso', () => {
    expect(contadorDeTramo(estado(300, 300))).toStrictEqual({
      texto: 'Ocupaste 300 de 300 cm. No queda lugar.',
      esAviso: false,
    })
  })

  test('pasado: dice por cuántos centímetros, y sí es un aviso', () => {
    expect(contadorDeTramo(estado(300, 320))).toStrictEqual({
      texto: 'Ocupaste 320 de 300 cm. Te pasaste 20.',
      esAviso: true,
    })
  })

  test('sin nada cargado dice cuánto entra', () => {
    expect(contadorDeTramo(estado(300, 0))).toStrictEqual({
      texto: 'Todavía no cargaste nada. Entran 300 cm.',
      esAviso: false,
    })
  })

  test('una pared sin ancho lo dice, en vez de mostrar "90 de 0 cm"', () => {
    expect(contadorDeTramo(estado(0, 90))).toStrictEqual({
      texto: 'Ocupaste 90 cm y esta pared no tiene ancho cargado. Cargalo en la pantalla anterior.',
      esAviso: true,
    })
    expect(contadorDeTramo(estado(0, 0)).texto).toBe(
      'Esta pared no tiene ancho cargado. Cargalo en la pantalla anterior.',
    )
  })

  test('el decimal de una unión compartida se lee con coma', () => {
    expect(contadorDeTramo(estado(300, 178.2)).texto).toBe(
      'Ocupaste 178,2 de 300 cm. Quedan 121,8.',
    )
  })
})

describe('las medidas para leer', () => {
  test('un entero se escribe entero', () => {
    expect(enCentimetros(300)).toBe('300')
    expect(enCentimetros(0)).toBe('0')
  })

  test('un decimal va con coma y con una sola cifra', () => {
    expect(enCentimetros(178.2)).toBe('178,2')
    expect(enCentimetros(89.1)).toBe('89,1')
    expect(enCentimetros(89.14)).toBe('89,1')
  })
})

// ─────────────────────────────────────────────────────────────────────────────
// Los títulos de las barras
// ─────────────────────────────────────────────────────────────────────────────

describe('el título de cada barra', () => {
  test('con una sola pared no hace falta aclarar cuál es', () => {
    expect(tituloDeTramo(0, 1, 300)).toStrictEqual({
      titulo: 'La pared · 300 cm de pared',
      aclaracion: null,
    })
  })

  test('con dos paredes, cada una dice cuál es respecto del rincón', () => {
    expect(tituloDeTramo(0, 2, 128)).toStrictEqual({
      titulo: 'Pared 1 · 128 cm de pared',
      aclaracion: 'Arranca en el rincón, con la sección del rincón puesta.',
    })
    expect(tituloDeTramo(1, 2, 28)).toStrictEqual({
      titulo: 'Pared 2 · 28 cm de pared',
      aclaracion: 'Sigue por la otra pared, del otro lado del rincón.',
    })
  })

  test('sin ancho cargado el título lo dice y no muestra un cero', () => {
    expect(tituloDeTramo(0, 1, 0).titulo).toBe('La pared · sin ancho de pared')
  })
})

describe('el botón de agregar', () => {
  test('con dos paredes dice a cuál va', () => {
    expect(agregarEnLaPared(0)).toBe('Agregar en la pared 1')
    expect(agregarEnLaPared(1)).toBe('Agregar en la pared 2')
  })
})

// ─────────────────────────────────────────────────────────────────────────────
// Los bloques y la hoja
// ─────────────────────────────────────────────────────────────────────────────

describe('lo que se lee de un cuerpo', () => {
  test('el bloque dice qué es y cuánto mide', () => {
    expect(etiquetaDeBloque('puertas', 90)).toBe('Puertas, 90 cm')
    expect(etiquetaDeBloque('esquinero', 56)).toBe('Rincón, 56 cm')
  })

  test('los seis tipos tienen nombre y ninguno dice "cuerpo"', () => {
    const nombres = Object.values(NOMBRE_DE_TIPO)
    expect(nombres).toHaveLength(6)
    expect(nombres.some((n) => /cuerpo/i.test(n))).toBe(false)
  })

  test('el título de la hoja nombra la pared solo cuando hay dos', () => {
    expect(tituloDeLaHoja('puertas', 0, 1)).toBe('Puertas')
    expect(tituloDeLaHoja('puertas', 1, 2)).toBe('Puertas · pared 2')
  })

  test('el rincón explica de dónde sale su ancho', () => {
    expect(anchoDelRincon(56)).toContain('56 cm')
    expect(anchoDelRincon(56)).toContain('no se edita')
  })
})

describe('el aviso del ancho que se está escribiendo', () => {
  test('un ancho bueno no tiene nada que aclarar', () => {
    expect(avisoDelAncho('90')).toBe(null)
  })

  test('vacío: dice que queda el último, no que se borró', () => {
    expect(avisoDelAncho('')).toBe('Sin un número, el ancho queda en el último que escribiste.')
  })

  test('cero: es distinto de vacío y se dice distinto', () => {
    expect(avisoDelAncho('0')).toBe(
      'Un ancho de 0 no es una sección. Queda el último que escribiste.',
    )
  })

  test('un ancho sin interior avisa con los dos números', () => {
    expect(avisoDelAncho('2')).toBe(
      'Con 2 cm no queda nada adentro: los dos laterales se comen 3,6 cm.',
    )
  })

  test('el límite exacto de los dos espesores todavía avisa', () => {
    // validarMueble rechaza `<= 3,6`, así que 4 ya está bien y 3 no.
    expect(avisoDelAncho('4')).toBe(null)
    expect(avisoDelAncho('3')).not.toBe(null)
  })
})

// ─────────────────────────────────────────────────────────────────────────────
// Lo que se lee de una unión y de un extremo
// ─────────────────────────────────────────────────────────────────────────────

describe('los estados de una unión', () => {
  test('las dos tienen nombre y explicación, y se leen distintas', () => {
    expect(ESTADO_DE_UNION.doble.nombre).toBe('Dos paneles')
    expect(ESTADO_DE_UNION.compartida.nombre).toBe('Un panel compartido')
    expect(ESTADO_DE_UNION.doble.nombre).not.toBe(ESTADO_DE_UNION.compartida.nombre)
  })

  test('la explicación de compartir dice las dos consecuencias', () => {
    // Ahorra un panel Y el mueble ocupa 1,8 cm menos. Las dos le importan.
    expect(ESTADO_DE_UNION.compartida.que).toContain('un panel entero')
    expect(ESTADO_DE_UNION.compartida.que).toContain('1,8 cm menos')
  })

  test('la fila dice entre qué dos secciones va', () => {
    expect(tituloDeUnion(0)).toBe('Entre la 1 y la 2')
    expect(tituloDeUnion(2)).toBe('Entre la 3 y la 4')
  })

  test('la línea de la barra tiene nombre para quien no la ve', () => {
    expect(ETIQUETA_DE_UNION.doble).toContain('dos paneles')
    expect(ETIQUETA_DE_UNION.compartida).toContain('un panel compartido')
  })
})

describe('los tres estados de un extremo', () => {
  test('los tres dicen qué son y de qué placa salen', () => {
    expect(ESTADO_DE_EXTREMO.visible.nombre).toBe('A la vista')
    expect(ESTADO_DE_EXTREMO.visible.que).toContain('revestida')

    expect(ESTADO_DE_EXTREMO.oculto.nombre).toBe('Contra la pared')
    expect(ESTADO_DE_EXTREMO.oculto.que).toContain('blanca')

    expect(ESTADO_DE_EXTREMO.sin_lateral.nombre).toBe('Sin panel')
    // El tercero es el único que no consume placa, y eso es lo que lo hace el
    // más barato de los tres.
    expect(ESTADO_DE_EXTREMO.sin_lateral.que).toContain('No se corta ninguna placa')
  })

  test('cada punta tiene nombre, y la barra lo usa para el suyo', () => {
    expect(NOMBRE_DE_LADO.izq).toBe('Punta izquierda')
    expect(etiquetaDeExtremo('der', 'sin_lateral')).toBe('Punta derecha: sin panel')
  })
})

// ─────────────────────────────────────────────────────────────────────────────
// Los precios de las opciones
// ─────────────────────────────────────────────────────────────────────────────

describe('la diferencia de precio entre dos opciones', () => {
  test('lo que ahorra va con menos, y con el signo adelante', () => {
    expect(diferenciaDePrecio(-68200)).toBe('−$68.200')
  })

  test('lo que sale más caro va con más', () => {
    // Pasa, y no es un error: mover una pieza de la placa cara a la barata puede
    // cruzar medio escalón de la barata sin bajar uno de la cara.
    expect(diferenciaDePrecio(127875)).toBe('+$127.875')
  })

  test('cero no se escribe como $0: se dice que cuesta lo mismo', () => {
    // $0 se leería como un precio. Y cero pasa seguido: las placas se compran de
    // a media y un panel solo no llega a moverla.
    expect(diferenciaDePrecio(0)).toBe('Igual precio')
  })

  test('sin precio no se inventa un número', () => {
    expect(diferenciaDePrecio(null)).toBe('Sin precio')
  })

  test('el total de una opción va con el signo de pesos, o con un guion', () => {
    expect(totalDeOpcion(933625)).toBe('$933.625')
    expect(totalDeOpcion(null)).toBe('—')
  })
})

describe('la nota de cuando todas cuestan lo mismo', () => {
  const igual = (n: number) => Array.from({ length: n }, () => ({ diferencia: 0 }))

  test('con dos opciones iguales dice "las dos" y explica la media placa', () => {
    const nota = notaDeIgualPrecio(igual(2))
    expect(nota).toContain('Las dos cuestan lo mismo')
    expect(nota).toContain('de a media')
  })

  test('con tres opciones iguales dice "las tres"', () => {
    expect(notaDeIgualPrecio(igual(3))).toContain('Las tres cuestan lo mismo')
  })

  test('si alguna se mueve, no hay nota: el número habla solo', () => {
    expect(notaDeIgualPrecio([{ diferencia: 0 }, { diferencia: -100 }])).toBe(null)
  })

  test('sin precio tampoco hay nota, que sería decir que cuestan lo mismo', () => {
    expect(notaDeIgualPrecio([{ diferencia: null }, { diferencia: null }])).toBe(null)
  })
})

describe('los encabezados de las hojas', () => {
  test('la unión dice entre qué secciones está y cuáles son las dos opciones', () => {
    expect(encabezadoDeUnion(0)).toContain('entre la sección 1 y la 2')
    expect(encabezadoDeUnion(0)).toContain('compartir')
  })

  test('el extremo dice de qué punta se trata', () => {
    expect(encabezadoDeExtremo('izq')).toContain('izquierda')
    expect(encabezadoDeExtremo('der')).toContain('derecha')
  })

  test('con el exterior blanco se explica por qué dos opciones son iguales', () => {
    // ESPECIFICACION 5.3: el material sale de `visible && exterior revestido`.
    // Con el exterior blanco, a la vista y contra la pared son la misma placa, y
    // la diferencia es cero de verdad, no por redondeo.
    expect(EXTERIOR_BLANCO).toContain('la misma placa')
    expect(EXTERIOR_BLANCO).toContain('revestido')
  })
})
