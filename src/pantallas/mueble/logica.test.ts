import { describe, expect, test } from 'vitest'
import {
  ANCHO_PUERTA_RINCON_SUGERIDO,
  cuerpoPorDefecto,
  MULTIPLICADOR_MANO_OBRA,
} from '../../motor/motor.ts'
import type { Acabado, MuebleGuardado } from '../../datos/tipos.ts'
import {
  anchosDeEsquina,
  aplicarPreset,
  ARQUETIPOS,
  brazosQueNoEntran,
  esquinaDelFormulario,
  extremosDe,
  formularioDe,
  FORMULARIO_VACIO,
  hayArquetipo,
  laEsquinaEntra,
  mismosCampos,
  cuerposQueSePierdenAlSalirDeEsquina,
  muebleDelFormulario,
  quitarEsquinero,
  muebleVacio,
  presetDe,
  puertasSugeridasDelRincon,
  terminacionesPorDefecto,
  tramosDeEsquina,
  type FormularioMueble,
} from './logica.ts'

// ─────────────────────────────────────────────────────────────────────────────
// Los seis arquetipos
// ─────────────────────────────────────────────────────────────────────────────

describe('los presets de los seis arquetipos', () => {
  test('son seis y ninguno se repite', () => {
    expect(ARQUETIPOS).toHaveLength(6)
    expect(new Set(ARQUETIPOS.map((p) => p.arquetipo)).size).toBe(6)
  })

  test.each([
    ['bajo_mesada', 74, 56],
    ['placard', 236, 60],
    ['alacena', 72, 35],
    ['comoda', 78, 50],
    ['cajonera', 74, 56],
  ] as const)('%s mide %i de alto y %i de profundidad', (arquetipo, alto, profundidad) => {
    const preset = presetDe(arquetipo)
    expect(preset.alto).toBe(alto)
    expect(preset.profundidad).toBe(profundidad)
  })

  test('la estantería no tiene preset', () => {
    const preset = presetDe('estanteria')
    expect(preset.alto).toBeNull()
    expect(preset.profundidad).toBeNull()
  })

  test('los dos que salen de un PDF están confirmados y los otros no', () => {
    expect(presetDe('bajo_mesada').confianza).toBe('confirmado')
    expect(presetDe('placard').confianza).toBe('confirmado')
    expect(presetDe('alacena').confianza).toBe('inferido')
    expect(presetDe('comoda').confianza).toBe('inferido')
    expect(presetDe('cajonera').confianza).toBe('inferido')
    expect(presetDe('estanteria').confianza).toBe('pendiente')
  })

  test('todos dicen de dónde salió la medida', () => {
    for (const preset of ARQUETIPOS) {
      expect(preset.origen.trim().length).toBeGreaterThan(20)
    }
  })

  test('elegir una tarjeta pone el alto, la profundidad y el nombre', () => {
    const form = aplicarPreset(FORMULARIO_VACIO, 'placard')
    expect(form).toMatchObject({
      arquetipo: 'placard',
      nombre: 'Placard',
      alto: '236',
      profundidad: '60',
    })
  })

  test('elegir otra tarjeta pisa lo que había: es otro mueble, no una corrección', () => {
    const antes = aplicarPreset(FORMULARIO_VACIO, 'placard')
    const despues = aplicarPreset({ ...antes, alto: '200' }, 'alacena')
    expect(despues.alto).toBe('72')
    expect(despues.nombre).toBe('Alacena')
  })

  test('la estantería deja las medidas como estaban', () => {
    const antes = { ...FORMULARIO_VACIO, alto: '190', profundidad: '30' }
    const despues = aplicarPreset(antes, 'estanteria')
    expect(despues.alto).toBe('190')
    expect(despues.profundidad).toBe('30')
    expect(despues.nombre).toBe('Estantería')
  })
})

// ─────────────────────────────────────────────────────────────────────────────
// La ubicación
// ─────────────────────────────────────────────────────────────────────────────

describe('la ubicación deja puestos los extremos', () => {
  test('entre paredes: los dos ocultos', () => {
    expect(extremosDe('entre_paredes')).toEqual({ izq: 'oculto', der: 'oculto' })
  })

  test('contra una pared: oculto del lado de la pared y visible el otro', () => {
    expect(extremosDe('contra_pared', 'izquierda')).toEqual({ izq: 'oculto', der: 'visible' })
    expect(extremosDe('contra_pared', 'derecha')).toEqual({ izq: 'visible', der: 'oculto' })
  })

  test('suelto: los dos visibles', () => {
    expect(extremosDe('suelto')).toEqual({ izq: 'visible', der: 'visible' })
  })

  test('en esquina: el vértice oculto y el otro extremo visible', () => {
    expect(extremosDe('esquina')).toEqual({ izq: 'oculto', der: 'visible' })
  })

  test('sin ubicación, y contra una pared sin decir cuál, quedan los dos visibles', () => {
    // La opción cara a propósito: un panel revestido de más se discute, uno de
    // menos es un panel blanco a la vista.
    expect(extremosDe(null)).toEqual({ izq: 'visible', der: 'visible' })
    expect(extremosDe('contra_pared', null)).toEqual({ izq: 'visible', der: 'visible' })
  })

  test('ninguna ubicación deja un extremo en sin_lateral', () => {
    const todas = [
      extremosDe('entre_paredes'),
      extremosDe('contra_pared', 'izquierda'),
      extremosDe('contra_pared', 'derecha'),
      extremosDe('suelto'),
      extremosDe('esquina'),
      extremosDe(null),
    ]
    for (const { izq, der } of todas) {
      expect(izq).not.toBe('sin_lateral')
      expect(der).not.toBe('sin_lateral')
    }
  })
})

// ─────────────────────────────────────────────────────────────────────────────
// La esquina
// ─────────────────────────────────────────────────────────────────────────────

/** El mueble en L de QTH: brazos de 128 y 84, profundidad 56. */
const QTH = { brazoA: 128, brazoB: 84, profundidad: 56 }

describe('la aritmética de la esquina', () => {
  test('con los números de QTH los dos tramos dan 128 y 28', () => {
    const anchos = anchosDeEsquina(QTH)
    expect(anchos.tramo1).toBe(128)
    expect(anchos.tramo2).toBe(28)
  })

  test('en el primer tramo quedan 72 después del esquinero', () => {
    expect(anchosDeEsquina(QTH).restoTramo1).toBe(72)
  })

  test('el frente útil es 156, que es lo que fija el test del cuaderno', () => {
    expect(anchosDeEsquina(QTH).frenteUtil).toBe(156)
    expect(anchosDeEsquina(QTH).frenteUtil).toBe(QTH.brazoA + QTH.brazoB - QTH.profundidad)
  })

  test('los dos anchos de pared suman el frente útil: la esquina se cuenta una vez', () => {
    const anchos = anchosDeEsquina(QTH)
    expect(anchos.tramo1 + anchos.tramo2).toBe(anchos.frenteUtil)
  })

  test('la esquina de QTH entra', () => {
    expect(laEsquinaEntra(QTH)).toBe(true)
    expect(brazosQueNoEntran(QTH)).toEqual([])
  })
})

describe('la esquina que no entra', () => {
  test('un brazo más corto que la profundidad no contiene al esquinero', () => {
    expect(brazosQueNoEntran({ brazoA: 40, brazoB: 84, profundidad: 56 })).toEqual(['a'])
    expect(brazosQueNoEntran({ brazoA: 128, brazoB: 40, profundidad: 56 })).toEqual(['b'])
  })

  test('un brazo igual a la profundidad tampoco: no queda nada para el resto', () => {
    expect(brazosQueNoEntran({ brazoA: 56, brazoB: 84, profundidad: 56 })).toEqual(['a'])
    expect(laEsquinaEntra({ brazoA: 56, brazoB: 84, profundidad: 56 })).toBe(false)
  })

  test('los dos brazos cortos se informan los dos', () => {
    expect(brazosQueNoEntran({ brazoA: 30, brazoB: 40, profundidad: 56 })).toEqual(['a', 'b'])
  })
})

describe('los dos tramos de la esquina', () => {
  const tramos = tramosDeEsquina(QTH, 'c-esquinero')

  test('son dos, con los anchos de pared de cada brazo', () => {
    expect(tramos).toHaveLength(2)
    expect(tramos[0].anchoEspacio).toBe(128)
    expect(tramos[1].anchoEspacio).toBe(28)
  })

  test('el cuerpo esquinero está en el primero, y el segundo arranca vacío', () => {
    expect(tramos[0].cuerpos).toHaveLength(1)
    expect(tramos[0].cuerpos[0].tipo).toBe('esquinero')
    expect(tramos[1].cuerpos).toEqual([])
  })

  test('el esquinero nace con las dos puertas sugeridas, acotadas a lo que entra en cada pared', () => {
    // 45 en la pared 1, donde despues del rincon ciego quedan 72; y 28 en la
    // pared 2, donde quedan solo 28: una hoja de 45 ahi se pasaria de la
    // pared antes de que Fernando toque nada.
    expect(tramos[0].cuerpos[0].anchoPuertaEsquinero).toBe(ANCHO_PUERTA_RINCON_SUGERIDO)
    expect(tramos[0].cuerpos[0].anchoPuertaEsquinero2).toBe(28)
    expect(puertasSugeridasDelRincon(QTH)).toStrictEqual({ puerta1: 45, puerta2: 28 })
  })

  test('con pared de sobra las dos hojas nacen iguales, y la segunda no se escribe', () => {
    const [primero] = tramosDeEsquina({ brazoA: 200, brazoB: 200, profundidad: 56 }, 'e')
    expect(primero.cuerpos[0].anchoPuertaEsquinero).toBe(45)
    expect(primero.cuerpos[0].anchoPuertaEsquinero2).toBeUndefined()
  })

  test('el ancho del esquinero se carga con la profundidad por costumbre', () => {
    expect(tramos[0].cuerpos[0].ancho).toBe(56)
  })

  test('nace con los valores por defecto de cuerpoPorDefecto, mas las puertas acotadas', () => {
    expect(tramos[0].cuerpos[0]).toEqual({
      ...cuerpoPorDefecto('c-esquinero', 'esquinero', 56),
      anchoPuertaEsquinero: 45,
      anchoPuertaEsquinero2: 28,
    })
  })

  test('cada tramo se lleva su profundidad', () => {
    expect(tramos.map((t) => t.profundidad)).toEqual([56, 56])
  })

  test('los dos tramos llevan los extremos de la esquina', () => {
    for (const tramo of tramos) {
      expect(tramo.extremoIzq).toBe('oculto')
      expect(tramo.extremoDer).toBe('visible')
    }
  })
})

describe('esquinaDelFormulario', () => {
  const conBrazos = (brazoA: string, brazoB: string, profundidad: string): FormularioMueble => ({
    ...FORMULARIO_VACIO,
    arquetipo: 'bajo_mesada',
    profundidad,
    brazoA,
    brazoB,
  })

  test('lee los tres números', () => {
    expect(esquinaDelFormulario(conBrazos('128', '84', '56'))).toEqual(QTH)
  })

  test('sin los dos brazos no hay esquina', () => {
    expect(esquinaDelFormulario(conBrazos('128', '', '56'))).toBeNull()
    expect(esquinaDelFormulario(conBrazos('', '84', '56'))).toBeNull()
  })

  test('sin profundidad tampoco: la esquina se mide contra ella', () => {
    expect(esquinaDelFormulario(conBrazos('128', '84', ''))).toBeNull()
  })
})

// ─────────────────────────────────────────────────────────────────────────────
// De formulario a mueble guardado
// ─────────────────────────────────────────────────────────────────────────────

const ACABADOS: Acabado[] = [
  {
    id: 'a-blanco',
    nombre: 'Blanco liso',
    colorHex: '#F2F1ED',
    esBlanco: true,
    codigoPrecio: 'placa_blanca',
    confianzaPrecio: 'confirmado',
    origen: 'prueba',
  },
  {
    id: 'a-roble',
    nombre: 'Roble dakar',
    colorHex: '#A87F4E',
    esBlanco: false,
    codigoPrecio: 'placa_revestida_a',
    confianzaPrecio: 'inferido',
    origen: 'prueba',
  },
]

const nuevoIdDePrueba = () => {
  let n = 0
  return () => `c${++n}`
}

function form(extra: Partial<FormularioMueble> = {}): FormularioMueble {
  return { ...FORMULARIO_VACIO, arquetipo: 'bajo_mesada', alto: '74', profundidad: '56', ...extra }
}

function base(): MuebleGuardado {
  return muebleVacio('m1', 'bajo_mesada', terminacionesPorDefecto([], ACABADOS))
}

describe('terminacionesPorDefecto', () => {
  test('sin muebles anteriores arranca en blanco, con el multiplicador del motor', () => {
    const t = terminacionesPorDefecto([], ACABADOS)
    expect(t.acabadoInterior).toBe('a-blanco')
    expect(t.acabadoExterior).toBe('a-blanco')
    expect(t.multiplicadorManoObra).toBe(MULTIPLICADOR_MANO_OBRA)
  })

  test('con otro mueble cargado copia el suyo: nadie hace una cocina en dos maderas', () => {
    const anterior: MuebleGuardado = {
      ...base(),
      acabadoInterior: 'a-blanco',
      acabadoExterior: 'a-roble',
      cierreSuavePuertas: true,
      llevaZocalo: true,
      alturaZocalo: 10,
      multiplicadorManoObra: 3,
    }
    const t = terminacionesPorDefecto([anterior], ACABADOS)
    expect(t.acabadoExterior).toBe('a-roble')
    expect(t.cierreSuavePuertas).toBe(true)
    expect(t.alturaZocalo).toBe(10)
    expect(t.multiplicadorManoObra).toBe(3)
  })
})

describe('muebleDelFormulario', () => {
  test('sin arquetipo no toca nada', () => {
    const sinTocar = base()
    expect(muebleDelFormulario(sinTocar, FORMULARIO_VACIO, nuevoIdDePrueba())).toBe(sinTocar)
  })

  test('un mueble normal queda con un tramo y el ancho de la pared', () => {
    const m = muebleDelFormulario(
      base(),
      form({ anchoEspacio: '270', ubicacion: 'entre_paredes' }),
      nuevoIdDePrueba(),
    )
    expect(m.tramos).toHaveLength(1)
    expect(m.tramos[0].anchoEspacio).toBe(270)
    expect(m.tramos[0].cuerpos).toEqual([])
    expect(m.tramos[0].extremoIzq).toBe('oculto')
    expect(m.tramos[0].extremoDer).toBe('oculto')
  })

  test('sin nombre queda el del arquetipo: el título del PDF no sale vacío', () => {
    const m = muebleDelFormulario(base(), form({ nombre: '   ' }), nuevoIdDePrueba())
    expect(m.nombre).toBe('Bajo mesada')
  })

  test('los dos brazos crean los dos tramos, con el esquinero en el primero', () => {
    const m = muebleDelFormulario(
      base(),
      form({ ubicacion: 'esquina', brazoA: '128', brazoB: '84' }),
      nuevoIdDePrueba(),
    )
    expect(m.tramos.map((t) => t.anchoEspacio)).toEqual([128, 28])
    expect(m.tramos[0].cuerpos.map((c) => c.tipo)).toEqual(['esquinero'])
    expect(m.tramos[1].cuerpos).toEqual([])
  })

  test('con un brazo sin escribir todavía no crea nada', () => {
    // El estado de tránsito de alguien tipeando. Antes de la 3.6 hacía falta
    // además tocar "Crear la esquina"; ese botón se fue, así que lo único que
    // separa "no hay esquina" de "hay esquina" son los dos brazos.
    const m = muebleDelFormulario(
      base(),
      form({ ubicacion: 'esquina', brazoA: '128', brazoB: '' }),
      nuevoIdDePrueba(),
    )
    expect(m.tramos).toHaveLength(1)
    expect(m.tramos[0].cuerpos).toEqual([])
  })

  test('una esquina que no entra no crea los tramos', () => {
    const m = muebleDelFormulario(
      base(),
      form({ ubicacion: 'esquina', brazoA: '40', brazoB: '84' }),
      nuevoIdDePrueba(),
    )
    expect(m.tramos).toHaveLength(1)
  })

  test('guardar dos veces no crea dos esquineros', () => {
    const datos = form({
      ubicacion: 'esquina',
      brazoA: '128',
      brazoB: '84',
    })
    const ids = nuevoIdDePrueba()
    const primera = muebleDelFormulario(base(), datos, ids)
    const segunda = muebleDelFormulario(primera, datos, ids)
    expect(segunda.tramos[0].cuerpos).toHaveLength(1)
    expect(segunda.tramos[0].cuerpos[0].id).toBe(primera.tramos[0].cuerpos[0].id)
  })

  test('cambiar la profundidad mueve el ancho del esquinero y el segundo tramo', () => {
    const datos = form({
      ubicacion: 'esquina',
      brazoA: '128',
      brazoB: '84',
    })
    const ids = nuevoIdDePrueba()
    const primera = muebleDelFormulario(base(), datos, ids)
    const segunda = muebleDelFormulario(primera, { ...datos, profundidad: '60' }, ids)
    expect(segunda.tramos[0].cuerpos[0].ancho).toBe(60)
    expect(segunda.tramos[1].anchoEspacio).toBe(24)
  })

  // ───────────────────────────────────────────────────────────────────────────
  // Salir de esquina la deshace · el defecto que la 3.4 encontró y no arregló
  // ───────────────────────────────────────────────────────────────────────────

  test('salir de esquina saca el segundo tramo y el cuerpo del rincón', () => {
    const ids = nuevoIdDePrueba()
    const enEsquina = muebleDelFormulario(
      base(),
      form({ ubicacion: 'esquina', brazoA: '128', brazoB: '84' }),
      ids,
    )
    expect(enEsquina.tramos).toHaveLength(2)

    const salido = muebleDelFormulario(
      enEsquina,
      form({ ubicacion: 'contra_pared', ladoPared: 'izquierda', anchoEspacio: '270' }),
      ids,
    )

    expect(salido.tramos).toHaveLength(1)
    expect(salido.tramos[0].cuerpos).toEqual([])
    expect(salido.tramos[0].anchoEspacio).toBe(270)
  })

  test('los extremos del tramo que queda salen del mapa, no de un valor fijo', () => {
    // Antes de la 3.5 quedaban los dos en `visible`, que es la opción cara, y
    // además se le pisaban al segundo tramo, del que esta pantalla no sabe nada.
    const ids = nuevoIdDePrueba()
    const enEsquina = muebleDelFormulario(
      base(),
      form({ ubicacion: 'esquina', brazoA: '128', brazoB: '84' }),
      ids,
    )
    const salido = muebleDelFormulario(
      enEsquina,
      form({ ubicacion: 'entre_paredes', anchoEspacio: '270' }),
      ids,
    )

    expect(salido.tramos[0].extremoIzq).toBe('oculto')
    expect(salido.tramos[0].extremoDer).toBe('oculto')
    expect(extremosDe('entre_paredes')).toStrictEqual({ izq: 'oculto', der: 'oculto' })
  })

  test('lo que Fernando cargó en la primera pared se queda: solo se va el rincón', () => {
    const ids = nuevoIdDePrueba()
    const enEsquina = muebleDelFormulario(
      base(),
      form({ ubicacion: 'esquina', brazoA: '128', brazoB: '84' }),
      ids,
    )
    // La pantalla 4 agrega una sección al lado del rincón.
    const conCuerpo: MuebleGuardado = {
      ...enEsquina,
      tramos: [
        {
          ...enEsquina.tramos[0],
          cuerpos: [...enEsquina.tramos[0].cuerpos, cuerpoPorDefecto('mio', 'puertas', 72)],
          uniones: ['doble'],
        },
        enEsquina.tramos[1],
      ],
    }

    const salido = muebleDelFormulario(conCuerpo, form({ ubicacion: 'suelto' }), ids)

    expect(salido.tramos[0].cuerpos.map((c) => c.id)).toStrictEqual(['mio'])
    // Y las uniones quedan cuadradas: un cuerpo, ninguna unión.
    expect(salido.tramos[0].uniones).toStrictEqual([])
  })

  test('el aviso cuenta solo lo que cargó Fernando, no el rincón', () => {
    const ids = nuevoIdDePrueba()
    const enEsquina = muebleDelFormulario(
      base(),
      form({ ubicacion: 'esquina', brazoA: '128', brazoB: '84' }),
      ids,
    )
    // Recién creada: el rincón está, pero el segundo tramo está vacío.
    expect(cuerposQueSePierdenAlSalirDeEsquina(enEsquina)).toBe(0)

    const conDos: MuebleGuardado = {
      ...enEsquina,
      tramos: [
        enEsquina.tramos[0],
        {
          ...enEsquina.tramos[1],
          cuerpos: [cuerpoPorDefecto('x', 'puertas', 28), cuerpoPorDefecto('y', 'puertas', 28)],
          uniones: ['doble'],
        },
      ],
    }
    expect(cuerposQueSePierdenAlSalirDeEsquina(conDos)).toBe(2)
    expect(cuerposQueSePierdenAlSalirDeEsquina(null)).toBe(0)
    expect(cuerposQueSePierdenAlSalirDeEsquina(base())).toBe(0)
  })

  test('quitarEsquinero deja las uniones cuadradas', () => {
    const tramo = {
      anchoEspacio: 128,
      cuerpos: [cuerpoPorDefecto('e', 'esquinero', 56), cuerpoPorDefecto('a', 'puertas', 72)],
      uniones: ['doble' as const],
      extremoIzq: 'oculto' as const,
      extremoDer: 'visible' as const,
      profundidad: 56,
    }
    const sin = quitarEsquinero(tramo)
    expect(sin.cuerpos.map((c) => c.id)).toStrictEqual(['a'])
    expect(sin.uniones).toStrictEqual([])
    // Sin esquinero devuelve el mismo tramo, sin copiarlo.
    expect(quitarEsquinero(sin)).toBe(sin)
  })

  test('borrar un brazo no le borra el ancho de pared al tramo de la esquina', () => {
    // Apareció mirando la pantalla en el navegador. Con la esquina creada,
    // borrar un dígito del brazo deja `esquinaDelFormulario` en null por un
    // rato, y por ahí se colaba el ancho del espacio —vacío, porque en la
    // esquina ese campo ni se muestra— encima de los 128 del tramo 1.
    const datos = form({
      ubicacion: 'esquina',
      brazoA: '128',
      brazoB: '84',
    })
    const ids = nuevoIdDePrueba()
    const conEsquina = muebleDelFormulario(base(), datos, ids)
    const aMedioBorrar = muebleDelFormulario(conEsquina, { ...datos, brazoA: '' }, ids)

    expect(aMedioBorrar.tramos.map((t) => t.anchoEspacio)).toEqual([128, 28])
    expect(aMedioBorrar.tramos[0].cuerpos.map((c) => c.tipo)).toEqual(['esquinero'])
  })

  test('un ancho del espacio vacío no pisa el que ya estaba guardado', () => {
    const conAncho = muebleDelFormulario(base(), form({ anchoEspacio: '270' }), nuevoIdDePrueba())
    const vacio = muebleDelFormulario(conAncho, form({ anchoEspacio: '' }), nuevoIdDePrueba())
    expect(vacio.tramos[0].anchoEspacio).toBe(270)
  })

  test('volver a esta pantalla no borra los cuerpos que cargó la pantalla 4', () => {
    const conCuerpos: MuebleGuardado = {
      ...base(),
      tramos: [
        {
          anchoEspacio: 270,
          cuerpos: [cuerpoPorDefecto('c-viejo', 'puertas', 120)],
          uniones: [],
          extremoIzq: 'visible',
          extremoDer: 'visible',
          profundidad: 56,
        },
      ],
    }
    const m = muebleDelFormulario(conCuerpos, form({ anchoEspacio: '300' }), nuevoIdDePrueba())
    expect(m.tramos[0].cuerpos.map((c) => c.id)).toEqual(['c-viejo'])
    expect(m.tramos[0].anchoEspacio).toBe(300)
  })

  test('el esquinero entra adelante de los cuerpos que ya había, con su unión', () => {
    const conCuerpos: MuebleGuardado = {
      ...base(),
      tramos: [
        {
          anchoEspacio: 128,
          cuerpos: [cuerpoPorDefecto('c-viejo', 'puertas', 60)],
          uniones: [],
          extremoIzq: 'visible',
          extremoDer: 'visible',
          profundidad: 56,
        },
      ],
    }
    const m = muebleDelFormulario(
      conCuerpos,
      form({ ubicacion: 'esquina', brazoA: '128', brazoB: '84' }),
      nuevoIdDePrueba(),
    )
    expect(m.tramos[0].cuerpos.map((c) => c.tipo)).toEqual(['esquinero', 'puertas'])
    // uniones = cuerpos - 1, o el motor avisa uniones_descuadradas.
    expect(m.tramos[0].uniones).toHaveLength(m.tramos[0].cuerpos.length - 1)
  })

  // ───────────────────────────────────────────────────────────────────────────
  // orientacionEsquina · hito 5, para la vista 3D
  // ───────────────────────────────────────────────────────────────────────────

  test('entrar en esquina guarda la orientación elegida', () => {
    const m = muebleDelFormulario(
      base(),
      form({ ubicacion: 'esquina', brazoA: '128', brazoB: '84', orientacionEsquina: 'izquierda' }),
      nuevoIdDePrueba(),
    )
    expect(m.orientacionEsquina).toBe('izquierda')
  })

  test('sin tocarla, la orientación por defecto es "derecha"', () => {
    const m = muebleDelFormulario(
      base(),
      form({ ubicacion: 'esquina', brazoA: '128', brazoB: '84' }),
      nuevoIdDePrueba(),
    )
    expect(m.orientacionEsquina).toBe('derecha')
  })

  test('salir de esquina borra la orientación: fuera de esquina no significa nada', () => {
    const ids = nuevoIdDePrueba()
    const enEsquina = muebleDelFormulario(
      base(),
      form({ ubicacion: 'esquina', brazoA: '128', brazoB: '84', orientacionEsquina: 'izquierda' }),
      ids,
    )
    const salido = muebleDelFormulario(enEsquina, form({ ubicacion: 'suelto' }), ids)
    expect(salido.orientacionEsquina).toBeUndefined()
  })

  test('fuera de esquina, la orientación del formulario no se guarda', () => {
    const m = muebleDelFormulario(
      base(),
      form({ ubicacion: 'entre_paredes', anchoEspacio: '270', orientacionEsquina: 'izquierda' }),
      nuevoIdDePrueba(),
    )
    expect(m.orientacionEsquina).toBeUndefined()
  })
})

describe('el formulario de un mueble ya guardado', () => {
  test('vuelve con las medidas y el ancho de la pared', () => {
    const m = muebleDelFormulario(
      base(),
      form({ anchoEspacio: '270', nombre: 'Bajo mesada de la cocina' }),
      nuevoIdDePrueba(),
    )
    expect(formularioDe(m)).toMatchObject({
      arquetipo: 'bajo_mesada',
      nombre: 'Bajo mesada de la cocina',
      alto: '74',
      profundidad: '56',
      anchoEspacio: '270',
    })
  })

  test('una esquina guardada vuelve con los dos brazos, no con los dos anchos', () => {
    const m = muebleDelFormulario(
      base(),
      form({ ubicacion: 'esquina', brazoA: '128', brazoB: '84' }),
      nuevoIdDePrueba(),
    )
    // El segundo tramo guarda 28, y el brazo B es 84: hay que devolverle la
    // profundidad que la esquina se comió. Es la cuenta de descripcionMueble
    // vista al revés.
    expect(formularioDe(m)).toMatchObject({
      ubicacion: 'esquina',
      brazoA: '128',
      brazoB: '84',
    })
  })

  test('la esquina no llena el campo del ancho del espacio con el brazo A', () => {
    // Ese campo es el ancho de UNA pared, y en la esquina hay dos. Dejarlo con
    // los 128 del brazo A hacía que, al cambiar de ubicación, el mueble se
    // quedara con un ancho que nadie escribió.
    const m = muebleDelFormulario(
      base(),
      form({ ubicacion: 'esquina', brazoA: '128', brazoB: '84' }),
      nuevoIdDePrueba(),
    )
    expect(formularioDe(m).anchoEspacio).toBe('')
  })

  test('sin mueble es el formulario vacío', () => {
    expect(formularioDe(null)).toEqual(FORMULARIO_VACIO)
    expect(hayArquetipo(FORMULARIO_VACIO)).toBe(false)
  })

  test('una esquina guardada vuelve con la orientación que se eligió', () => {
    const m = muebleDelFormulario(
      base(),
      form({ ubicacion: 'esquina', brazoA: '128', brazoB: '84', orientacionEsquina: 'izquierda' }),
      nuevoIdDePrueba(),
    )
    expect(formularioDe(m).orientacionEsquina).toBe('izquierda')
  })

  test('una esquina de antes de este campo vuelve en "derecha"', () => {
    const m = muebleDelFormulario(
      base(),
      form({ ubicacion: 'esquina', brazoA: '128', brazoB: '84' }),
      nuevoIdDePrueba(),
    )
    // Simula un mueble guardado antes de que orientacionEsquina existiera.
    const sinCampo = { ...m, orientacionEsquina: undefined }
    expect(formularioDe(sinCampo).orientacionEsquina).toBe('derecha')
  })
})

describe('las dos profundidades de la esquina', () => {
  const dosProf = { brazoA: 128, brazoB: 84, profundidad: 56, profundidadBrazo2: 60 }

  test('el rincón ciego mide, sobre cada pared, la profundidad de la otra', () => {
    expect(anchosDeEsquina(dosProf).restoTramo1).toBe(68)
    expect(anchosDeEsquina(dosProf).tramo2).toBe(28)
    expect(brazosQueNoEntran({ ...dosProf, brazoA: 60 })).toEqual(['a'])
    expect(brazosQueNoEntran({ ...dosProf, brazoA: 61 })).toEqual([])
    expect(brazosQueNoEntran({ ...dosProf, brazoB: 56 })).toEqual(['b'])
  })

  test('cada tramo se lleva la suya', () => {
    expect(tramosDeEsquina(dosProf, 'e').map((t) => t.profundidad)).toEqual([56, 60])
  })

  test('el formulario la lee, y vacía o en cero es "la misma"', () => {
    expect(
      esquinaDelFormulario(form({ brazoA: '128', brazoB: '84', profundidadBrazo2: '60' })),
    ).toEqual(dosProf)
    expect(
      esquinaDelFormulario(form({ brazoA: '128', brazoB: '84', profundidadBrazo2: '0' })),
    ).toEqual(QTH)
  })

  test('se guarda en el mueble y en el segundo tramo, y se limpia al salir de esquina', () => {
    const ids = nuevoIdDePrueba()
    const m = muebleDelFormulario(
      base(),
      form({ ubicacion: 'esquina', brazoA: '128', brazoB: '84', profundidadBrazo2: '60' }),
      ids,
    )
    expect(m.profundidadBrazo2).toBe(60)
    expect(m.tramos.map((t) => t.profundidad)).toEqual([56, 60])
    expect(formularioDe(m).profundidadBrazo2).toBe('60')

    const salido = muebleDelFormulario(m, form({ ubicacion: 'suelto' }), ids)
    expect(salido.profundidadBrazo2).toBeUndefined()
    expect(salido.tramos[0].profundidad).toBe(56)
  })

  test('sin cargarla, el segundo tramo tiene la del mueble y el campo vuelve vacío', () => {
    const m = muebleDelFormulario(
      base(),
      form({ ubicacion: 'esquina', brazoA: '128', brazoB: '84' }),
      nuevoIdDePrueba(),
    )
    expect(m.profundidadBrazo2).toBeUndefined()
    expect(m.tramos.map((t) => t.profundidad)).toEqual([56, 56])
    expect(formularioDe(m).profundidadBrazo2).toBe('')
  })

  test('un mueble normal también guarda la profundidad en su tramo', () => {
    const m = muebleDelFormulario(
      base(),
      form({ anchoEspacio: '270', ubicacion: 'entre_paredes' }),
      nuevoIdDePrueba(),
    )
    expect(m.tramos[0].profundidad).toBe(56)
  })
})

describe('mismosCampos', () => {
  test('el muebleId no cuenta como cambio: si contara, el guardado se cicla', () => {
    const a = { ...form(), muebleId: null }
    const b = { ...form(), muebleId: 'm1' }
    expect(mismosCampos(a, b)).toBe(true)
  })

  test('una medida distinta sí cuenta', () => {
    expect(mismosCampos(form(), form({ alto: '80' }))).toBe(false)
  })

  test('un brazo distinto sí cuenta', () => {
    expect(mismosCampos(form(), form({ brazoB: '90' }))).toBe(false)
  })
})
