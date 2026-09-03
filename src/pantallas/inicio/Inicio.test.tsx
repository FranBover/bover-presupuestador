// @vitest-environment jsdom
import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, test } from 'vitest'
import { cleanup, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { db } from '../../datos/db.ts'
import { ajustarPorcentaje, guardarVersion, listaVigente } from '../../datos/listasPrecios.ts'
import { crearCliente, crearPresupuesto, guardarPresupuesto } from '../../datos/repositorios.ts'
import type { MuebleGuardado } from '../../datos/tipos.ts'
import { cuerpoPorDefecto } from '../../motor/motor.ts'
import { sembrar } from '../../datos/semillas.ts'
import { patrones } from '../../rutas/rutas'
import { limpiarBase, montarRuta } from '../../pruebas/montar.tsx'
import { Inicio } from './Inicio.tsx'
import { cargarInicio } from './cargador.ts'
import { formatearPesos } from '../../formato.ts'
import { hoyISO } from '../precios/logica.ts'

/** La lista de presupuestos. */
const listaDePresupuestos = () => screen.queryByRole('list', { name: 'Presupuestos' })
const filas = () =>
  within(screen.getByRole('list', { name: 'Presupuestos' })).getAllByRole('listitem')

// Lo que estos tests cubren y los puros no: que lo que se arma se vea, que el
// boton este donde tiene que estar, y que tocarlo haga algo. Es la mitad de los
// defectos de la 2.3 que la funcion pura no podia atrapar.

const rutas = [
  { path: patrones.inicio, element: <Inicio />, loader: cargarInicio },
  // Destinos. Vacios a proposito: son otras tareas.
  { path: patrones.cliente, element: <p>pantalla de cliente</p> },
  { path: patrones.muebleNuevo, element: <p>pantalla de mueble</p> },
  { path: patrones.resumen, element: <p>pantalla de resumen</p> },
  { path: patrones.precios, element: <p>pantalla de precios</p> },
]

const montar = () => montarRuta(rutas, '/')

async function conCliente(nombre: string, fecha: string, extra = {}) {
  const cliente = await crearCliente(db, { nombre, tipo: 'particular' })
  return crearPresupuesto(db, cliente.id, { fecha, ...extra })
}

/**
 * Un mueble cualquiera, con el primer acabado de la semilla. Lo que importa acá
 * no es qué mueble es, sino que el presupuesto tenga uno: sin muebles la fila
 * lleva a otro lado y el borrador sin cliente se descarta solo.
 */
async function unMueble(): Promise<MuebleGuardado> {
  const acabados = await db.acabados.toArray()
  const blanco = acabados.find((a) => a.esBlanco) ?? acabados[0]
  return {
    id: 'm1',
    nombre: 'Bajo mesada',
    arquetipo: 'bajo_mesada',
    alto: 74,
    profundidad: 56,
    tramos: [
      {
        anchoEspacio: 200,
        cuerpos: [{ ...cuerpoPorDefecto('c1', 'puertas', 120) }],
        uniones: [],
        extremoIzq: 'visible',
        extremoDer: 'visible',
        profundidad: 56,
      },
    ],
    acabadoInterior: blanco.id,
    acabadoExterior: blanco.id,
    cierreSuavePuertas: false,
    cierreSuaveCajones: false,
    llevaManijas: true,
    llevaZocalo: false,
    multiplicadorManoObra: 2.5,
  }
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
    await crearPresupuesto(db, null, { fecha: '2026-08-21', muebles: [await unMueble()] })
    await montar()

    expect(await screen.findByText('Falta el cliente')).toBeInTheDocument()
    expect(filas().length).toBe(1)
  })

  test('al buscar queda afuera, pero la pantalla dice cuántos', async () => {
    await sembrar(db)
    await conCliente('Milla Norma', '2026-08-20')
    await crearPresupuesto(db, null, { fecha: '2026-08-21', muebles: [await unMueble()] })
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

  test('un borrador cuyos precios se movieron dice de cuánto a cuánto', async () => {
    await sembrar(db)
    const p = await conCliente('Milla Norma', '2026-08-20')
    const { presupuesto: guardado } = await guardarPresupuesto(db, {
      ...p,
      muebles: [await unMueble()],
    })
    expect(guardado.totalEfectivo).toBeGreaterThan(0)

    // El aumento recalcula el borrador ahí mismo y deja el total de antes.
    await ajustarPorcentaje(db, 15)
    const recalculado = await db.presupuestos.get(p.id)

    await montar()

    const antes = `$${formatearPesos(guardado.totalEfectivo)}`
    const ahora = `$${formatearPesos(recalculado?.totalEfectivo ?? 0)}`
    expect(
      await screen.findByText(`Los precios cambiaron · de ${antes} a ${ahora}`),
    ).toBeInTheDocument()
  })

  test('sin diferencia no dice nada: una versión que no mueve el número no avisa', async () => {
    await sembrar(db)
    const p = await conCliente('Milla Norma', '2026-08-20')
    await guardarPresupuesto(db, { ...p, muebles: [await unMueble()] })

    // Una versión nueva con los mismos precios.
    const v = await listaVigente(db)
    if (!v) throw new Error('sin lista')
    await guardarVersion(db, v.items, 'Otra versión')

    await montar()

    expect(await screen.findByText('Milla Norma')).toBeInTheDocument()
    expect(screen.queryByText(/Los precios cambiaron/)).not.toBeInTheDocument()
  })

  test('un presupuesto recién creado dice que no tiene muebles', async () => {
    await sembrar(db)
    await conCliente('Milla Norma', '2026-08-20')
    await montar()

    expect(await screen.findByText('Sin muebles')).toBeInTheDocument()
  })

  // ───────────────────────────────────────────────────────────────────────────
  // El borrador vacío se descarta solo
  // ───────────────────────────────────────────────────────────────────────────

  test('un borrador sin cliente y sin muebles se descarta al volver a la lista', async () => {
    await sembrar(db)
    await crearPresupuesto(db, null, { fecha: '2026-08-21' })
    expect(await db.presupuestos.count()).toBe(1)

    await montar()

    // No queda en la base ni en la pantalla: no había nada adentro.
    expect(await screen.findByText('Empezá tu primer presupuesto')).toBeInTheDocument()
    expect(await db.presupuestos.count()).toBe(0)
  })

  test('con cliente, o con muebles, no se descarta', async () => {
    await sembrar(db)
    await conCliente('Milla Norma', '2026-08-20')
    await crearPresupuesto(db, null, { fecha: '2026-08-21', muebles: [await unMueble()] })

    await montar()

    expect(await screen.findByText('Milla Norma')).toBeInTheDocument()
    expect(filas().length).toBe(2)
    expect(await db.presupuestos.count()).toBe(2)
  })

  test('uno vacío que ya no es borrador no se toca', async () => {
    await sembrar(db)
    const p = await conCliente('Milla Norma', '2026-08-20')
    await db.presupuestos.update(p.id, { clienteId: null, estado: 'rechazado' })

    await montar()

    expect(await screen.findByText('Rechazado')).toBeInTheDocument()
    expect(await db.presupuestos.count()).toBe(1)
  })

  // ───────────────────────────────────────────────────────────────────────────
  // El que no se puede calcular
  // ───────────────────────────────────────────────────────────────────────────

  /** Un borrador con un acabado que apunta a un precio que la lista no tiene. */
  async function borradorQueNoSePuedeCalcular() {
    const roto = {
      id: 'acabado-roto',
      nombre: 'Acabado sin precio',
      colorHex: '#3C1808',
      codigoPrecio: 'no_esta_en_la_lista',
      esBlanco: false,
      confianzaPrecio: 'pendiente',
      origen: 'test',
    } as const
    await db.acabados.add({ ...roto })

    const mueble = await unMueble()
    const p = await conCliente('Milla Norma', '2026-08-20')
    await db.presupuestos.put({
      ...p,
      muebles: [{ ...mueble, acabadoExterior: roto.id }],
      totalEfectivo: 999000,
    })
    // El aumento intenta recalcularlo, no puede, y deja el motivo escrito.
    await ajustarPorcentaje(db, 15)
    return p
  }

  test('la fila dice que no se puede calcular, y con más peso que el precio movido', async () => {
    await sembrar(db)
    await borradorQueNoSePuedeCalcular()

    await montar()

    expect(await screen.findByText('No se puede calcular.')).toBeInTheDocument()
    expect(screen.getByText('Falta cargar un precio en la lista')).toBeInTheDocument()
    // El aviso de precios movidos queda tapado: los dos hablan del total y este
    // dice que el número no sirve.
    expect(screen.queryByText(/Los precios cambiaron/)).not.toBeInTheDocument()
  })

  test('tocarla lleva a precios, que es donde se arregla', async () => {
    await sembrar(db)
    await borradorQueNoSePuedeCalcular()
    await montar()

    await userEvent.setup().click(await screen.findByText('No se puede calcular.'))
    expect(await screen.findByText('pantalla de precios')).toBeInTheDocument()
  })

  // ───────────────────────────────────────────────────────────────────────────
  // Tocar una fila lleva a donde quedó
  // ───────────────────────────────────────────────────────────────────────────

  test('sin cliente lleva a la pantalla de cliente', async () => {
    await sembrar(db)
    await crearPresupuesto(db, null, { fecha: '2026-08-21', muebles: [await unMueble()] })
    await montar()

    await userEvent.setup().click(await screen.findByText('Falta el cliente'))
    expect(await screen.findByText('pantalla de cliente')).toBeInTheDocument()
  })

  test('con cliente y sin muebles lleva a la pantalla de mueble', async () => {
    await sembrar(db)
    await conCliente('Milla Norma', '2026-08-20')
    await montar()

    await userEvent.setup().click(await screen.findByText('Milla Norma'))
    expect(await screen.findByText('pantalla de mueble')).toBeInTheDocument()
  })

  test('con muebles lleva al resumen', async () => {
    await sembrar(db)
    await conCliente('Milla Norma', '2026-08-20', { muebles: [await unMueble()] })
    await montar()

    await userEvent.setup().click(await screen.findByText('Milla Norma'))
    expect(await screen.findByText('pantalla de resumen')).toBeInTheDocument()
  })

  test('uno que ya no es borrador va siempre al resumen, aunque le falte algo', async () => {
    await sembrar(db)
    const p = await conCliente('Milla Norma', '2026-08-20')
    await db.presupuestos.update(p.id, { estado: 'aceptado' })
    await montar()

    await userEvent.setup().click(await screen.findByText('Milla Norma'))
    expect(await screen.findByText('pantalla de resumen')).toBeInTheDocument()
  })

  // ───────────────────────────────────────────────────────────────────────────
  // El botón permanente a precios (hito 5) — DECISIONES-TECNICAS §7: antes
  // solo se llegaba desde el aviso de lista vieja, que con la lista al día
  // no aparece.
  // ───────────────────────────────────────────────────────────────────────────

  test('el botón de configuración de precios está con la base vacía', async () => {
    await montar()

    expect(screen.getByRole('link', { name: 'Configuración de precios' })).toBeInTheDocument()
  })

  test('sigue estando con una lista al día, que no tiene aviso', async () => {
    await sembrar(db)
    const v1 = await listaVigente(db)
    if (!v1) throw new Error('sin lista')
    await guardarVersion(db, v1.items, 'Actualizada hoy', hoyISO())
    await conCliente('Milla Norma', '2026-08-20')
    await montar()

    expect(await screen.findByText('Milla Norma')).toBeInTheDocument()
    expect(screen.queryByText(/Los precios tienen/)).not.toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Configuración de precios' })).toBeInTheDocument()
  })

  test('lleva a la pantalla de precios', async () => {
    await sembrar(db)
    await montar()

    await userEvent.setup().click(screen.getByRole('link', { name: 'Configuración de precios' }))
    expect(await screen.findByText('pantalla de precios')).toBeInTheDocument()
  })

  test('la version del build se ve, con lista y sin lista', async () => {
    // Es la unica forma de saber, desde el telefono, si un service worker viejo
    // esta sirviendo un build de hace meses. No mira el hash: eso cambia en cada
    // commit. Mira que la linea este y que el texto haya entrado de verdad.
    await sembrar(db)
    await montar()
    // findBy y no getBy: montarRuta vuelve en cuanto termina el loader, que es
    // un tick antes de que React pinte. Con getBy pasa o no segun el humor de
    // la maquina, y el archivo entero es mas lento que este test solo.
    expect((await screen.findByText(/^Versión .+/)).textContent).not.toBe('Versión ')

    cleanup()
    await conCliente('Milla Norma', '2026-08-20')
    await montar()
    expect(await screen.findByText(/^Versión .+/)).toBeInTheDocument()
  })
})
