import { describe, expect, test } from 'vitest'
import {
  avisoDeFalla,
  avisoDeListaVieja,
  avisoDeSinClienteEnLaBusqueda,
  NOMBRE_DE_ESTADO,
  nombreEnLaFila,
  PANTALLA_VACIA,
  preciosMovidos,
  resultadoVacio,
  SIN_CLIENTE,
  totalEnLaFila,
} from './textos.ts'

// Texto entero, no pedazos, y con el caso de uno en toda frase que lleve
// cantidad. Es la regla de DECISIONES-TECNICAS 0.

describe('el aviso de precios viejos', () => {
  test('no aparece mientras la lista está al día', () => {
    expect(avisoDeListaVieja(0)).toBe(null)
    expect(avisoDeListaVieja(29)).toBe(null)
    // Justo en el corte tampoco: son 30 días, no 30 o más.
    expect(avisoDeListaVieja(30)).toBe(null)
  })

  test('aparece al día 31 y dice cuántos días son', () => {
    expect(avisoDeListaVieja(31)).toStrictEqual({
      titulo: 'Los precios tienen 31 días.',
      accion: 'Actualizalos antes de cotizar',
    })
  })

  test('con la semilla del cuaderno dice el número entero, no "más de 30"', () => {
    // Es lo que hace el aviso eficaz: 451 dicho en la cara.
    expect(avisoDeListaVieja(451)?.titulo).toBe('Los precios tienen 451 días.')
  })

  test('el singular no puede darse hoy, pero la frase está bien igual', () => {
    // Con el corte en 30 nunca se llega a 1, pero mañana el corte puede ser
    // otro y la frase no puede depender de eso.
    expect(avisoDeListaVieja(1)).toBe(null)
  })
})

describe('la fila', () => {
  test('sin cliente dice qué falta, no "sin cliente"', () => {
    expect(nombreEnLaFila(null)).toBe(SIN_CLIENTE)
    expect(nombreEnLaFila(null)).toBe('Falta el cliente')
    expect(nombreEnLaFila('Milla Norma')).toBe('Milla Norma')
  })

  test('el total sale formateado, y sin muebles lo dice', () => {
    expect(totalEnLaFila(1370050)).toBe('$1.370.050')
    expect(totalEnLaFila(1)).toBe('$1')
    // Un presupuesto recién creado no tiene muebles: "$0" sería confuso.
    expect(totalEnLaFila(0)).toBe('Sin muebles')
  })

  test('los cuatro estados tienen palabra, no solo color', () => {
    expect(NOMBRE_DE_ESTADO).toStrictEqual({
      borrador: 'Borrador',
      enviado: 'Enviado',
      aceptado: 'Aceptado',
      rechazado: 'Rechazado',
    })
  })
})

describe('el buscador', () => {
  test('dice cuántos sin cliente quedaron afuera, con el caso de uno', () => {
    expect(avisoDeSinClienteEnLaBusqueda(1)).toBe(
      '1 presupuesto sin cliente no entra en la búsqueda.',
    )
    expect(avisoDeSinClienteEnLaBusqueda(3)).toBe(
      '3 presupuestos sin cliente no entran en la búsqueda.',
    )
    // Sin ninguno, no hay aviso.
    expect(avisoDeSinClienteEnLaBusqueda(0)).toBe(null)
  })

  test('sin resultados repite lo que se buscó', () => {
    expect(resultadoVacio('zzz')).toBe('Ningún cliente se llama "zzz".')
  })
})

describe('la pantalla vacía', () => {
  test('no dice "no hay presupuestos": dice qué hacer', () => {
    expect(PANTALLA_VACIA.titulo).toBe('Empezá tu primer presupuesto')
    expect(PANTALLA_VACIA.titulo.toLowerCase()).not.toContain('no hay')
  })

  test('dice que el cuaderno sigue estando, que es la estrategia de adopción', () => {
    // ESPECIFICACION 10: los primeros meses dibuja como siempre y ADEMAS carga
    // acá. Esta pantalla es el único lugar donde eso se puede decir sin que
    // moleste después, porque desaparece con el primer presupuesto.
    expect(PANTALLA_VACIA.cuerpo).toContain('cuaderno')
    expect(PANTALLA_VACIA.cuerpo).toBe(
      'Seguí dibujando en el cuaderno como siempre. Cargá acá lo mismo y compará: si no te cierra, el cuaderno sigue estando.',
    )
  })
})

describe('el aviso de que los precios se movieron', () => {
  test('dice de cuánto a cuánto, con los dos números formateados', () => {
    expect(preciosMovidos(208300, 239545)).toBe('Los precios cambiaron · de $208.300 a $239.545')
  })

  test('también sirve para cuando bajaron', () => {
    expect(preciosMovidos(239545, 208300)).toBe('Los precios cambiaron · de $239.545 a $208.300')
  })

  test('sin total anterior no hay nada que decir', () => {
    expect(preciosMovidos(undefined, 208300)).toBe(null)
  })

  test('un cambio que no movió el número tampoco es una noticia', () => {
    // Es el caso del borrador sin muebles: cero antes y cero ahora. Un aviso
    // que dice "de $0 a $0" es ruido.
    expect(preciosMovidos(208300, 208300)).toBe(null)
    expect(preciosMovidos(0, 0)).toBe(null)
  })
})

describe('el aviso de que no se puede calcular', () => {
  const falla = (motivo: 'falta_precio' | 'otro') => ({
    motivo,
    detalle: 'lo que sea',
    ocurrioEn: '2026-08-26T10:00:00.000Z',
  })

  test('dice que el total no sirve, no cuál fue el error', () => {
    // Lo que Fernando necesita saber es que no puede confiar en ese número.
    expect(avisoDeFalla(falla('falta_precio'))).toStrictEqual({
      titulo: 'No se puede calcular.',
      accion: 'Falta cargar un precio en la lista',
    })
  })

  test('cuando no hay nada que arreglar, no promete una pantalla', () => {
    expect(avisoDeFalla(falla('otro'))).toStrictEqual({
      titulo: 'No se puede calcular.',
      accion: 'El total es el de la última vez que se pudo',
    })
  })

  test('sin falla no hay aviso', () => {
    expect(avisoDeFalla(undefined)).toBe(null)
  })
})
