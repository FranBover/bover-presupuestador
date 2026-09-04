import { describe, expect, test } from 'vitest'
import { ARQUETIPOS } from './logica.ts'
import {
  avisoDeEsquina,
  explicacionDePreset,
  nombreDeUbicacion,
  resumenDeEsquina,
  resumenDeExtremos,
  selloDePreset,
  UBICACIONES,
} from './textos.ts'

// La unidad pura es la frase, no el numero: DECISIONES-TECNICAS 0. Todo lo que
// lleva una cantidad adentro se testea entero.

const QTH = { brazoA: 128, brazoB: 84, profundidad: 56 }

describe('el aviso de la esquina que no entra', () => {
  test('con la esquina de QTH no hay nada que avisar', () => {
    expect(avisoDeEsquina(QTH)).toBeNull()
  })

  test('sin esquina cargada tampoco', () => {
    expect(avisoDeEsquina(null)).toBeNull()
  })

  test('dice cuál brazo es y con qué número, no un mensaje genérico', () => {
    expect(avisoDeEsquina({ brazoA: 40, brazoB: 84, profundidad: 56 })).toBe(
      'El brazo A mide 40 cm y no alcanza. El rincón ciego ocupa los 56 cm de profundidad, así que cada brazo tiene que medir más de 56.',
    )
  })

  test('el otro brazo se nombra B', () => {
    expect(avisoDeEsquina({ brazoA: 128, brazoB: 30, profundidad: 56 })).toBe(
      'El brazo B mide 30 cm y no alcanza. El rincón ciego ocupa los 56 cm de profundidad, así que cada brazo tiene que medir más de 56.',
    )
  })

  test('con los dos cortos los nombra a los dos', () => {
    expect(avisoDeEsquina({ brazoA: 30, brazoB: 40, profundidad: 56 })).toBe(
      'Los dos brazos, de 30 y 40 cm, son demasiado cortos. El rincón ciego ocupa los 56 cm de profundidad, así que cada brazo tiene que medir más de 56.',
    )
  })

  test('con dos profundidades distintas dice cuánto mide el rincón ciego sobre cada pared', () => {
    // El rincon ciego mide, sobre cada pared, la profundidad de la OTRA.
    expect(avisoDeEsquina({ brazoA: 40, brazoB: 84, profundidad: 56, profundidadBrazo2: 60 })).toBe(
      'El brazo A mide 40 cm y no alcanza. El rincón ciego mide 60 sobre la pared 1 y 56 sobre la pared 2, así que el brazo A tiene que medir más de 60 y el B más de 56.',
    )
  })

  test('el brazo igual a la profundidad también avisa', () => {
    expect(avisoDeEsquina({ brazoA: 56, brazoB: 84, profundidad: 56 })).toContain('El brazo A')
  })
})

describe('el resumen de lo que se va a crear', () => {
  const lineas = resumenDeEsquina(QTH)

  test('son tres frases', () => {
    expect(lineas).toHaveLength(3)
  })

  test('la primera dice la pared 1 y lo que queda después del rincón, con su puerta sugerida', () => {
    // 56 del rincon ciego mas la puerta sugerida de 45.
    expect(lineas[0]).toBe(
      'Pared 1 · 128 cm desde el rincón. El rincón ocupa 101 y quedan 27 para el resto.',
    )
  })

  test('la segunda dice la pared 2, donde la puerta sugerida se acota a lo que entra', () => {
    // 56 del rincon ciego mas los 28 que quedan: la puerta se acoto a 28.
    expect(lineas[1]).toBe('Pared 2 · 84 cm desde el rincón. El rincón ocupa 84 y quedan 0.')
  })

  test('la tercera dice el largo por las paredes, 156, y por qué', () => {
    expect(lineas[2]).toBe(
      'De punta a punta mide 156 cm por las paredes, con la esquina contada una sola vez.',
    )
  })
})

describe('el resumen de los extremos', () => {
  test('dice los dos lados en castellano, no el nombre del campo', () => {
    expect(resumenDeExtremos('oculto', 'visible')).toBe(
      'Lado izquierdo contra la pared, lado derecho a la vista. Se cambia tocando el extremo en la pantalla siguiente.',
    )
  })

  test('los dos ocultos', () => {
    expect(resumenDeExtremos('oculto', 'oculto')).toContain('Lado izquierdo contra la pared')
    expect(resumenDeExtremos('oculto', 'oculto')).toContain('lado derecho contra la pared')
  })
})

describe('los nombres de las cuatro ubicaciones', () => {
  test('están las cuatro y ninguna vacía', () => {
    expect(Object.keys(UBICACIONES)).toEqual(['entre_paredes', 'contra_pared', 'suelto', 'esquina'])
    for (const clave of Object.keys(UBICACIONES)) {
      expect(nombreDeUbicacion(clave as keyof typeof UBICACIONES).length).toBeGreaterThan(0)
    }
  })
})

describe('el sello de los presets', () => {
  test('los tres estados tienen palabra y explicación', () => {
    for (const confianza of ['confirmado', 'inferido', 'pendiente'] as const) {
      expect(selloDePreset(confianza).length).toBeGreaterThan(0)
      expect(explicacionDePreset(confianza).length).toBeGreaterThan(0)
    }
  })

  test('el de los confirmados no promete que no se puedan cambiar', () => {
    // Los presets son sugerencias, no reglas: el texto no puede sonar a regla.
    expect(explicacionDePreset('confirmado')).toContain('cambiar')
  })

  test('cada arquetipo tiene un sello que se corresponde con su confianza', () => {
    for (const preset of ARQUETIPOS) {
      expect(selloDePreset(preset.confianza).length).toBeGreaterThan(0)
    }
  })
})
