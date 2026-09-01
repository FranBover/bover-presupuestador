import { describe, expect, test } from 'vitest'
import { ALTURA_ZOCALO } from '../../motor/motor.ts'
import type { Acabado, ItemPrecio, MuebleGuardado } from '../../datos/tipos.ts'
import {
  alEscribirAlturaZocalo,
  conAcabado,
  conCierreSuaveCajones,
  conCierreSuavePuertas,
  conManijas,
  conTipoManija,
  conZocalo,
  textoDeAlturaZocalo,
  tienePrecio,
} from './logica.ts'

function unMueble(extra: Partial<MuebleGuardado> = {}): MuebleGuardado {
  return {
    id: 'm1',
    nombre: 'Bajo mesada',
    arquetipo: 'bajo_mesada',
    alto: 74,
    profundidad: 56,
    tramos: [],
    acabadoInterior: 'blanco',
    acabadoExterior: 'blanco',
    cierreSuavePuertas: false,
    cierreSuaveCajones: false,
    llevaManijas: true,
    llevaZocalo: false,
    multiplicadorManoObra: 2.5,
    ...extra,
  }
}

function unAcabado(extra: Partial<Acabado> = {}): Acabado {
  return {
    id: 'a1',
    nombre: 'Roble dakar',
    colorHex: '#A87F4E',
    codigoPrecio: 'placa_revestida_a',
    esBlanco: false,
    confianzaPrecio: 'inferido',
    origen: 'Prototipo 3D',
    ...extra,
  }
}

function unItem(codigo: string): ItemPrecio {
  return {
    codigo,
    descripcion: codigo,
    unidad: 'placa',
    categoria: 'placas',
    precio: 1000,
    actualizadoEn: '2025-06-01',
    confianza: 'inferido',
    origen: 'test',
  }
}

describe('tienePrecio', () => {
  test('true cuando el codigoPrecio del acabado esta en la lista', () => {
    const items = { placa_revestida_a: unItem('placa_revestida_a') }
    expect(tienePrecio(unAcabado({ codigoPrecio: 'placa_revestida_a' }), items)).toBe(true)
  })

  test('false cuando el codigoPrecio no esta en la lista', () => {
    const items = { placa_blanca: unItem('placa_blanca') }
    expect(tienePrecio(unAcabado({ codigoPrecio: 'placa_gama_z' }), items)).toBe(false)
  })
})

describe('los setters de los seis campos', () => {
  test('conAcabado cambia solo el campo pedido', () => {
    const m = unMueble()
    const conInterior = conAcabado(m, 'acabadoInterior', 'roble')
    expect(conInterior.acabadoInterior).toBe('roble')
    expect(conInterior.acabadoExterior).toBe('blanco')

    const conExterior = conAcabado(m, 'acabadoExterior', 'nogal')
    expect(conExterior.acabadoExterior).toBe('nogal')
    expect(conExterior.acabadoInterior).toBe('blanco')
  })

  test('cierre suave de puertas y de cajones son independientes', () => {
    const m = unMueble()
    expect(conCierreSuavePuertas(m, true).cierreSuaveCajones).toBe(false)
    expect(conCierreSuaveCajones(m, true).cierreSuavePuertas).toBe(false)
  })

  test('apagar las manijas no borra el tipo que ya estaba escrito', () => {
    const m = conTipoManija(unMueble(), 'Barral metálica')
    const apagadas = conManijas(m, false)
    expect(apagadas.llevaManijas).toBe(false)
    expect(apagadas.tipoManija).toBe('Barral metálica')
  })
})

describe('el zócalo', () => {
  test('prenderlo sin altura previa lo deja en ALTURA_ZOCALO', () => {
    const m = conZocalo(unMueble(), true)
    expect(m.llevaZocalo).toBe(true)
    expect(m.alturaZocalo).toBe(ALTURA_ZOCALO)
  })

  test('prenderlo con una altura ya puesta la respeta', () => {
    const m = conZocalo(unMueble({ alturaZocalo: 15 }), true)
    expect(m.alturaZocalo).toBe(15)
  })

  test('apagarlo no borra la altura: si lo vuelve a prender, la encuentra', () => {
    const apagado = conZocalo(unMueble({ llevaZocalo: true, alturaZocalo: 15 }), false)
    expect(apagado.llevaZocalo).toBe(false)
    expect(apagado.alturaZocalo).toBe(15)
  })

  test('escribir un número válido lo aplica', () => {
    const { mueble } = alEscribirAlturaZocalo(
      unMueble({ llevaZocalo: true, alturaZocalo: 10 }),
      '15',
    )
    expect(mueble.alturaZocalo).toBe(15)
  })

  test('un campo vacío no toca el número guardado: es un tipeo a medio borrar, no un cero', () => {
    const { mueble, escrito } = alEscribirAlturaZocalo(
      unMueble({ llevaZocalo: true, alturaZocalo: 10 }),
      '',
    )
    expect(mueble.alturaZocalo).toBe(10)
    expect(escrito.texto).toBe('')
  })

  test('textoDeAlturaZocalo prioriza lo tipeado sobre lo guardado', () => {
    const m = unMueble({ llevaZocalo: true, alturaZocalo: 10 })
    expect(textoDeAlturaZocalo(m, { texto: '1' })).toBe('1')
    expect(textoDeAlturaZocalo(m, null)).toBe('10')
  })

  test('sin altura guardada, el texto por defecto es ALTURA_ZOCALO', () => {
    expect(textoDeAlturaZocalo(unMueble(), null)).toBe(String(ALTURA_ZOCALO))
  })
})
