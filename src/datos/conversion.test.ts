import { describe, expect, test } from 'vitest'
import { anguloDelSegundoTramo } from './conversion.ts'

// aMuebleDelMotor, exteriorEsRevestido y codigoRevestidaDe se ejercitan hoy
// a traves de los tests de cuerpos/logica.test.ts y resumen/logica.test.ts,
// que son quienes los usan. Este archivo arranca con lo nuevo del hito 5.

describe('anguloDelSegundoTramo', () => {
  test('las dos orientaciones giran a lados opuestos', () => {
    const izquierda = anguloDelSegundoTramo('izquierda')
    const derecha = anguloDelSegundoTramo('derecha')
    expect(izquierda).toBeCloseTo(-Math.PI / 2)
    expect(derecha).toBeCloseTo(Math.PI / 2)
    expect(izquierda).toBeCloseTo(-derecha)
  })

  test('sin orientación elegida, gira "derecha" — el default de la pantalla 3', () => {
    expect(anguloDelSegundoTramo(undefined)).toBeCloseTo(Math.PI / 2)
  })
})
