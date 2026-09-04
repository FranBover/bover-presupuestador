import { describe, expect, test } from 'vitest'
import { cuerpoPorDefecto, cuerpoVacio } from '../../motor/motor.ts'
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
  cambioDePlacas,
  enPlacas,
  MOTIVO_DE_LA_UNION,
  MOTIVO_DEL_EXTREMO,
  NOMBRE_DE_LADO,
  notaDeIgualPrecio,
  pieDeLaUnion,
  pieDelExtremo,
  textoDeDiferencia,
  tituloDeUnion,
  totalDeOpcion,
  avisoDelRinconQueSePasa,
  loQueOcupaElRincon,
  ocupacionDelRincon,
  avisoDelAncho,
  contadorDeTramo,
  enCentimetros,
  etiquetaDeBloque,
  NOMBRE_DE_TIPO,
  tituloDeLaHoja,
  tituloDeTramo,
  avisoDelCuerpo,
  ES_EL_RINCON,
  etiquetaDePictograma,
  HUECO_VA_VACIO,
  loQueDejaElPictograma,
  notaDeBisagras,
  POR_QUE_LA_PUERTA_DEL_RINCON,
  preguntaDeSeguimiento,
  resumenDeContenido,
  UNO_MAS,
  UNO_MENOS,
  volverALaSugerencia,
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
      aclaracion: 'Arranca donde termina el rincón, que se configura arriba.',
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

  test('el rincón explica lo que ocupa sobre cada pared y de dónde sale', () => {
    const m = {
      profundidadPared1: 56,
      profundidadPared2: 60,
      puerta1: 45,
      puerta2: 28,
      pared1: 105,
      pared2: 84,
    }
    const texto = loQueOcupaElRincon(m)
    expect(texto).toContain('105 cm de la pared 1')
    expect(texto).toContain('60 del rincón ciego más la puerta de 45')
    expect(texto).toContain('84 cm de la pared 2')
    expect(texto).toContain('se cambian acá abajo')
    expect(ocupacionDelRincon(m)).toBe(
      'Ocupa 105 cm de la pared 1 y 84 de la pared 2. Puertas de 45 y 28 cm.',
    )
  })

  test('el rincón que se pasa dice de qué pared y por cuánto', () => {
    expect(avisoDelRinconQueSePasa(null)).toBeNull()
    expect(avisoDelRinconQueSePasa({ pared1: 0, pared2: 0 })).toBeNull()
    expect(avisoDelRinconQueSePasa({ pared1: 18, pared2: 0 })).toBe(
      'El rincón se pasa 18 cm de la pared 1. Achicá la puerta 1 o revisá el brazo.',
    )
    expect(avisoDelRinconQueSePasa({ pared1: 0, pared2: 17 })).toContain('17 cm de la pared 2')
    expect(avisoDelRinconQueSePasa({ pared1: 18, pared2: 17 })).toContain(
      '18 cm de la pared 1 y 17 de la pared 2',
    )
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

  test('la explicación de compartir dice las dos consecuencias, sin venderlas', () => {
    // Lleva un panel menos Y ocupa 1,8 cm menos. Las dos le importan. Lo que NO
    // dice es "se ahorra": con cuarenta combinaciones medidas dando cero, eso
    // sería prometer algo que casi nunca pasa.
    expect(ESTADO_DE_UNION.compartida.que).toContain('un panel menos')
    expect(ESTADO_DE_UNION.compartida.que).toContain('1,8 cm menos')
    expect(ESTADO_DE_UNION.compartida.que).not.toContain('ahorra')
  })

  test('ninguna de las dos opciones se presenta como más barata', () => {
    for (const estado of Object.values(ESTADO_DE_UNION)) {
      expect(estado.que).not.toMatch(/barat|ahorr/i)
    }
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
    // Dice de qué placa sale, no que sea la barata: el precio es consecuencia.
    expect(ESTADO_DE_EXTREMO.oculto.que).not.toMatch(/barat|ahorr/i)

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

  test('con dos opciones iguales dice "las dos" y explica el escalón', () => {
    const nota = notaDeIgualPrecio(igual(2))
    expect(nota).toContain('Las dos cuestan lo mismo')
    expect(nota).toContain('media placa')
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
  })
})

// ─────────────────────────────────────────────────────────────────────────────
// La causa pegada al número · DEUDA-MOTOR 20
//
// Los tres casos: a favor del material, en contra, y cero.
// ─────────────────────────────────────────────────────────────────────────────

describe('el texto de la diferencia, con su causa', () => {
  test('a favor del material: el número solo alcanza', () => {
    // Sacar un panel sale más barato. Nadie necesita que se lo expliquen.
    expect(
      textoDeDiferencia({
        diferencia: -127875,
        placasQueCambian: [{ material: 'blanca', placas: -0.5 }],
        enContraDelMaterial: false,
      }),
    ).toBe('−$127.875')
  })

  test('en contra del material: el número lleva pegado por qué', () => {
    // El caso de la cocina en L de QTH: la punta REVESTIDA sale más barata que
    // la blanca. Sin la causa se lee como "la revestida es más barata", que es
    // un consejo malo en la mano de Fernando delante de un cliente.
    expect(
      textoDeDiferencia({
        diferencia: -127875,
        placasQueCambian: [{ material: 'blanca', placas: -0.5 }],
        enContraDelMaterial: true,
      }),
    ).toBe('−$127.875 porque se compra media placa blanca menos')
  })

  test('cero: no hay número ni causa que explicar', () => {
    expect(
      textoDeDiferencia({
        diferencia: 0,
        placasQueCambian: [],
        enContraDelMaterial: false,
      }),
    ).toBe('Igual precio')
  })

  test('en contra y subiendo, también dice por qué', () => {
    // El mismo caso al revés: volver a la punta blanca sale más caro.
    expect(
      textoDeDiferencia({
        diferencia: 127875,
        placasQueCambian: [{ material: 'blanca', placas: 0.5 }],
        enContraDelMaterial: true,
      }),
    ).toBe('+$127.875 porque se compra media placa blanca más')
  })

  test('si cambian dos materiales, los dice a los dos', () => {
    expect(
      textoDeDiferencia({
        diferencia: -50000,
        placasQueCambian: [
          { material: 'blanca', placas: -1 },
          { material: 'revestida', placas: 0.5 },
        ],
        enContraDelMaterial: true,
      }),
    ).toBe('−$50.000 porque se compra una placa blanca menos y media placa revestida más')
  })

  test('sin precio no se inventa una causa', () => {
    expect(
      textoDeDiferencia({
        diferencia: null,
        placasQueCambian: [],
        enContraDelMaterial: false,
      }),
    ).toBe('Sin precio')
  })

  test('en contra pero sin saber qué placas cambiaron, queda el número solo', () => {
    // No debería pasar —si el precio cambió, cambiaron las placas— pero inventar
    // una causa sería peor que no darla.
    expect(
      textoDeDiferencia({
        diferencia: -100,
        placasQueCambian: [],
        enContraDelMaterial: true,
      }),
    ).toBe('−$100')
  })
})

describe('las placas dichas como se dicen', () => {
  test('se compran de a media, así que media placa es media placa', () => {
    expect(enPlacas(0.5)).toBe('media placa')
    expect(enPlacas(1)).toBe('una placa')
    expect(enPlacas(1.5)).toBe('una placa y media')
    expect(enPlacas(2)).toBe('dos placas')
    expect(enPlacas(2.5)).toBe('dos placas y media')
  })

  test('de seis para arriba, en dígitos', () => {
    expect(enPlacas(6)).toBe('seis placas')
    expect(enPlacas(7)).toBe('7 placas')
  })

  test('el cambio dice el material y para qué lado', () => {
    expect(cambioDePlacas([{ material: 'blanca', placas: -0.5 }])).toBe('media placa blanca menos')
    expect(cambioDePlacas([{ material: 'revestida', placas: 1 }])).toBe('una placa revestida más')
    expect(cambioDePlacas([{ material: 'fondo', placas: -1.5 }])).toBe(
      'una placa y media de fondo menos',
    )
    expect(cambioDePlacas([])).toBe('')
  })
})

// ─────────────────────────────────────────────────────────────────────────────
// El pie de las hojas
// ─────────────────────────────────────────────────────────────────────────────

describe('el pie de la hoja', () => {
  const iguales = (n: number) => Array.from({ length: n }, () => ({ diferencia: 0 }))
  const distintas = [{ diferencia: 0 }, { diferencia: -100 }]

  test('la unión dice siempre de qué se trata la decisión', () => {
    // Y no la vende como una forma de abaratar: con cuarenta combinaciones
    // medidas dando cero, prometer un ahorro es la forma más rápida de que
    // Fernando deje de mirar el número.
    const pie = pieDeLaUnion(distintas)
    expect(pie[0]).toBe(MOTIVO_DE_LA_UNION)
    expect(pie[0]).toContain('no de precio')
    expect(pie).toHaveLength(1)
  })

  test('y cuando las dos cuestan lo mismo, lo agrega', () => {
    const pie = pieDeLaUnion(iguales(2))
    expect(pie).toHaveLength(2)
    expect(pie[1]).toContain('Las dos cuestan lo mismo')
  })

  test('el extremo apunta a donde está la palanca de verdad', () => {
    // La que mueve el precio es el acabado exterior, que es la pantalla 6.
    expect(MOTIVO_DEL_EXTREMO).toContain('acabado de afuera')
    expect(MOTIVO_DEL_EXTREMO).toContain('Terminaciones')
  })

  test('con el exterior blanco explica por qué dos son iguales, y no habla del escalón', () => {
    // No es redondeo: a la vista y contra la pared son la misma placa.
    const pie = pieDelExtremo(iguales(3), false)
    expect(pie).toHaveLength(2)
    expect(pie[1]).toBe(EXTERIOR_BLANCO)
    expect(pie.join(' ')).not.toContain('media placa')
  })

  test('con el exterior revestido y las tres iguales, habla del escalón', () => {
    const pie = pieDelExtremo(iguales(3), true)
    expect(pie).toHaveLength(2)
    expect(pie[1]).toContain('Las tres cuestan lo mismo')
  })

  test('con el exterior revestido y precios distintos, solo el motivo', () => {
    expect(pieDelExtremo(distintas, true)).toStrictEqual([MOTIVO_DEL_EXTREMO])
  })
})

// ─────────────────────────────────────────────────────────────────────────────
// La grilla de contenido
// ─────────────────────────────────────────────────────────────────────────────

describe('lo que deja cada pictograma', () => {
  // Sale de `cuerpoPorDefecto`, no de una frase escrita a mano: una frase diría
  // la verdad el día que se escribe y mentiría el día que alguien toque el
  // motor.
  test('los cuatro de ESPECIFICACION 6.5', () => {
    expect(loQueDejaElPictograma('puertas')).toBe('2 puertas · 1 estante')
    expect(loQueDejaElPictograma('cajones')).toBe('3 cajones')
    expect(loQueDejaElPictograma('bajo_pileta')).toBe('Sin fondo')
    expect(loQueDejaElPictograma('hueco')).toBe('Sin piso')
  })

  test('la estantería, que no sale de la especificación', () => {
    expect(loQueDejaElPictograma('estanteria')).toBe('3 estantes')
  })

  test('el botón dice qué deja, porque el nombre solo no lo cuenta', () => {
    expect(etiquetaDePictograma('puertas')).toBe('Puertas: 2 puertas · 1 estante')
  })

  test('una sección sin nada no dice una lista vacía: dice que está vacía', () => {
    expect(resumenDeContenido(cuerpoVacio('x', 'puertas', 90))).toBe('Vacía')
  })

  test('las cantidades primero y las piezas que faltan después', () => {
    const c = { ...cuerpoPorDefecto('x', 'puertas', 90), llevaFondo: false }
    expect(resumenDeContenido(c)).toBe('2 puertas · 1 estante · sin fondo')
  })

  test('singular y plural, que es lo que delata un texto armado a mano', () => {
    const c = { ...cuerpoVacio('x', 'puertas', 90), puertas: 1, estantes: 1, cajones: 1 }
    expect(resumenDeContenido(c)).toBe('1 puerta · 1 cajón · 1 estante')
  })
})

// ─────────────────────────────────────────────────────────────────────────────
// La pregunta de seguimiento
// ─────────────────────────────────────────────────────────────────────────────

describe('el texto de la pregunta', () => {
  test('cada tipo pregunta lo suyo, con su género', () => {
    expect(preguntaDeSeguimiento('puertas')).toBe('¿Cuántas puertas?')
    expect(preguntaDeSeguimiento('cajones')).toBe('¿Cuántos cajones?')
    expect(preguntaDeSeguimiento('estanteria')).toBe('¿Cuántos estantes?')
    expect(preguntaDeSeguimiento('bajo_pileta')).toBe('¿Cuántas puertas?')
    expect(preguntaDeSeguimiento('esquinero')).toBe('¿Cuántos estantes?')
  })

  test('el hueco no tiene pregunta y en su lugar dice por qué', () => {
    expect(preguntaDeSeguimiento('hueco')).toBe(null)
    expect(HUECO_VA_VACIO).toContain('horno')
  })

  test('los botones del contador se nombran con la palabra, no con el signo', () => {
    expect(UNO_MAS.puertas).toBe('Una puerta más')
    expect(UNO_MENOS.cajones).toBe('Un cajón menos')
  })
})

// ─────────────────────────────────────────────────────────────────────────────
// Las bisagras
// ─────────────────────────────────────────────────────────────────────────────

describe('la nota de las bisagras', () => {
  test('a los dos lados del umbral dice un número distinto', () => {
    expect(notaDeBisagras(74)).toContain('Sugeridas 2')
    expect(notaDeBisagras(220)).toContain('Sugeridas 3')
  })

  test('dice el alto de la puerta, que es de dónde sale la sugerencia', () => {
    expect(notaDeBisagras(74)).toContain('74 cm')
  })

  test('dice que es una sugerencia y que el umbral no está confirmado', () => {
    // Un número que se presenta como calculado no se corrige: se acepta. El
    // umbral es PROVISIONAL desde el hito 1.
    const nota = notaDeBisagras(74)
    expect(nota).toContain('sugerencia, no un cálculo')
    expect(nota).toContain('100 cm')
    expect(nota).toContain('sin confirmar')
  })

  test('volver a la sugerencia dice a qué número vuelve', () => {
    expect(volverALaSugerencia(74)).toBe('Volver a la sugerencia (2)')
    expect(volverALaSugerencia(220)).toBe('Volver a la sugerencia (3)')
  })
})

// ─────────────────────────────────────────────────────────────────────────────
// El rincón y los avisos del motor
// ─────────────────────────────────────────────────────────────────────────────

describe('lo que dice la hoja del rincón', () => {
  test('dice que es el rincón y que no se cambia por otra', () => {
    expect(ES_EL_RINCON).toContain('rincón')
    expect(ES_EL_RINCON).toContain('No se cambia')
  })

  test('explica que los anchos de las puertas son una sugerencia', () => {
    expect(POR_QUE_LA_PUERTA_DEL_RINCON).toContain('sugerencia nuestra')
    expect(POR_QUE_LA_PUERTA_DEL_RINCON).toContain('lo decidís vos')
  })
})

describe('los avisos del motor, dichos para Fernando', () => {
  test('sin ancho de puerta dice qué pasa si no lo pone', () => {
    expect(avisoDelCuerpo('esquinero_sin_ancho_de_puerta')).toContain('caja ciega')
  })

  test('cajones y puertas dice la regla y qué hacer', () => {
    const texto = avisoDelCuerpo('cajones_y_puertas')
    expect(texto).toContain('no lleva puertas')
    expect(texto).toContain('en cero')
  })

  test('un código que esta hoja no muestra no imprime nada crudo', () => {
    // Agregar un problema nuevo al motor no puede hacer aparecer su mensaje
    // técnico, con el id del cuerpo adentro, en la pantalla de Fernando.
    expect(avisoDelCuerpo('uniones_descuadradas')).toBe(null)
    expect(avisoDelCuerpo('lo_que_sea')).toBe(null)
  })
})
