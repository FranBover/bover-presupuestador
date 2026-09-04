// @vitest-environment jsdom
import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, test, vi } from 'vitest'
import { screen, waitFor, within } from '@testing-library/react'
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
import { contarLaterales, cuerpoPorDefecto } from '../../motor/motor.ts'
import { patrones } from '../../rutas/rutas'
import { limpiarBase, montarRuta } from '../../pruebas/montar.tsx'
import { cargarCuerpos } from './cargador.ts'
import { Cuerpos } from './Cuerpos.tsx'

// Desde la Mision 2 el 3D es el fondo permanente de la pantalla: se monta en
// todos los tests de este archivo, no solo en el que antes abria "Ver en 3D".
// jsdom no tiene WebGL, asi que `Escena3D` real revienta al crear el
// renderer — el mismo motivo por el que antes esta pantalla no lo tocaba en
// absoluto. Se reemplaza por un stub inerte: lo que estos tests cubren es la
// pantalla de Secciones, no la escena 3D.
vi.mock('../../superpuestas/Escena3D.tsx', () => ({ default: () => null }))

/**
 * Lo que estos tests cubren y los puros no: que agregar y editar muevan el
 * total de verdad —o sea que el motor este enchufado a la barra—, que la esquina
 * se vea como dos barras, y que la hoja abra y cierre con el parametro.
 */
const rutas = [
  { path: patrones.cuerpos, element: <Cuerpos />, loader: cargarCuerpos },
  { path: patrones.muebleNuevo, element: <p>pantalla de mueble</p> },
  { path: patrones.inicio, element: <p>pantalla de inicio</p> },
  { path: patrones.resumen, element: <p>pantalla de resumen</p> },
]

const PROFUNDIDAD = 56

function tramo(anchoEspacio: number, cuerpos: TramoGuardado['cuerpos'] = []): TramoGuardado {
  return {
    anchoEspacio,
    cuerpos,
    uniones: Array<'doble'>(Math.max(0, cuerpos.length - 1)).fill('doble'),
    extremoIzq: 'oculto',
    extremoDer: 'visible',
    profundidad: PROFUNDIDAD,
  }
}

/**
 * El rincón como lo deja la pantalla 3 con los números de QTH: la puerta de
 * la pared 1 sugerida (45) y la de la pared 2 acotada a los 28 que quedan de
 * esa pared después del rincón ciego. Ocupa 101 de la pared 1 y 84 de la 2.
 */
function rincon(): TramoGuardado['cuerpos'][number] {
  return { ...cuerpoPorDefecto('e1', 'esquinero', PROFUNDIDAD), anchoPuertaEsquinero2: 28 }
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

/**
 * El total que se lee en la barra, como numero.
 *
 * Se busca DENTRO de la franja del total: desde la 3.5 las hojas de opciones
 * tambien muestran precios, y un `$1.234` suelto ya no identifica al total.
 */
function totalEnLaBarra(): number {
  const franja = screen.getByText('Total en efectivo').parentElement
  if (!franja) throw new Error('no esta la franja del total')
  const texto = within(franja).getByText(/^\$[\d.]+$/).textContent ?? ''
  return Number(texto.replace(/[$.]/g, ''))
}

/** Lo que hay dentro de una hoja abierta, por su titulo. */
const enLaHoja = (titulo: string) => within(screen.getByRole('dialog', { name: titulo }))

/** La lista de la pared. */
const laLista = () => screen.getByRole('list', { name: 'De punta a punta' })

/** La tarjeta destacada del rincón, Mision L: abre la misma hoja que antes. */
const laTarjetaDelRincon = () => screen.getByRole('button', { name: /^Editar el rincón\./ })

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
    const p = await conMueble([tramo(128, [rincon()]), tramo(56)])
    await montar(p.id)

    expect(screen.getByText('Pared 1 · 128 cm de pared')).toBeInTheDocument()
    expect(screen.getByText('Pared 2 · 56 cm de pared')).toBeInTheDocument()
    expect(
      screen.getByText('Arranca donde termina el rincón, que se configura arriba.'),
    ).toBeInTheDocument()
    expect(
      screen.getByText('Sigue por la otra pared, del otro lado del rincón.'),
    ).toBeInTheDocument()
  })

  test('el rincón se separa en su propia tarjeta, con las dos profundidades', async () => {
    const p = await conMueble([tramo(128, [rincon()]), tramo(56)])
    await montar(p.id)

    expect(
      screen.getByRole('button', {
        name: 'Editar el rincón. Profundidad pared 1: 56 cm · Profundidad pared 2: 56 cm.',
      }),
    ).toBeInTheDocument()
    // Ya no es un bloque más de la Pared 1: se extrajo a su propia tarjeta.
    expect(screen.queryByRole('button', { name: 'Rincón, 56 cm' })).not.toBeInTheDocument()
  })

  test('la pared 1 descuenta lo que el rincón ya ocupó', async () => {
    const p = await conMueble([tramo(128, [rincon()]), tramo(56)])
    await montar(p.id)

    // 128 de pared menos los 101 que ya ocupa el rincón —56 del rincón ciego
    // más la puerta de 45—: quedan 27 para llenar acá, que es lo que informa
    // el contador de la Pared 1.
    expect(screen.getByText('Todavía no cargaste nada. Entran 27 cm.')).toBeInTheDocument()
    // Y la pared 2 descuenta la puerta del rincón de ese lado: 56 − 28.
    expect(screen.getByText('Todavía no cargaste nada. Entran 28 cm.')).toBeInTheDocument()
    // La tarjeta lo dice con los mismos números.
    expect(
      screen.getByText('Ocupa 101 cm de la pared 1 y 84 de la pared 2. Puertas de 45 y 28 cm.'),
    ).toBeInTheDocument()
  })

  test('un mueble en esquina guardado antes de Mision L no rompe: cae en la profundidad del mueble', async () => {
    // `Tramo.profundidad` es un campo nuevo. Los registros guardados antes de
    // esa tarea no lo tienen -queda undefined en la fila real, aunque el tipo
    // diga `number`- y esto encontró probar la pantalla en el navegador, no
    // un test: sin resguardo, la tarjeta del rincón mostraba "NaN cm".
    const sinProfundidadPropia = (t: TramoGuardado): TramoGuardado => {
      const copia: Partial<TramoGuardado> = { ...t }
      delete copia.profundidad
      return copia as TramoGuardado
    }
    const p = await conMueble([
      sinProfundidadPropia(tramo(128, [rincon()])),
      sinProfundidadPropia(tramo(56)),
    ])
    await montar(p.id)

    expect(
      screen.getByRole('button', {
        name: 'Editar el rincón. Profundidad pared 1: 56 cm · Profundidad pared 2: 56 cm.',
      }),
    ).toBeInTheDocument()
    expect(screen.getByText('Todavía no cargaste nada. Entran 27 cm.')).toBeInTheDocument()
  })

  test('agregar en la pared 1 se suma al resto, después del rincón', async () => {
    const p = await conMueble([tramo(128, [rincon()]), tramo(56)])
    await montar(p.id)
    const usuario = userEvent.setup()

    await usuario.click(screen.getByRole('button', { name: 'Agregar en la pared 1' }))

    // Nace con lo que queda libre en la pared: 27, no el habitual de 90.
    expect(await screen.findByRole('button', { name: 'Puertas, 27 cm' })).toBeInTheDocument()
    expect(screen.getByText('Ocupaste 27 de 27 cm. No queda lugar.')).toBeInTheDocument()
  })

  test('hay un botón de agregar por pared, y cada uno dice cuál', async () => {
    const p = await conMueble([tramo(128, [rincon()]), tramo(56)])
    await montar(p.id)

    expect(screen.getByRole('button', { name: 'Agregar en la pared 1' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Agregar en la pared 2' })).toBeInTheDocument()
  })

  test('el cuerpo del tramo corto nace de 28 y entra justo', async () => {
    const p = await conMueble([tramo(128, [rincon()]), tramo(56)])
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
    const p = await conMueble([tramo(128, [rincon()]), tramo(56)])
    await montar(p.id)
    const usuario = userEvent.setup()

    await usuario.click(laTarjetaDelRincon())

    expect(await screen.findByText(/El rincón ocupa 101 cm de la pared 1/)).toBeInTheDocument()
    expect(screen.queryByLabelText('Ancho (cm)')).not.toBeInTheDocument()
  })

  test('intentar borrar el rincón avisa y no lo borra', async () => {
    const p = await conMueble([tramo(128, [rincon()]), tramo(56)])
    await montar(p.id)
    const usuario = userEvent.setup()

    await usuario.click(laTarjetaDelRincon())
    await usuario.click(await screen.findByRole('button', { name: 'Borrar esta sección' }))

    // Dice por qué, la hoja no se cierra, y el rincón sigue ahí.
    expect(await screen.findByText(/El rincón no se saca desde acá/)).toBeInTheDocument()
    expect(laTarjetaDelRincon()).toBeInTheDocument()
    expect((await muebleGuardado(p.id))?.tramos[0].cuerpos).toHaveLength(1)
  })
})

// ─────────────────────────────────────────────────────────────────────────────
// La barra de abajo
// ─────────────────────────────────────────────────────────────────────────────

describe('la salida de la pantalla', () => {
  test('agregar sección convive con "Volver al inicio" e "Ir al resumen"', async () => {
    // Hasta el hito 5 no había ninguna salida: Terminaciones y el resumen
    // estaban vacíos y cualquier botón hubiera llevado a una pantalla en
    // blanco. Los dos ya existen desde el hito 4, así que la trampa se
    // arregla acá — DECISIONES-TECNICAS §7.
    const p = await conMueble([tramo(300, [cuerpoPorDefecto('a', 'puertas', 90)])])
    await montar(p.id)

    expect(screen.getByRole('button', { name: 'Agregar sección' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Volver al inicio' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Ir al resumen' })).toBeInTheDocument()
  })

  test('con la cocina en L quedan los dos agregar, uno por pared', async () => {
    const p = await conMueble([tramo(128, [rincon()]), tramo(56)])
    await montar(p.id)

    expect(screen.getByRole('button', { name: 'Agregar en la pared 1' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Agregar en la pared 2' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Ir al resumen' })).toBeInTheDocument()
  })

  test('"Ir al resumen" navega al resumen', async () => {
    const p = await conMueble([tramo(300, [cuerpoPorDefecto('a', 'puertas', 90)])])
    await montar(p.id)
    const usuario = userEvent.setup()

    await usuario.click(screen.getByRole('button', { name: 'Ir al resumen' }))

    expect(await screen.findByText('pantalla de resumen')).toBeInTheDocument()
  })

  test('"Volver al inicio" navega a la lista de presupuestos', async () => {
    const p = await conMueble([tramo(300, [cuerpoPorDefecto('a', 'puertas', 90)])])
    await montar(p.id)
    const usuario = userEvent.setup()

    await usuario.click(screen.getByRole('button', { name: 'Volver al inicio' }))

    expect(await screen.findByText('pantalla de inicio')).toBeInTheDocument()
  })

  test('el modo inspección oculta los controles y los vuelve a mostrar', async () => {
    const p = await conMueble([tramo(300, [cuerpoPorDefecto('a', 'puertas', 90)])])
    await montar(p.id)
    const usuario = userEvent.setup()

    expect(screen.getByRole('heading', { name: 'Secciones' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Ir al resumen' })).toBeInTheDocument()

    await usuario.click(screen.getByRole('button', { name: 'Ocultar edición' }))

    expect(screen.queryByRole('heading', { name: 'Secciones' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Ir al resumen' })).not.toBeInTheDocument()

    await usuario.click(screen.getByRole('button', { name: 'Volver a mostrar controles' }))

    expect(screen.getByRole('heading', { name: 'Secciones' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Ir al resumen' })).toBeInTheDocument()
  })
})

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

// ─────────────────────────────────────────────────────────────────────────────
// La lista de la pared
// ─────────────────────────────────────────────────────────────────────────────

describe('la lista de la pared', () => {
  test('leída de arriba abajo es la pared', async () => {
    const p = await conMueble([
      tramo(300, [cuerpoPorDefecto('a', 'puertas', 90), cuerpoPorDefecto('b', 'puertas', 60)]),
    ])
    await montar(p.id)

    const filas = laLista().querySelectorAll('li')
    expect([...filas].map((f) => f.textContent)).toStrictEqual([
      'Punta izquierdaContra la pared',
      'Puertas90 cm',
      'Entre la 1 y la 2Dos paneles',
      'Puertas60 cm',
      'Punta derechaA la vista',
    ])
  })

  test('una sección angosta se puede abrir desde la lista', async () => {
    // El problema abierto que dejó la 3.4: 20 cm en una pared de 300 mide 26 px
    // en la barra. En la lista la fila ocupa el ancho entero.
    const p = await conMueble([
      tramo(300, [
        cuerpoPorDefecto('a', 'puertas', 280),
        cuerpoPorDefecto('angosta', 'puertas', 20),
      ]),
    ])
    await montar(p.id)
    const usuario = userEvent.setup()

    const filas = laLista().querySelectorAll('li button')
    const laAngosta = [...filas].find((b) => b.textContent === 'Puertas20 cm')
    expect(laAngosta).toBeDefined()

    await usuario.click(laAngosta!)
    expect(await screen.findByLabelText('Ancho (cm)')).toHaveValue('20')
  })

  test('un tramo vacío no dibuja la lista', async () => {
    const p = await conMueble([tramo(300)])
    await montar(p.id)
    expect(screen.queryByRole('list', { name: 'De punta a punta' })).not.toBeInTheDocument()
  })
})

// ─────────────────────────────────────────────────────────────────────────────
// Las uniones
// ─────────────────────────────────────────────────────────────────────────────

describe('la unión entre dos secciones', () => {
  const dosSecciones = () => [
    tramo(300, [cuerpoPorDefecto('a', 'puertas', 90), cuerpoPorDefecto('b', 'puertas', 90)]),
  ]

  async function abrirLaUnion(idPresupuesto: string) {
    const montado = await montar(idPresupuesto)
    const usuario = userEvent.setup()
    await usuario.click(screen.getByRole('button', { name: /Entre la 1 y la 2.*Dos paneles/ }))
    await screen.findByRole('heading', { name: 'El panel del medio' })
    return { ...montado, usuario }
  }

  test('tocarla abre la hoja, y el gesto de volver la cierra', async () => {
    const p = await conMueble(dosSecciones())
    const { router, usuario } = await abrirLaUnion(p.id)

    expect(router.state.location.search).toContain('union=0-0')
    const hoja = enLaHoja('El panel del medio')
    expect(hoja.getByRole('button', { name: /Dos paneles/ })).toBeInTheDocument()
    expect(hoja.getByRole('button', { name: /Un panel compartido/ })).toBeInTheDocument()

    await router.navigate(-1)
    await waitFor(() =>
      expect(screen.queryByRole('heading', { name: 'El panel del medio' })).not.toBeInTheDocument(),
    )
    expect(usuario).toBeDefined()
  })

  test('la línea de la barra abre la misma hoja que la fila de la lista', async () => {
    const p = await conMueble(dosSecciones())
    const { router } = await montar(p.id)
    const usuario = userEvent.setup()

    await usuario.click(screen.getByRole('button', { name: 'El panel del medio: dos paneles' }))

    expect(router.state.location.search).toContain('union=0-0')
    expect(await screen.findByRole('heading', { name: 'El panel del medio' })).toBeInTheDocument()
  })

  test('la hoja muestra el precio de cada opción y cuál está puesta', async () => {
    const p = await conMueble(dosSecciones())
    await abrirLaUnion(p.id)

    const hoja = enLaHoja('El panel del medio')
    const puesta = hoja.getByRole('button', { name: /Dos paneles/ })
    expect(puesta).toHaveAttribute('aria-pressed', 'true')
    expect(puesta).toHaveTextContent('Ahora')

    // Las dos traen un precio, sea o no distinto.
    expect(hoja.getByRole('button', { name: /Un panel compartido/ })).toHaveTextContent(/\$[\d.]+/)
  })

  test('elegir compartida baja el conteo de laterales y ocupa 1,8 cm menos', async () => {
    const p = await conMueble(dosSecciones())
    const { usuario } = await abrirLaUnion(p.id)

    await usuario.click(
      enLaHoja('El panel del medio').getByRole('button', { name: /Un panel compartido/ }),
    )

    // La hoja se cierra y la pantalla lo dice en los dos lugares.
    await waitFor(() =>
      expect(screen.queryByRole('heading', { name: 'El panel del medio' })).not.toBeInTheDocument(),
    )
    expect(screen.getByText('Ocupaste 178,2 de 300 cm. Quedan 121,8.')).toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: /Entre la 1 y la 2.*Un panel compartido/ }),
    ).toBeInTheDocument()

    await waitFor(async () => {
      const mueble = await muebleGuardado(p.id)
      expect(mueble?.tramos[0].uniones).toStrictEqual(['compartida'])
      expect(contarLaterales(mueble!.tramos[0])).toBe(3)
    })
  })

  test('elegir la que ya está puesta cierra y no cambia nada', async () => {
    const p = await conMueble(dosSecciones())
    const { usuario } = await abrirLaUnion(p.id)

    await usuario.click(enLaHoja('El panel del medio').getByRole('button', { name: /Dos paneles/ }))

    await waitFor(() =>
      expect(screen.queryByRole('heading', { name: 'El panel del medio' })).not.toBeInTheDocument(),
    )
    expect(screen.getByText('Ocupaste 180 de 300 cm. Quedan 120.')).toBeInTheDocument()
  })
})

// ─────────────────────────────────────────────────────────────────────────────
// Los extremos
// ─────────────────────────────────────────────────────────────────────────────

describe('las puntas del mueble', () => {
  const unaSeccion = () => [tramo(300, [cuerpoPorDefecto('a', 'puertas', 90)])]

  test('los tres estados se distinguen en la barra', async () => {
    const conTres: TramoGuardado = {
      ...tramo(300, [cuerpoPorDefecto('a', 'puertas', 90)]),
      extremoIzq: 'sin_lateral',
      extremoDer: 'visible',
    }
    const p = await conMueble([conTres])
    await montar(p.id)

    // Cada punta se nombra por su estado, que es lo que las distingue para
    // quien no ve el dibujo; el dibujo las distingue por relleno.
    expect(screen.getByRole('button', { name: 'Punta izquierda: sin panel' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Punta derecha: a la vista' })).toBeInTheDocument()
  })

  test('la hoja trae los tres estados con su precio', async () => {
    const p = await conMueble(unaSeccion())
    await montar(p.id)
    const usuario = userEvent.setup()

    await usuario.click(screen.getByRole('button', { name: /Punta derecha.*A la vista/ }))

    await screen.findByRole('dialog', { name: 'La punta del mueble' })
    const hoja = enLaHoja('La punta del mueble')
    for (const nombre of [/A la vista/, /Contra la pared/, /Sin panel/]) {
      expect(hoja.getByRole('button', { name: nombre })).toHaveTextContent(/\$[\d.]+/)
    }
  })

  test('elegir sin lateral saca la pieza', async () => {
    const p = await conMueble(unaSeccion())
    await montar(p.id)
    const usuario = userEvent.setup()

    await usuario.click(screen.getByRole('button', { name: /Punta derecha.*A la vista/ }))
    await screen.findByRole('dialog', { name: 'La punta del mueble' })
    await usuario.click(enLaHoja('La punta del mueble').getByRole('button', { name: /Sin panel/ }))

    await waitFor(async () => {
      const mueble = await muebleGuardado(p.id)
      expect(mueble?.tramos[0].extremoDer).toBe('sin_lateral')
      // La pieza no se genera: es el único de los tres que no consume placa.
      expect(contarLaterales(mueble!.tramos[0])).toBe(1)
    })
    expect(screen.getByRole('button', { name: /Punta derecha.*Sin panel/ })).toBeInTheDocument()
  })

  test('con el exterior blanco, la hoja explica por qué dos cuestan igual', async () => {
    // Y no lo hace pasar por redondeo: con el exterior blanco, a la vista y
    // contra la pared salen de la misma placa.
    const p = await conMueble(unaSeccion())
    await montar(p.id)
    const usuario = userEvent.setup()

    await usuario.click(screen.getByRole('button', { name: /Punta derecha.*A la vista/ }))

    expect(await screen.findByText(/Este mueble es blanco por fuera/)).toBeInTheDocument()
  })
})

// ─────────────────────────────────────────────────────────────────────────────
// Que el total se mueva, y que se note
// ─────────────────────────────────────────────────────────────────────────────

describe('el total se mueve con cada toque', () => {
  test('agregar una sección muestra cuánto se movió', async () => {
    const p = await conMueble([tramo(300)])
    await montar(p.id)
    const usuario = userEvent.setup()

    await usuario.click(screen.getByRole('button', { name: 'Agregar sección' }))

    // El chip con el movimiento, al lado del total. Sin esto el número se
    // repinta parecido en el mismo lugar y no se nota.
    expect(await screen.findByText(/^[+−]\$[\d.]+$/)).toBeInTheDocument()
    expect(totalEnLaBarra()).toBeGreaterThan(0)
  })

  test('borrar una sección lo muestra como una baja', async () => {
    const p = await conMueble([
      tramo(300, [cuerpoPorDefecto('a', 'puertas', 90), cuerpoPorDefecto('b', 'puertas', 90)]),
    ])
    await montar(p.id)
    const usuario = userEvent.setup()
    const antes = totalEnLaBarra()

    await usuario.click(screen.getAllByRole('button', { name: 'Puertas, 90 cm' })[0])
    await usuario.click(await screen.findByRole('button', { name: 'Borrar esta sección' }))

    await waitFor(() => expect(totalEnLaBarra()).toBeLessThan(antes))
    expect(screen.getByText(/^−\$[\d.]+$/)).toBeInTheDocument()
  })

  test('el total sigue visible con la hoja de la unión abierta', async () => {
    // Es contra ese número que está decidiendo: si la hoja lo tapa, la hoja
    // muestra precios contra nada.
    const p = await conMueble([
      tramo(300, [cuerpoPorDefecto('a', 'puertas', 90), cuerpoPorDefecto('b', 'puertas', 90)]),
    ])
    await montar(p.id)
    const usuario = userEvent.setup()

    await usuario.click(screen.getByRole('button', { name: /Entre la 1 y la 2.*Dos paneles/ }))
    await screen.findByRole('heading', { name: 'El panel del medio' })

    expect(screen.getByText('Total en efectivo')).toBeVisible()
    expect(totalEnLaBarra()).toBeGreaterThan(0)
  })
})

// ─────────────────────────────────────────────────────────────────────────────
// El contenido de la sección
//
// Lo que estos cubren y los puros no: que la grilla esté enchufada al motor
// —o sea que elegir un pictograma mueva el total— y que la hoja muestre lo que
// tiene que mostrar en cada estado del cuerpo que abrió.
// ─────────────────────────────────────────────────────────────────────────────

describe('la grilla de contenido', () => {
  /** Abre la hoja de la única sección de una pared de 300. */
  async function conUnaSeccion(tipo: Parameters<typeof cuerpoPorDefecto>[1] = 'puertas') {
    const p = await conMueble([tramo(300, [cuerpoPorDefecto('a', tipo, 90)])])
    await montar(p.id)
    const usuario = userEvent.setup()
    await usuario.click(screen.getByRole('button', { name: new RegExp(`^${NOMBRE[tipo]}, `) }))
    await screen.findByRole('dialog', { name: NOMBRE[tipo] })
    return { p, usuario }
  }

  const NOMBRE = {
    puertas: 'Puertas',
    cajones: 'Cajones',
    estanteria: 'Estantería',
    bajo_pileta: 'Bajo pileta',
    hueco: 'Hueco',
    esquinero: 'Rincón',
  } as const

  test('elegir un pictograma llena los valores y mueve el total', async () => {
    const { p, usuario } = await conUnaSeccion('puertas')
    const antes = totalEnLaBarra()

    await usuario.click(enLaHoja('Puertas').getByRole('button', { name: 'Estantería: 3 estantes' }))

    // Cambió el contenido, cambiaron las piezas, se movió el número.
    expect(totalEnLaBarra()).not.toBe(antes)
    expect(
      enLaHoja('Estantería').getByRole('group', { name: '¿Cuántos estantes?' }),
    ).toHaveTextContent('3')

    await waitFor(async () => {
      const c = (await muebleGuardado(p.id))?.tramos[0].cuerpos[0]
      expect(c?.tipo).toBe('estanteria')
      expect(c?.estantes).toBe(3)
    })
  })

  test('cambiar de puertas a cajones deja las puertas en cero', async () => {
    // La regla que no se negocia, respetada por el pictograma solo.
    const { p, usuario } = await conUnaSeccion('puertas')

    await usuario.click(enLaHoja('Puertas').getByRole('button', { name: /^Cajones:/ }))

    const hoja = enLaHoja('Cajones')
    expect(hoja.getByRole('group', { name: '¿Cuántos cajones?' })).toHaveTextContent('3')
    // La pregunta de una cajonera no ofrece puertas por ningún lado.
    expect(hoja.queryByRole('group', { name: 'Puertas' })).not.toBeInTheDocument()

    await waitFor(async () => {
      expect((await muebleGuardado(p.id))?.tramos[0].cuerpos[0].puertas).toBe(0)
    })
  })

  test('contestar la pregunta mueve el total', async () => {
    const { usuario } = await conUnaSeccion('puertas')
    const antes = totalEnLaBarra()

    await usuario.click(enLaHoja('Puertas').getByRole('button', { name: 'Una puerta más' }))

    expect(enLaHoja('Puertas').getByRole('group', { name: '¿Cuántas puertas?' })).toHaveTextContent(
      '3',
    )
    expect(totalEnLaBarra()).toBeGreaterThan(antes)
  })

  test('el hueco no tiene pregunta: dice por qué va vacío', async () => {
    const { usuario } = await conUnaSeccion('puertas')

    await usuario.click(enLaHoja('Puertas').getByRole('button', { name: /^Hueco:/ }))

    const hoja = enLaHoja('Hueco')
    expect(hoja.getByText(/El hueco va vacío/)).toBeInTheDocument()
    expect(hoja.queryByRole('group', { name: /¿Cuánt/ })).not.toBeInTheDocument()
  })

  test('sin puertas no hay bisagras que contar', async () => {
    const { usuario } = await conUnaSeccion('puertas')
    expect(
      enLaHoja('Puertas').getByRole('group', { name: 'Bisagras por puerta' }),
    ).toBeInTheDocument()

    await usuario.click(enLaHoja('Puertas').getByRole('button', { name: /^Cajones:/ }))

    expect(
      enLaHoja('Cajones').queryByRole('group', { name: 'Bisagras por puerta' }),
    ).not.toBeInTheDocument()
  })

  test('las bisagras se sugieren y se corrigen con un toque', async () => {
    const { p, usuario } = await conUnaSeccion('puertas')
    const hoja = () => enLaHoja('Puertas')

    // El mueble mide 74 de alto, así que la sugerencia son dos.
    expect(hoja().getByText(/Sugeridas 2 porque la puerta mide 74 cm/)).toBeInTheDocument()
    expect(hoja().getByRole('button', { name: '3' })).toHaveAttribute('aria-pressed', 'false')

    await usuario.click(hoja().getByRole('button', { name: '3' }))

    expect(hoja().getByRole('button', { name: '3' })).toHaveAttribute('aria-pressed', 'true')
    await waitFor(async () => {
      expect((await muebleGuardado(p.id))?.tramos[0].cuerpos[0].bisagrasPorPuerta).toBe(3)
    })

    await usuario.click(hoja().getByRole('button', { name: 'Volver a la sugerencia (2)' }))

    await waitFor(async () => {
      expect((await muebleGuardado(p.id))?.tramos[0].cuerpos[0].bisagrasPorPuerta).toBeUndefined()
    })
  })

  test('un cuerpo personalizado con puertas y cajones muestra el aviso y no bloquea', async () => {
    const { p, usuario } = await conUnaSeccion('puertas')

    // Personalizado deja todo en cero y abre los tres campos: es el único
    // camino que puede romper la regla.
    await usuario.click(enLaHoja('Puertas').getByRole('button', { name: /^Personalizado:/ }))
    await usuario.click(enLaHoja('Puertas').getByRole('button', { name: 'Una puerta más' }))
    await usuario.click(enLaHoja('Puertas').getByRole('button', { name: 'Un cajón más' }))

    const hoja = enLaHoja('Puertas')
    expect(hoja.getByText(/Si un cuerpo lleva cajones, no lleva puertas/)).toBeInTheDocument()

    // Avisa y no bloquea: los dos números quedan cargados y se guardan.
    await waitFor(async () => {
      const c = (await muebleGuardado(p.id))?.tramos[0].cuerpos[0]
      expect(c?.puertas).toBe(1)
      expect(c?.cajones).toBe(1)
    })
  })

  test('con la hoja abierta, el total sigue visible', async () => {
    // Es la hoja donde más cosas mueven el número: si tapara la barra, el
    // precio desaparecería justo cuando el cliente está mirando.
    const { usuario } = await conUnaSeccion('puertas')

    expect(screen.getByText('Total en efectivo')).toBeInTheDocument()
    const antes = totalEnLaBarra()

    // Una puerta más y no un estante más: el estante es placa sola y muchas
    // veces no llega a mover medio escalón de placa (DEUDA-MOTOR 20). La
    // puerta, además de placa, lleva bisagras y manija, que sí tienen precio
    // por unidad.
    await usuario.click(enLaHoja('Puertas').getByRole('button', { name: 'Una puerta más' }))

    expect(screen.getByText('Total en efectivo')).toBeInTheDocument()
    expect(totalEnLaBarra()).toBeGreaterThan(antes)
  })
})

describe('la hoja del rincón', () => {
  async function conRincon() {
    const p = await conMueble([tramo(128, [rincon()]), tramo(56)])
    await montar(p.id)
    const usuario = userEvent.setup()
    await usuario.click(laTarjetaDelRincon())
    await screen.findByRole('dialog', { name: 'Rincón · pared 1' })
    return { p, usuario }
  }

  test('muestra las dos puertas sugeridas, explica que son una sugerencia y dice lo que ocupa', async () => {
    await conRincon()
    const hoja = enLaHoja('Rincón · pared 1')

    expect(hoja.getByLabelText('Ancho puerta pared 1 (cm)')).toHaveValue('45')
    expect(hoja.getByLabelText('Ancho puerta pared 2 (cm)')).toHaveValue('28')
    expect(hoja.getByText(/sugerencia nuestra/)).toBeInTheDocument()
    // Con las puertas puestas no hay nada que avisar.
    expect(hoja.queryByText(/caja ciega/)).not.toBeInTheDocument()
    // Y dice lo que ocupa sobre cada pared: 56 + 45 y 56 + 28.
    expect(hoja.getByText(/ocupa 101 cm de la pared 1/)).toBeInTheDocument()
    expect(hoja.getByText(/84 cm de la pared 2/)).toBeInTheDocument()
  })

  test('no ofrece cambiar el tipo: la esquina se deshace en la pantalla 3', async () => {
    await conRincon()
    const hoja = enLaHoja('Rincón · pared 1')

    expect(hoja.getByText(/Esta sección es el rincón/)).toBeInTheDocument()
    expect(hoja.queryByRole('button', { name: /^Cajones:/ })).not.toBeInTheDocument()
    expect(hoja.queryByRole('button', { name: /^Personalizado:/ })).not.toBeInTheDocument()
  })

  test('corregir el ancho lo guarda y la pared 1 lo descuenta en el acto', async () => {
    const { p, usuario } = await conRincon()
    const campo = screen.getByLabelText('Ancho puerta pared 1 (cm)')

    await usuario.clear(campo)
    await usuario.type(campo, '40')

    // 128 − (56 + 40) = 32 libres en la pared 1.
    expect(screen.getByText('Todavía no cargaste nada. Entran 32 cm.')).toBeInTheDocument()
    await waitFor(async () => {
      expect((await muebleGuardado(p.id))?.tramos[0].cuerpos[0].anchoPuertaEsquinero).toBe(40)
    })
  })

  test('borrar el ancho deja el rincón ciego: baja el total y el aviso lo dice', async () => {
    const { p, usuario } = await conRincon()
    const antes = totalEnLaBarra()

    await usuario.clear(screen.getByLabelText('Ancho puerta pared 1 (cm)'))

    expect(screen.getByText(/caja ciega/)).toBeInTheDocument()
    // Sin hojas no hay bisagras ni manijas que cobrar, así que baja seguro.
    expect(totalEnLaBarra()).toBeLessThan(antes)
    await waitFor(async () => {
      expect(
        (await muebleGuardado(p.id))?.tramos[0].cuerpos[0].anchoPuertaEsquinero,
      ).toBeUndefined()
    })
  })

  test('una puerta más ancha que lo que queda de pared se pasa, y lo dice en rojo sin bloquear', async () => {
    const { p, usuario } = await conRincon()
    const campo = screen.getByLabelText('Ancho puerta pared 1 (cm)')

    await usuario.clear(campo)
    await usuario.type(campo, '90')

    // 56 + 90 = 146 sobre una pared de 128. Lo dice la tarjeta y la hoja.
    expect(
      screen.getAllByText(
        'El rincón se pasa 18 cm de la pared 1. Achicá la puerta 1 o revisá el brazo.',
      ).length,
    ).toBeGreaterThan(0)
    await waitFor(async () => {
      expect((await muebleGuardado(p.id))?.tramos[0].cuerpos[0].anchoPuertaEsquinero).toBe(90)
    })
  })

  test('el ancho de la puerta 2 se guarda aparte del de la 1', async () => {
    const { p, usuario } = await conRincon()
    const campo1 = screen.getByLabelText('Ancho puerta pared 1 (cm)')
    const campo2 = screen.getByLabelText('Ancho puerta pared 2 (cm)')

    await usuario.clear(campo1)
    await usuario.type(campo1, '40')
    await usuario.clear(campo2)
    await usuario.type(campo2, '20')

    // Y la pared 2 lo descuenta: 56 − 20.
    expect(screen.getByText('Todavía no cargaste nada. Entran 36 cm.')).toBeInTheDocument()
    await waitFor(async () => {
      const c = (await muebleGuardado(p.id))?.tramos[0].cuerpos[0]
      expect(c?.anchoPuertaEsquinero).toBe(40)
      expect(c?.anchoPuertaEsquinero2).toBe(20)
    })
  })

  test('no ofrece fondo: el rincón se amura a la pared', async () => {
    await conRincon()
    const hoja = enLaHoja('Rincón · pared 1')

    expect(hoja.queryByRole('group', { name: 'Fondo' })).not.toBeInTheDocument()
  })

  test('no ofrece el selector de bisagras: muestra el texto fijo de las 4 bi-fold', async () => {
    await conRincon()

    const hoja = enLaHoja('Rincón · pared 1')
    expect(hoja.queryByRole('group', { name: 'Bisagras por puerta' })).not.toBeInTheDocument()
    expect(
      hoja.getByText('Este rincón lleva 4 bisagras bi-fold, ya incluidas en el cálculo.'),
    ).toBeInTheDocument()
  })
})

// ─────────────────────────────────────────────────────────────────────────────
// Misión 3: el encabezado editable y las hojas de medidas y terminaciones
// ─────────────────────────────────────────────────────────────────────────────

describe('el encabezado editable', () => {
  test('resume el mueble y abre la hoja de medidas', async () => {
    const p = await conMueble([tramo(300, [cuerpoPorDefecto('a', 'puertas', 90)])])
    await montar(p.id)
    const usuario = userEvent.setup()

    expect(screen.getByRole('button', { name: /Bajo mesada · 74 × 56 cm/ })).toBeInTheDocument()

    await usuario.click(screen.getByRole('button', { name: /Bajo mesada · 74 × 56 cm/ }))

    expect(await screen.findByRole('dialog', { name: 'Medidas y ubicación' })).toBeInTheDocument()
  })

  test('cambiar el alto en la hoja actualiza el encabezado y se guarda', async () => {
    const p = await conMueble([tramo(300, [cuerpoPorDefecto('a', 'puertas', 90)])])
    await montar(p.id)
    const usuario = userEvent.setup()

    await usuario.click(screen.getByRole('button', { name: /Bajo mesada · 74 × 56 cm/ }))
    await screen.findByRole('dialog', { name: 'Medidas y ubicación' })
    const hoja = enLaHoja('Medidas y ubicación')
    const alto = hoja.getByLabelText('Alto (cm)')
    await usuario.clear(alto)
    await usuario.type(alto, '80')

    // El encabezado lee del mismo `estado.mueble` que recibe el fondo 3D
    // (Vista3D, `muebleDelMotor`): si acá cambió, lo que ve la escena también.
    expect(screen.getByRole('button', { name: /Bajo mesada · 80 × 56 cm/ })).toBeInTheDocument()

    await waitFor(async () => {
      expect((await muebleGuardado(p.id))?.alto).toBe(80)
    })
  })

  test('la orientación del rincón sólo aparece en esquina, y se guarda en el mueble', async () => {
    const p = await conMueble([tramo(300, [cuerpoPorDefecto('a', 'puertas', 90)])])
    await montar(p.id)
    const usuario = userEvent.setup()

    await usuario.click(screen.getByRole('button', { name: /Bajo mesada · 74 × 56 cm/ }))
    await screen.findByRole('dialog', { name: 'Medidas y ubicación' })
    const hoja = enLaHoja('Medidas y ubicación')

    expect(hoja.queryByRole('radio', { name: 'Rincón a la derecha' })).not.toBeInTheDocument()

    await usuario.click(hoja.getByRole('radio', { name: 'En esquina' }))
    await usuario.type(hoja.getByLabelText('Brazo A (cm)'), '128')
    await usuario.type(hoja.getByLabelText('Brazo B (cm)'), '84')

    // "Derecha" es el default: ver ORIENTACION_ESQUINA y formularioDe.
    expect(await hoja.findByRole('radio', { name: 'Rincón a la derecha' })).toHaveAttribute(
      'aria-checked',
      'true',
    )

    await usuario.click(hoja.getByRole('radio', { name: 'Rincón a la izquierda' }))

    await waitFor(async () => {
      expect((await muebleGuardado(p.id))?.orientacionEsquina).toBe('izquierda')
    })
  })
})

describe('la hoja de terminaciones', () => {
  test('hay un botón que la abre, y cambiar un acabado se guarda', async () => {
    const p = await conMueble([tramo(300, [cuerpoPorDefecto('a', 'puertas', 90)])])
    await montar(p.id)
    const usuario = userEvent.setup()

    await usuario.click(screen.getByRole('button', { name: 'Terminaciones' }))
    await screen.findByRole('dialog', { name: 'Terminaciones' })
    const hoja = enLaHoja('Terminaciones')
    expect(hoja.getByText('Acabado interior')).toBeInTheDocument()

    const acabados = await db.acabados.toArray()
    const noBlanco = acabados.find((a) => !a.esBlanco)
    if (!noBlanco) throw new Error('la semilla no tiene ningún acabado no blanco')

    // El mismo acabado aparece en las dos radiogroups —interior y exterior—,
    // así que hay que acotar a la de exterior para no chocar con dos
    // elementos de igual nombre.
    const exterior = hoja.getByRole('radiogroup', { name: 'Acabado exterior' })
    await usuario.click(within(exterior).getByRole('radio', { name: new RegExp(noBlanco.nombre) }))

    await waitFor(async () => {
      expect((await muebleGuardado(p.id))?.acabadoExterior).toBe(noBlanco.id)
    })
  })
})
