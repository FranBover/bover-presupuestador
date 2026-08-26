// @vitest-environment jsdom
import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, test } from 'vitest'
import { screen } from '@testing-library/react'
import { Precios } from '../pantallas/precios/Precios.tsx'
import { cargarPrecios } from '../pantallas/precios/cargador.ts'
import { limpiarBase, montarRuta } from './montar.tsx'

// Este archivo existe para probar el montaje, no la pantalla.
//
// La libreria de componentes entra en la tarea 3.1 y lo primero que tiene que
// demostrar es que puede montar lo dificil: una pantalla con loader de React
// Router leyendo IndexedDB, todo dentro de jsdom. Si esto anda, la pantalla 4
// del hito 3 se puede testear.

describe('el montaje de una pantalla con loader y base', () => {
  beforeEach(async () => {
    await limpiarBase()
  })

  test('monta la pantalla de precios, con su loader y su siembra', async () => {
    await montarRuta(
      [{ path: '/precios', element: <Precios />, loader: cargarPrecios }],
      '/precios',
    )

    // El loader siembra la base y la pantalla pinta la lista.
    expect(await screen.findByRole('heading', { name: 'Precios' })).toBeInTheDocument()
    // El nombre aparece dos veces, en la lista y en la ficha del acabado que
    // apunta a ese item: se consulta por el campo, que es unico.
    expect(screen.getByLabelText('Precio de Placa MDF blanca 18mm 183x275')).toBeInTheDocument()
    expect(screen.getByText(/Versión 1/)).toBeInTheDocument()
    expect(screen.getByText('Placas')).toBeInTheDocument()
  })

  test('los campos de precio son de tipo texto con teclado numerico', async () => {
    await montarRuta(
      [{ path: '/precios', element: <Precios />, loader: cargarPrecios }],
      '/precios',
    )

    const campo = await screen.findByLabelText('Precio de Placa MDF blanca 18mm 183x275')
    // inputMode y no type="number": en iOS el number trae rarezas con la coma y
    // el punto. Esto no se podia comprobar sin montar el componente.
    expect(campo).toHaveAttribute('inputmode', 'numeric')
    expect(campo).not.toHaveAttribute('type', 'number')
    // Y fuera del foco se ve formateado.
    expect(campo).toHaveValue('93.000')
  })
})
