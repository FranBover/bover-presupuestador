// @vitest-environment jsdom
import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, test } from 'vitest'
import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { db, nuevoId } from '../../datos/db.ts'
import {
  crearCliente,
  crearPresupuesto,
  guardarPresupuesto,
  obtenerPresupuesto,
} from '../../datos/repositorios.ts'
import { sembrar } from '../../datos/semillas.ts'
import type { MuebleGuardado, TramoGuardado } from '../../datos/tipos.ts'
import { cuerpoPorDefecto } from '../../motor/motor.ts'
import { patrones } from '../../rutas/rutas'
import { limpiarBase, montarRuta } from '../../pruebas/montar.tsx'
import { cargarCuerpos } from './cargador.ts'
import { Cuerpos } from './Cuerpos.tsx'

/**
 * Lo que estos tests cubren y los puros no: que agregar y editar muevan el
 * total de verdad —o sea que el motor este enchufado a la barra—, que la esquina
 * se vea como dos barras, y que la hoja abra y cierre con el parametro.
 */
const rutas = [
  { path: patrones.cuerpos, element: <Cuerpos />, loader: cargarCuerpos },
  { path: patrones.muebleNuevo, element: <p>pantalla de mueble</p> },
  { path: patrones.terminaciones, element: <p>pantalla de terminaciones</p> },
  { path: patrones.inicio, element: <p>pantalla de inicio</p> },
]

const PROFUNDIDAD = 56

function tramo(anchoEspacio: number, cuerpos: TramoGuardado['cuerpos'] = []): TramoGuardado {
  return {
    anchoEspacio,
    cuerpos,
    uniones: Array<'doble'>(Math.max(0, cuerpos.length - 1)).fill('doble'),
    extremoIzq: 'oculto',
    extremoDer: 'visible',
  }
}

function unMueble(tramos: TramoGuardado[]): MuebleGuardado {
  return {
    id: 'm1',
    nombre: 'Bajo mesada',
    arquetipo: 'bajo_mesada',
    alto: 74,
    profundidad: PROFUNDIDAD,
    tramos,
    acabadoInterior: 'blanco-liso',
    acabadoExterior: 'blanco-liso',
    cierreSuavePuertas: false,
    cierreSuaveCajones: false,
    llevaManijas: true,
    llevaZocalo: false,
    multiplicadorManoObra: 2.5,
  }
}

/** Un presupuesto con el mueble puesto, listo para abrir la pantalla. */
async function conMueble(tramos: TramoGuardado[]) {
  const acabados = await db.acabados.toArray()
  const blanco = acabados.find((a) => a.esBlanco) ?? acabados[0]
  const cliente = await crearCliente(db, { nombre: 'QTH SRL', tipo: 'empresa' })
  const p = await crearPresupuesto(db, cliente.id)
  const mueble = {
    ...unMueble(tramos),
    acabadoInterior: blanco.id,
    acabadoExterior: blanco.id,
  }
  const { presupuesto } = await guardarPresupuesto(db, { ...p, muebles: [mueble] })
  return presupuesto
}

async function montar(idPresupuesto: string) {
  const montado = await montarRuta(rutas, `/presupuesto/${idPresupuesto}/mueble/m1/cuerpos`)
  await screen.findByRole('heading', { name: 'Secciones' })
  return montado
}

/** El total que se lee en la barra, como numero. */
function totalEnLaBarra(): number {
  const texto = screen.getByText(/^\$[\d.]+$/).textContent ?? ''
  return Number(texto.replace(/[$.]/g, ''))
}

/** El mueble tal como quedo guardado. */
async function muebleGuardado(idPresupuesto: string) {
  const presupuesto = await obtenerPresupuesto(db, idPresupuesto)
  return presupuesto?.muebles[0]
}

beforeEach(async () => {
  await limpiarBase()
  await sembrar(db)
})

// ─────────────────────────────────────────────────────────────────────────────
// La barra y el contador
// ─────────────────────────────────────────────────────────────────────────────

describe('la barra y el contador', () => {
  test('una pared vacía dice cuánto entra', async () => {
    const p = await conMueble([tramo(300)])
    await montar(p.id)

    expect(screen.getByText('La pared · 300 cm de pared')).toBeInTheDocument()
    expect(screen.getByText('Todavía no cargaste nada. Entran 300 cm.')).toBeInTheDocument()
  })

  test('cada cuerpo se dibuja en proporción al ancho de la pared', async () => {
    const p = await conMueble([
      tramo(300, [cuerpoPorDefecto('a', 'puertas', 90), cuerpoPorDefecto('b', 'puertas', 60)]),
    ])
    await montar(p.id)

    // 90 de 300 es el 30 %, no el 60 % que daría contra la suma de los cuerpos.
    expect(screen.getByRole('button', { name: 'Puertas, 90 cm' })).toHaveStyle({ width: '30%' })
    expect(screen.getByRole('button', { name: 'Puertas, 60 cm' })).toHaveStyle({ width: '20%' })
    expect(screen.getByText('Ocupaste 150 de 300 cm. Quedan 150.')).toBeInTheDocument()
  })

  test('cuando se pasan, el contador lo dice con el número', async () => {
    const p = await conMueble([
      tramo(100, [cuerpoPorDefecto('a', 'puertas', 90), cuerpoPorDefecto('b', 'puertas', 30)]),
    ])
    await montar(p.id)

    expect(screen.getByText('Ocupaste 120 de 100 cm. Te pasaste 20.')).toBeInTheDocument()
  })
})

// ─────────────────────────────────────────────────────────────────────────────
// La esquina
// ─────────────────────────────────────────────────────────────────────────────

describe('un mueble en esquina', () => {
  test('muestra dos barras, con sus dos anchos de pared', async () => {
    // Los números de QTH: brazos de 128 y 84 con 56 de profundidad.
    const p = await conMueble([
      tramo(128, [cuerpoPorDefecto('e1', 'esquinero', PROFUNDIDAD)]),
      tramo(28),
    ])
    await montar(p.id)

    expect(screen.getByText('Pared 1 · 128 cm de pared')).toBeInTheDocument()
    expect(screen.getByText('Pared 2 · 28 cm de pared')).toBeInTheDocument()
    expect(
      screen.getByText('Arranca en el rincón, con la sección del rincón puesta.'),
    ).toBeInTheDocument()
    expect(
      screen.getByText('Sigue por la otra pared, del otro lado del rincón.'),
    ).toBeInTheDocument()
  })

  test('el rincón ocupa la profundidad y el contador cuenta esa', async () => {
    const p = await conMueble([
      tramo(128, [cuerpoPorDefecto('e1', 'esquinero', PROFUNDIDAD)]),
      tramo(28),
    ])
    await montar(p.id)

    expect(screen.getByRole('button', { name: 'Rincón, 56 cm' })).toBeInTheDocument()
    expect(screen.getByText('Ocupaste 56 de 128 cm. Quedan 72.')).toBeInTheDocument()
  })

  test('hay un botón de agregar por pared, y cada uno dice cuál', async () => {
    const p = await conMueble([
      tramo(128, [cuerpoPorDefecto('e1', 'esquinero', PROFUNDIDAD)]),
      tramo(28),
    ])
    await montar(p.id)

    expect(screen.getByRole('button', { name: 'Agregar en la pared 1' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Agregar en la pared 2' })).toBeInTheDocument()
  })

  test('el cuerpo del tramo corto nace de 28 y entra justo', async () => {
    const p = await conMueble([
      tramo(128, [cuerpoPorDefecto('e1', 'esquinero', PROFUNDIDAD)]),
      tramo(28),
    ])
    await montar(p.id)
    const usuario = userEvent.setup()

    await usuario.click(screen.getByRole('button', { name: 'Agregar en la pared 2' }))

    expect(await screen.findByRole('button', { name: 'Puertas, 28 cm' })).toBeInTheDocument()
    expect(screen.getByText('Ocupaste 28 de 28 cm. No queda lugar.')).toBeInTheDocument()
  })
})

// ─────────────────────────────────────────────────────────────────────────────
// Agregar, y el total en vivo
// ─────────────────────────────────────────────────────────────────────────────

describe('agregar una sección', () => {
  test('la agrega, la guarda y mueve el total', async () => {
    const p = await conMueble([tramo(300)])
    await montar(p.id)
    const usuario = userEvent.setup()

    expect(totalEnLaBarra()).toBe(0)

    await usuario.click(screen.getByRole('button', { name: 'Agregar sección' }))

    // Un cuerpo vacío ya cuesta: tiene laterales, piso, techo y fondo.
    expect(await screen.findByRole('button', { name: 'Puertas, 90 cm' })).toBeInTheDocument()
    expect(totalEnLaBarra()).toBeGreaterThan(0)

    await waitFor(async () => {
      expect((await muebleGuardado(p.id))?.tramos[0].cuerpos).toHaveLength(1)
    })
  })

  test('cada sección que se agrega vuelve a mover el total', async () => {
    const p = await conMueble([tramo(300)])
    await montar(p.id)
    const usuario = userEvent.setup()

    await usuario.click(screen.getByRole('button', { name: 'Agregar sección' }))
    const conUna = totalEnLaBarra()

    await usuario.click(screen.getByRole('button', { name: 'Agregar sección' }))
    await screen.findByText('Ocupaste 180 de 300 cm. Quedan 120.')

    expect(totalEnLaBarra()).toBeGreaterThan(conUna)
  })

  test('sin lugar se agrega igual, con el ancho mínimo, y el contador lo dice', async () => {
    const p = await conMueble([tramo(90, [cuerpoPorDefecto('a', 'puertas', 90)])])
    await montar(p.id)
    const usuario = userEvent.setup()

    await usuario.click(screen.getByRole('button', { name: 'Agregar sección' }))

    expect(await screen.findByRole('button', { name: 'Puertas, 20 cm' })).toBeInTheDocument()
    expect(screen.getByText('Ocupaste 110 de 90 cm. Te pasaste 20.')).toBeInTheDocument()
  })
})

// ─────────────────────────────────────────────────────────────────────────────
// La hoja de un cuerpo
// ─────────────────────────────────────────────────────────────────────────────

describe('tocar una sección', () => {
  test('abre la hoja, y el gesto de volver la cierra', async () => {
    const p = await conMueble([tramo(300, [cuerpoPorDefecto('a', 'puertas', 90)])])
    const { router } = await montar(p.id)
    const usuario = userEvent.setup()

    await usuario.click(screen.getByRole('button', { name: 'Puertas, 90 cm' }))

    expect(await screen.findByLabelText('Ancho (cm)')).toHaveValue('90')
    expect(router.state.location.search).toContain('cuerpo=a')

    // El gesto de volver de iOS: la hoja viaja en el parámetro, así que vuelve
    // a la misma pantalla en vez de sacarlo de ella.
    await router.navigate(-1)

    await waitFor(() => expect(screen.queryByLabelText('Ancho (cm)')).not.toBeInTheDocument())
    expect(screen.getByRole('heading', { name: 'Secciones' })).toBeInTheDocument()
  })

  test('cambiar el ancho mueve la barra, el contador y el total', async () => {
    const p = await conMueble([tramo(300, [cuerpoPorDefecto('a', 'puertas', 90)])])
    await montar(p.id)
    const usuario = userEvent.setup()
    const antes = totalEnLaBarra()

    await usuario.click(screen.getByRole('button', { name: 'Puertas, 90 cm' }))
    const campo = await screen.findByLabelText('Ancho (cm)')
    await usuario.clear(campo)
    await usuario.type(campo, '150')

    expect(await screen.findByRole('button', { name: 'Puertas, 150 cm' })).toBeInTheDocument()
    expect(screen.getByText('Ocupaste 150 de 300 cm. Quedan 150.')).toBeInTheDocument()
    expect(totalEnLaBarra()).toBeGreaterThan(antes)
  })

  test('un campo vacío no es un cero: el ancho guardado se queda', async () => {
    // El estado intermedio que los tests que saltan de un estado válido a otro
    // nunca ven, y que en la 3.3 encontró el navegador.
    const p = await conMueble([tramo(300, [cuerpoPorDefecto('a', 'puertas', 90)])])
    await montar(p.id)
    const usuario = userEvent.setup()

    await usuario.click(screen.getByRole('button', { name: 'Puertas, 90 cm' }))
    await usuario.clear(await screen.findByLabelText('Ancho (cm)'))

    expect(screen.getByLabelText('Ancho (cm)')).toHaveValue('')
    expect(screen.getByRole('button', { name: 'Puertas, 90 cm' })).toBeInTheDocument()
    expect(
      screen.getByText('Sin un número, el ancho queda en el último que escribiste.'),
    ).toBeInTheDocument()
  })

  test('borrar la sección la saca y cierra la hoja', async () => {
    const p = await conMueble([
      tramo(300, [cuerpoPorDefecto('a', 'puertas', 90), cuerpoPorDefecto('b', 'puertas', 60)]),
    ])
    await montar(p.id)
    const usuario = userEvent.setup()

    await usuario.click(screen.getByRole('button', { name: 'Puertas, 60 cm' }))
    await usuario.click(await screen.findByRole('button', { name: 'Borrar esta sección' }))

    await waitFor(() =>
      expect(screen.queryByRole('button', { name: 'Puertas, 60 cm' })).not.toBeInTheDocument(),
    )
    expect(screen.getByRole('button', { name: 'Puertas, 90 cm' })).toBeInTheDocument()
    expect(screen.queryByLabelText('Ancho (cm)')).not.toBeInTheDocument()

    await waitFor(async () => {
      expect((await muebleGuardado(p.id))?.tramos[0].cuerpos).toHaveLength(1)
    })
  })

  test('el rincón no muestra campo de ancho: lo manda la profundidad', async () => {
    const p = await conMueble([
      tramo(128, [cuerpoPorDefecto('e1', 'esquinero', PROFUNDIDAD)]),
      tramo(28),
    ])
    await montar(p.id)
    const usuario = userEvent.setup()

    await usuario.click(screen.getByRole('button', { name: 'Rincón, 56 cm' }))

    expect(await screen.findByText(/El rincón ocupa siempre lo mismo/)).toBeInTheDocument()
    expect(screen.queryByLabelText('Ancho (cm)')).not.toBeInTheDocument()
  })

  test('intentar borrar el rincón avisa y no lo borra', async () => {
    const p = await conMueble([
      tramo(128, [cuerpoPorDefecto('e1', 'esquinero', PROFUNDIDAD)]),
      tramo(28),
    ])
    await montar(p.id)
    const usuario = userEvent.setup()

    await usuario.click(screen.getByRole('button', { name: 'Rincón, 56 cm' }))
    await usuario.click(await screen.findByRole('button', { name: 'Borrar esta sección' }))

    // Dice por qué, la hoja no se cierra, y el rincón sigue ahí.
    expect(await screen.findByText(/El rincón no se saca desde acá/)).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Rincón, 56 cm' })).toBeInTheDocument()
    expect((await muebleGuardado(p.id))?.tramos[0].cuerpos).toHaveLength(1)
  })
})

// ─────────────────────────────────────────────────────────────────────────────
// La barra de abajo
// ─────────────────────────────────────────────────────────────────────────────

describe('el total en vivo', () => {
  test('un presupuesto sin secciones muestra cero y dice cómo moverlo', async () => {
    const p = await conMueble([tramo(300)])
    await montar(p.id)

    expect(screen.getByText('Total en efectivo')).toBeInTheDocument()
    expect(screen.getByText('Agregá la primera sección y el número se mueve.')).toBeInTheDocument()
  })

  test('es el total del presupuesto, no el del mueble', async () => {
    const p = await conMueble([tramo(300, [cuerpoPorDefecto('a', 'puertas', 90)])])
    // Un segundo mueble, que esta pantalla no edita pero sí cotiza.
    const otro = {
      ...unMueble([tramo(200, [cuerpoPorDefecto('z', 'puertas', 120)])]),
      id: nuevoId(),
    }
    const conDos = await guardarPresupuesto(db, { ...p, muebles: [...p.muebles, otro] })

    await montar(p.id)

    expect(totalEnLaBarra()).toBe(conDos.presupuesto.totalEfectivo)
  })

  test('el total sigue en la barra con la hoja abierta', async () => {
    // Es donde se escribe el ancho que lo mueve: si la hoja lo tapa, el número
    // desaparece justo en el momento para el que existe.
    const p = await conMueble([tramo(300, [cuerpoPorDefecto('a', 'puertas', 90)])])
    await montar(p.id)
    const usuario = userEvent.setup()

    await usuario.click(screen.getByRole('button', { name: 'Puertas, 90 cm' }))
    await screen.findByLabelText('Ancho (cm)')

    expect(screen.getByText('Total en efectivo')).toBeVisible()
    expect(totalEnLaBarra()).toBeGreaterThan(0)
  })
})
