import { describe, expect, test } from 'vitest'
import { profundidadDelTramo } from './conversion.ts'

// aMuebleDelMotor, exteriorEsRevestido y codigoRevestidaDe se ejercitan hoy
// a traves de los tests de cuerpos/logica.test.ts y resumen/logica.test.ts,
// que son quienes los usan. La geometria de la L para la vista 3D vive en
// superpuestas/planta.ts, con sus propios tests.

describe('profundidadDelTramo', () => {
  test('el primer tramo tiene la del mueble', () => {
    expect(profundidadDelTramo({ profundidad: 56 }, 0)).toBe(56)
    expect(profundidadDelTramo({ profundidad: 56, profundidadBrazo2: 60 }, 0)).toBe(56)
  })

  test('el segundo tiene la de la pared 2 si esta cargada, y si no la del mueble', () => {
    expect(profundidadDelTramo({ profundidad: 56, profundidadBrazo2: 60 }, 1)).toBe(60)
    expect(profundidadDelTramo({ profundidad: 56 }, 1)).toBe(56)
  })

  test('un cero guardado no es una profundidad: cae en la del mueble', () => {
    // Es lo que mostraba "Profundidad pared 1: 0 cm" en la pantalla 4 cuando
    // se leia de `tramo.profundidad`, que los muebles viejos tienen en cero.
    expect(profundidadDelTramo({ profundidad: 56, profundidadBrazo2: 0 }, 1)).toBe(56)
  })
})
