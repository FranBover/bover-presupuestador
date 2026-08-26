// @vitest-environment jsdom
import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, test } from 'vitest'
import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { db } from '../../datos/db.ts'
import { guardarVersion, listaVigente } from '../../datos/listasPrecios.ts'
import { crearCliente, crearPresupuesto, guardarPresupuesto } from '../../datos/repositorios.ts'
import { sembrar } from '../../datos/semillas.ts'
import { patrones } from '../../rutas/rutas'
import { limpiarBase, montarRuta } from '../../pruebas/montar.tsx'
import { Inicio } from './Inicio.tsx'
import { cargarInicio } from './cargador.ts'
import { hoyISO } from '../precios/logica.ts'

/**
 * La lista de presupuestos, acotada.
 *
 * La navegacion de andamiaje del hito 0 tambien renderiza <li>, asi que una
 * consulta suelta por listitem levanta los suyos. Se borra en la ultima tarea
 * del hito 3 y entonces esto se puede simplificar.
 */
const listaDePresupuestos = () => screen.queryByRole('list', { name: 'Presupuestos' })
const filas = () =>
  within(screen.getByRole('list', { name: 'Presupuestos' })).getAllByRole('listitem')

// Lo que estos tests cubren y los puros no: que lo que se arma se vea, que el
// boton este donde tiene que estar, y que tocarlo haga algo. Es la mitad de los
// defectos de la 2.3 que la funcion pura no podia atrapar.

const rutas = [
  { path: patrones.inicio, element: <Inicio />, loader: cargarInicio },
  // Destino del boton. Vacia a proposito: la pantalla 2 es otra tarea.
  { path: patrones.cliente, element: <p>pantalla de cliente</p> },
  { path: patrones.precios, element: <p>pantalla de precios</p> },
]

const montar = () => montarRuta(rutas, '/')

async function conCliente(nombre: string, fecha: string, extra = {}) {
  const cliente = await crearCliente(db, { nombre, tipo: 'particular' })
  return crearPresupuesto(db, cliente.id, { fecha, ...extra })
}

describe('pantalla 1 · Inicio', () => {
  beforeEach(async () => {
    await limpiarBase()
  })

  test('con la base vacía se ve el estado vacío y no la lista', async () => {
    await montar()

    expect(await screen.findByText('Empezá tu primer presupuesto')).toBeInTheDocument()
    expect(screen.getByText(/Seguí dibujando en el cuaderno/)).toBeInTheDocument()
    // Sin lista no hay buscador ni filas.
    expect(screen.queryByLabelText('Buscar por nombre de cliente')).not.toBeInTheDocument()
    expect(listaDePresupuestos()).not.toBeInTheDocument()
  })

  test('con presupuestos se ve la lista y desaparece el estado vacío', async () => {
    await sembrar(db)
    await conCliente('Milla Norma', '2026-08-20')
    await conCliente('QTH SRL', '2026-08-21')

    await montar()

    expect(await screen.findByText('QTH SRL')).toBeInTheDocument()
    expect(screen.getByText('Milla Norma')).toBeInTheDocument()
    expect(screen.queryByText('Empezá tu primer presupuesto')).not.toBeInTheDocument()
    // Del más nuevo al más viejo.
    const orden = filas()
    expect(orden[0]).toHaveTextContent('QTH SRL')
    expect(orden[1]).toHaveTextContent('Milla Norma')
  })

  test('el botón está siempre, y con lista está una sola vez', async () => {
    await sembrar(db)
    await conCliente('Milla Norma', '2026-08-20')
    await montar()

    // Con lista, el botón vive en la barra: uno solo, no dos.
    expect(await screen.findByText('Milla Norma')).toBeInTheDocument()
    expect(screen.getAllByRole('button', { name: 'Nuevo presupuesto' }).length).toBe(1)
  })

  test('buscar filtra, sin tildes y sin importar mayúsculas', async () => {
    await sembrar(db)
    await conCliente('Milla Norma', '2026-08-20')
    await conCliente('José Peña', '2026-08-21')
    await montar()

    const buscador = await screen.findByLabelText('Buscar por nombre de cliente')
    const usuario = userEvent.setup()

    // Por el medio del nombre.
    await usuario.type(buscador, 'norma')
    expect(screen.getByText('Milla Norma')).toBeInTheDocument()
    expect(screen.queryByText('José Peña')).not.toBeInTheDocument()

    // Sin tildes y en mayúsculas.
    await usuario.clear(buscador)
    await usuario.type(buscador, 'PENA')
    expect(screen.getByText('José Peña')).toBeInTheDocument()
    expect(screen.queryByText('Milla Norma')).not.toBeInTheDocument()

    // Sin resultados lo dice.
    await usuario.clear(buscador)
    await usuario.type(buscador, 'zzz')
    expect(screen.getByText('Ningún cliente se llama "zzz".')).toBeInTheDocument()
  })

  test('un presupuesto sin cliente se muestra y no se esconde', async () => {
    await sembrar(db)
    await crearPresupuesto(db, null, { fecha: '2026-08-21' })
    await montar()

    expect(await screen.findByText('Falta el cliente')).toBeInTheDocument()
    expect(filas().length).toBe(1)
  })

  test('al buscar queda afuera, pero la pantalla dice cuántos', async () => {
    await sembrar(db)
    await conCliente('Milla Norma', '2026-08-20')
    await crearPresupuesto(db, null, { fecha: '2026-08-21' })
    await montar()

    const buscador = await screen.findByLabelText('Buscar por nombre de cliente')
    await userEvent.setup().type(buscador, 'milla')

    expect(screen.queryByText('Falta el cliente')).not.toBeInTheDocument()
    expect(
      screen.getByText('1 presupuesto sin cliente no entra en la búsqueda.'),
    ).toBeInTheDocument()
  })

  test('tocar nuevo presupuesto crea uno y navega a la pantalla de cliente', async () => {
    await sembrar(db)
    await montar()

    expect(await screen.findByText('Empezá tu primer presupuesto')).toBeInTheDocument()
    expect(await db.presupuestos.count()).toBe(0)

    await userEvent.setup().click(screen.getByRole('button', { name: 'Nuevo presupuesto' }))

    // Se creó de verdad: borrador, sin cliente, con la lista vigente.
    await waitFor(async () => expect(await db.presupuestos.count()).toBe(1))
    const creado = (await db.presupuestos.toArray())[0]
    expect(creado.estado).toBe('borrador')
    expect(creado.clienteId).toBe(null)
    expect(creado.listaPreciosId).toBe((await listaVigente(db))?.id)

    // Y navegó.
    expect(await screen.findByText('pantalla de cliente')).toBeInTheDocument()
  })

  test('el aviso de precios viejos aparece con la semilla del cuaderno', async () => {
    await sembrar(db)
    await montar()

    // La semilla es de 2025-06-01, así que son más de 450 días.
    const aviso = await screen.findByText(/Los precios tienen \d+ días\./)
    expect(aviso).toBeInTheDocument()
    expect(screen.getByText('Actualizalos antes de cotizar')).toBeInTheDocument()
  })

  test('no aparece con una lista de hoy', async () => {
    await sembrar(db)
    const v1 = await listaVigente(db)
    if (!v1) throw new Error('sin lista')
    await guardarVersion(db, v1.items, 'Actualizada hoy', hoyISO())

    await montar()

    expect(await screen.findByText('Empezá tu primer presupuesto')).toBeInTheDocument()
    expect(screen.queryByText(/Los precios tienen/)).not.toBeInTheDocument()
  })

  test('el aviso lleva a la pantalla de precios', async () => {
    await sembrar(db)
    await montar()

    await userEvent.setup().click(await screen.findByText(/Los precios tienen \d+ días\./))
    expect(await screen.findByText('pantalla de precios')).toBeInTheDocument()
  })

  test('un borrador con precios viejos lo dice en la fila', async () => {
    await sembrar(db)
    const p = await conCliente('Milla Norma', '2026-08-20')
    await guardarPresupuesto(db, p)

    // Aparece una versión nueva de la lista: el borrador queda atrás.
    const v = await listaVigente(db)
    if (!v) throw new Error('sin lista')
    await guardarVersion(db, v.items, 'Otra versión')

    await montar()

    expect(await screen.findByText(/Los precios cambiaron/)).toBeInTheDocument()
  })

  test('un presupuesto recién creado dice que no tiene muebles', async () => {
    await sembrar(db)
    await conCliente('Milla Norma', '2026-08-20')
    await montar()

    expect(await screen.findByText('Sin muebles')).toBeInTheDocument()
  })
})
