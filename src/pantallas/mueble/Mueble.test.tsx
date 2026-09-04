// @vitest-environment jsdom
import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, test } from 'vitest'
import { cleanup, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { db } from '../../datos/db.ts'
import type { MuebleGuardado } from '../../datos/tipos.ts'
import { cuerpoPorDefecto } from '../../motor/motor.ts'
import {
  crearCliente,
  crearPresupuesto,
  guardarPresupuesto,
  obtenerPresupuesto,
} from '../../datos/repositorios.ts'
import { sembrar } from '../../datos/semillas.ts'
import { patrones } from '../../rutas/rutas'
import { limpiarBase, montarRuta } from '../../pruebas/montar.tsx'
import { Mueble } from './Mueble.tsx'
import { cargarMueble } from './cargador.ts'

/**
 * Lo que estos tests cubren y los puros no: que la pantalla cree el mueble de
 * verdad adentro del presupuesto, que la esquina termine en dos tramos con un
 * cuerpo esquinero guardado en la base, y que Continuar navegue con el id del
 * mueble que se acaba de crear.
 */
const rutas = [
  { path: patrones.muebleNuevo, element: <Mueble />, loader: cargarMueble },
  { path: patrones.mueble, element: <Mueble />, loader: cargarMueble },
  // Destino de Continuar. Vacio a proposito: es la tarea 3.4.
  { path: patrones.cuerpos, element: <p>pantalla de cuerpos</p> },
  { path: patrones.inicio, element: <p>pantalla de inicio</p> },
]

async function unPresupuesto() {
  const cliente = await crearCliente(db, { nombre: 'Daniela Jerez', tipo: 'particular' })
  return crearPresupuesto(db, cliente.id)
}

/**
 * Monta la pantalla y espera a que la grilla de arquetipos este puesta.
 *
 * `montarRuta` vuelve en cuanto el loader termino, que es un tick antes de que
 * React haya pintado nada.
 */
async function montar(idPresupuesto: string, idMueble?: string) {
  const url = idMueble
    ? `/presupuesto/${idPresupuesto}/mueble/${idMueble}`
    : `/presupuesto/${idPresupuesto}/mueble`
  const montado = await montarRuta(rutas, url)
  await screen.findByRole('radio', { name: /Bajo mesada/ })
  return montado
}

const tarjeta = (nombre: RegExp) => screen.getByRole('radio', { name: nombre })

/** El mueble tal como quedo guardado en la base. */
async function muebleGuardado(idPresupuesto: string) {
  const presupuesto = await obtenerPresupuesto(db, idPresupuesto)
  return presupuesto?.muebles[0]
}

beforeEach(async () => {
  await limpiarBase()
  await sembrar(db)
})

describe('los seis arquetipos', () => {
  test('están las seis tarjetas', async () => {
    const p = await unPresupuesto()
    await montar(p.id)
    for (const nombre of [
      /Bajo mesada/,
      /Placard/,
      /Alacena/,
      /Cómoda/,
      /Cajonera/,
      /Estantería/,
    ]) {
      expect(tarjeta(nombre)).toBeInTheDocument()
    }
  })

  test('elegir un arquetipo llena alto, profundidad y nombre', async () => {
    const p = await unPresupuesto()
    await montar(p.id)
    const usuario = userEvent.setup()

    await usuario.click(tarjeta(/Placard/))

    expect(await screen.findByLabelText('Nombre del mueble')).toHaveValue('Placard')
    expect(screen.getByLabelText('Alto (cm)')).toHaveValue('236')
    expect(screen.getByLabelText('Profundidad (cm)')).toHaveValue('60')
  })

  test('elegir un arquetipo crea el mueble en el presupuesto, sin tocar ningún botón', async () => {
    const p = await unPresupuesto()
    await montar(p.id)
    const usuario = userEvent.setup()

    await usuario.click(tarjeta(/Bajo mesada/))

    await waitFor(async () => {
      const mueble = await muebleGuardado(p.id)
      expect(mueble?.arquetipo).toBe('bajo_mesada')
      expect(mueble?.alto).toBe(74)
      expect(mueble?.profundidad).toBe(56)
    })
  })

  test('el origen de las medidas se revela al tocar el sello', async () => {
    const p = await unPresupuesto()
    await montar(p.id)
    const usuario = userEvent.setup()

    await usuario.click(tarjeta(/Alacena/))
    await usuario.click(await screen.findByRole('button', { name: /Medidas sin confirmar/ }))

    expect(screen.getByText(/Leído del cuaderno/)).toBeInTheDocument()
  })

  test('la estantería no trae medidas y lo dice', async () => {
    const p = await unPresupuesto()
    await montar(p.id)
    const usuario = userEvent.setup()

    await usuario.click(tarjeta(/Estantería/))

    expect(await screen.findByLabelText('Alto (cm)')).toHaveValue('')
    expect(screen.getByRole('button', { name: /Sin medidas/ })).toBeInTheDocument()
  })
})

describe('el ancho del espacio', () => {
  test('se guarda en el tramo, no en el mueble', async () => {
    const p = await unPresupuesto()
    await montar(p.id)
    const usuario = userEvent.setup()

    await usuario.click(tarjeta(/Bajo mesada/))
    await usuario.type(await screen.findByLabelText('Ancho del espacio (cm)'), '270')

    await waitFor(async () => {
      const mueble = await muebleGuardado(p.id)
      expect(mueble?.tramos[0]?.anchoEspacio).toBe(270)
    })
  })

  test('la pantalla aclara que es el ancho de la pared', async () => {
    const p = await unPresupuesto()
    await montar(p.id)
    const usuario = userEvent.setup()

    await usuario.click(tarjeta(/Bajo mesada/))

    expect(await screen.findByText(/Es el ancho de la pared, no el del mueble/)).toBeInTheDocument()
  })
})

describe('la ubicación', () => {
  test('elegir entre paredes deja los dos extremos ocultos', async () => {
    const p = await unPresupuesto()
    await montar(p.id)
    const usuario = userEvent.setup()

    await usuario.click(tarjeta(/Bajo mesada/))
    await usuario.click(await screen.findByRole('radio', { name: 'Entre paredes' }))

    await waitFor(async () => {
      const mueble = await muebleGuardado(p.id)
      expect(mueble?.tramos[0]?.extremoIzq).toBe('oculto')
      expect(mueble?.tramos[0]?.extremoDer).toBe('oculto')
    })
  })

  test('contra una pared pregunta de qué lado, y hasta que no contesta no decide', async () => {
    const p = await unPresupuesto()
    await montar(p.id)
    const usuario = userEvent.setup()

    await usuario.click(tarjeta(/Bajo mesada/))
    expect(screen.queryByRole('radio', { name: 'A la izquierda' })).not.toBeInTheDocument()

    await usuario.click(await screen.findByRole('radio', { name: 'Contra una pared' }))
    expect(screen.getByRole('radio', { name: 'A la izquierda' })).toBeInTheDocument()
    expect(screen.getByText(/Decime de qué lado está la pared/)).toBeInTheDocument()

    await usuario.click(screen.getByRole('radio', { name: 'A la izquierda' }))

    await waitFor(async () => {
      const mueble = await muebleGuardado(p.id)
      expect(mueble?.tramos[0]?.extremoIzq).toBe('oculto')
      expect(mueble?.tramos[0]?.extremoDer).toBe('visible')
    })
  })

  test('ninguna ubicación deja un extremo sin lateral: eso se elige en la pantalla 4', async () => {
    const p = await unPresupuesto()
    await montar(p.id)
    const usuario = userEvent.setup()

    await usuario.click(tarjeta(/Bajo mesada/))
    await usuario.click(await screen.findByRole('radio', { name: 'Suelto' }))

    await waitFor(async () => {
      const mueble = await muebleGuardado(p.id)
      expect(mueble?.tramos[0]?.extremoIzq).toBe('visible')
      expect(mueble?.tramos[0]?.extremoDer).toBe('visible')
    })
  })
})

describe('la esquina', () => {
  /** Deja la pantalla con un bajo mesada y la esquina elegida. */
  async function conEsquina() {
    const usuario = userEvent.setup()
    await usuario.click(tarjeta(/Bajo mesada/))
    await usuario.click(await screen.findByRole('radio', { name: 'En esquina' }))
    return usuario
  }

  test('elegir esquina pide los dos brazos', async () => {
    const p = await unPresupuesto()
    await montar(p.id)
    await conEsquina()

    expect(await screen.findByLabelText('Brazo A (cm)')).toBeInTheDocument()
    expect(screen.getByLabelText('Brazo B (cm)')).toBeInTheDocument()
  })

  // ─────────────────────────────────────────────────────────────────────────
  // La orientación del rincón (hito 5, para la vista 3D)
  // ─────────────────────────────────────────────────────────────────────────

  test('elegir esquina también muestra la orientación, arrancando en "derecha"', async () => {
    const p = await unPresupuesto()
    await montar(p.id)
    await conEsquina()

    const derecha = await screen.findByRole('radio', { name: 'Rincón a la derecha' })
    const izquierda = screen.getByRole('radio', { name: 'Rincón a la izquierda' })
    expect(derecha).toHaveAttribute('aria-checked', 'true')
    expect(izquierda).toHaveAttribute('aria-checked', 'false')
  })

  test('elegir "izquierda" la guarda en el mueble', async () => {
    const p = await unPresupuesto()
    await montar(p.id)
    const usuario = await conEsquina()

    await usuario.click(await screen.findByRole('radio', { name: 'Rincón a la izquierda' }))
    await usuario.type(await screen.findByLabelText('Brazo A (cm)'), '128')
    await usuario.type(screen.getByLabelText('Brazo B (cm)'), '84')

    await waitFor(async () => {
      const guardado = await muebleGuardado(p.id)
      expect(guardado?.orientacionEsquina).toBe('izquierda')
    })
  })

  test('las otras tres ubicaciones no muestran la orientación', async () => {
    const p = await unPresupuesto()
    await montar(p.id)
    const usuario = userEvent.setup()
    await usuario.click(tarjeta(/Bajo mesada/))

    for (const ubicacion of ['Entre paredes', 'Contra una pared', 'Suelto']) {
      await usuario.click(await screen.findByRole('radio', { name: ubicacion }))
      expect(screen.queryByRole('radio', { name: 'Rincón a la izquierda' })).not.toBeInTheDocument()
    }
  })

  test('las otras tres ubicaciones no los piden', async () => {
    const p = await unPresupuesto()
    await montar(p.id)
    const usuario = userEvent.setup()
    await usuario.click(tarjeta(/Bajo mesada/))

    for (const ubicacion of ['Entre paredes', 'Contra una pared', 'Suelto']) {
      await usuario.click(await screen.findByRole('radio', { name: ubicacion }))
      expect(screen.queryByLabelText('Brazo A (cm)')).not.toBeInTheDocument()
      expect(screen.queryByLabelText('Brazo B (cm)')).not.toBeInTheDocument()
    }
  })

  test('con la esquina, el ancho del espacio sale de los brazos y el campo no está', async () => {
    const p = await unPresupuesto()
    await montar(p.id)
    await conEsquina()

    expect(screen.queryByLabelText('Ancho del espacio (cm)')).not.toBeInTheDocument()
    expect(screen.getByText(/el ancho sale de los dos brazos/)).toBeInTheDocument()
  })

  test('un brazo más corto que la profundidad avisa con el número y no deja crearla', async () => {
    const p = await unPresupuesto()
    await montar(p.id)
    const usuario = await conEsquina()

    await usuario.type(await screen.findByLabelText('Brazo A (cm)'), '40')
    await usuario.type(screen.getByLabelText('Brazo B (cm)'), '84')

    expect(screen.getByText(/El brazo A mide 40 cm y no alcanza/)).toBeInTheDocument()
    // No hay botón de confirmar: lo que no deja seguir es Continuar, igual que
    // cualquier otro campo que falta.
    expect(screen.getByRole('button', { name: 'Continuar' })).toBeDisabled()
    expect((await muebleGuardado(p.id))?.tramos).toHaveLength(1)
  })

  test('con la esquina elegida y un brazo sin escribir, Continuar no deja seguir', async () => {
    const p = await unPresupuesto()
    await montar(p.id)
    const usuario = await conEsquina()

    await usuario.type(await screen.findByLabelText('Brazo A (cm)'), '128')

    expect(screen.getByRole('button', { name: 'Continuar' })).toBeDisabled()
    expect(screen.getByText(/Escribí los dos brazos de la esquina/)).toBeInTheDocument()
  })

  test('los dos brazos crean dos tramos con un esquinero, sin confirmar nada', async () => {
    // Hasta la 3.6 hacía falta tocar además "Crear la esquina". Ese botón se
    // fue: elegir la esquina y dar las dos medidas ES la decisión, y un botón
    // aparte para confirmar algo ya contestado era un paso que solo existía
    // para que alguien lo salteara.
    const p = await unPresupuesto()
    await montar(p.id)
    const usuario = await conEsquina()

    await usuario.type(await screen.findByLabelText('Brazo A (cm)'), '128')
    await usuario.type(screen.getByLabelText('Brazo B (cm)'), '84')

    expect(screen.queryByRole('button', { name: 'Crear la esquina' })).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Continuar' })).toBeEnabled()

    // El resumen, con los numeros del cuaderno: el rincon ocupa 56 + 45 de
    // los 128 de la pared 1, y 56 + 28 de los 84 de la pared 2.
    expect(screen.getByText(/El rincón ocupa 101 y quedan 27 para el resto/)).toBeInTheDocument()
    expect(screen.getByText(/El rincón ocupa 84 y quedan 0\./)).toBeInTheDocument()
    expect(screen.getByText(/mide 156 cm por las paredes/)).toBeInTheDocument()

    await waitFor(async () => {
      const mueble = await muebleGuardado(p.id)
      expect(mueble?.tramos).toHaveLength(2)
      expect(mueble?.tramos[0].anchoEspacio).toBe(128)
      expect(mueble?.tramos[1].anchoEspacio).toBe(28)
      expect(mueble?.tramos[0].cuerpos.map((c) => c.tipo)).toEqual(['esquinero'])
      expect(mueble?.tramos[1].cuerpos).toEqual([])
    })
  })

  test('salir de esquina la deshace: un tramo, sin rincón, y sin preguntar nada', async () => {
    // El segundo tramo está vacío, así que no hay trabajo de Fernando que perder
    // y no hace falta molestarlo con una confirmación.
    const p = await unPresupuesto()
    await montar(p.id)
    const usuario = await conEsquina()

    await usuario.type(await screen.findByLabelText('Brazo A (cm)'), '128')
    await usuario.type(screen.getByLabelText('Brazo B (cm)'), '84')
    await waitFor(async () => expect((await muebleGuardado(p.id))?.tramos).toHaveLength(2))

    await usuario.click(screen.getByRole('radio', { name: 'Entre paredes' }))

    await waitFor(async () => {
      const mueble = await muebleGuardado(p.id)
      expect(mueble?.tramos).toHaveLength(1)
      expect(mueble?.tramos[0].cuerpos).toEqual([])
      // Y los extremos salen del mapa de ubicaciones, no de un valor fijo.
      expect(mueble?.tramos[0].extremoIzq).toBe('oculto')
      expect(mueble?.tramos[0].extremoDer).toBe('oculto')
    })
  })

  test('si el segundo tramo tiene secciones cargadas, avisa antes de borrarlas', async () => {
    // Se entra a la pantalla con la esquina ya cargada y una sección en la
    // segunda pared, que es lo que deja la pantalla 4.
    const p = await unPresupuesto()
    const acabados = await db.acabados.toArray()
    const blanco = acabados.find((a) => a.esBlanco) ?? acabados[0]
    const conSeccion: MuebleGuardado = {
      id: 'm1',
      nombre: 'Bajo mesada',
      arquetipo: 'bajo_mesada',
      alto: 74,
      profundidad: 56,
      acabadoInterior: blanco.id,
      acabadoExterior: blanco.id,
      cierreSuavePuertas: false,
      cierreSuaveCajones: false,
      llevaManijas: true,
      llevaZocalo: false,
      multiplicadorManoObra: 2.5,
      tramos: [
        {
          anchoEspacio: 128,
          cuerpos: [cuerpoPorDefecto('e', 'esquinero', 56)],
          uniones: [],
          extremoIzq: 'oculto',
          extremoDer: 'visible',
          profundidad: 56,
        },
        {
          anchoEspacio: 28,
          cuerpos: [cuerpoPorDefecto('mia', 'puertas', 28)],
          uniones: [],
          extremoIzq: 'oculto',
          extremoDer: 'visible',
          profundidad: 56,
        },
      ],
    }
    await guardarPresupuesto(db, { ...p, muebles: [conSeccion] })

    await montar(p.id, 'm1')
    const usuario = userEvent.setup()

    await usuario.click(screen.getByRole('radio', { name: 'Suelto' }))

    // No se borró nada todavía: primero pregunta.
    expect(
      await screen.findByText(/Se sacan el rincón y la sección que cargaste/),
    ).toBeInTheDocument()
    expect((await muebleGuardado(p.id))?.tramos).toHaveLength(2)

    // Y si dice que no, se queda como estaba.
    await usuario.click(screen.getByRole('button', { name: 'No, dejarla' }))
    expect(screen.queryByText(/Se sacan el rincón/)).not.toBeInTheDocument()
    expect((await muebleGuardado(p.id))?.tramos).toHaveLength(2)

    // Y si dice que sí, se deshace.
    await usuario.click(screen.getByRole('radio', { name: 'Suelto' }))
    await usuario.click(await screen.findByRole('button', { name: 'Sí, sacar la esquina' }))

    await waitFor(async () => {
      const mueble = await muebleGuardado(p.id)
      expect(mueble?.tramos).toHaveLength(1)
      expect(mueble?.tramos[0].cuerpos).toEqual([])
      expect(mueble?.tramos[0].extremoIzq).toBe('visible')
      expect(mueble?.tramos[0].extremoDer).toBe('visible')
    })
  })

  test('el esquinero nace con las dos puertas sugeridas, y la pantalla lo dice', async () => {
    const p = await unPresupuesto()
    await montar(p.id)
    const usuario = await conEsquina()

    await usuario.type(await screen.findByLabelText('Brazo A (cm)'), '128')
    await usuario.type(screen.getByLabelText('Brazo B (cm)'), '84')

    expect(screen.getByText(/con sus dos puertas sugeridas/)).toBeInTheDocument()

    await waitFor(async () => {
      const mueble = await muebleGuardado(p.id)
      expect(mueble?.tramos[0].cuerpos[0].anchoPuertaEsquinero).toBe(45)
      // Acotada a los 28 que quedan de la pared 2.
      expect(mueble?.tramos[0].cuerpos[0].anchoPuertaEsquinero2).toBe(28)
    })
  })

  test('la esquina pide la profundidad de la pared 2, y se guarda en el mueble y en su tramo', async () => {
    const p = await unPresupuesto()
    await montar(p.id)
    const usuario = await conEsquina()

    await usuario.type(await screen.findByLabelText('Brazo A (cm)'), '128')
    await usuario.type(screen.getByLabelText('Brazo B (cm)'), '84')
    await usuario.type(screen.getByLabelText('Profundidad pared 2 (cm)'), '60')

    await waitFor(async () => {
      const mueble = await muebleGuardado(p.id)
      expect(mueble?.profundidadBrazo2).toBe(60)
      expect(mueble?.tramos.map((t) => t.profundidad)).toEqual([56, 60])
    })
  })

  test('las otras tres ubicaciones no piden la profundidad de la pared 2', async () => {
    const p = await unPresupuesto()
    await montar(p.id)
    const usuario = userEvent.setup()
    await usuario.click(tarjeta(/Bajo mesada/))

    for (const ubicacion of ['Entre paredes', 'Contra una pared', 'Suelto']) {
      await usuario.click(await screen.findByRole('radio', { name: ubicacion }))
      expect(screen.queryByLabelText('Profundidad pared 2 (cm)')).not.toBeInTheDocument()
    }
  })
})

describe('continuar', () => {
  test('navega a cuerpos con el id del mueble que se creó', async () => {
    const p = await unPresupuesto()
    const { router } = await montar(p.id)
    const usuario = userEvent.setup()

    await usuario.click(tarjeta(/Bajo mesada/))
    await usuario.click(screen.getByRole('button', { name: 'Continuar' }))

    const mueble = await muebleGuardado(p.id)
    expect(await screen.findByText('pantalla de cuerpos')).toBeInTheDocument()
    expect(router.state.location.pathname).toBe(`/presupuesto/${p.id}/mueble/${mueble?.id}/cuerpos`)
  })

  test('sin arquetipo no hay adónde ir, y lo dice en vez de fallar callado', async () => {
    const p = await unPresupuesto()
    await montar(p.id)

    expect(screen.getByRole('button', { name: 'Continuar' })).toBeDisabled()
    expect(screen.getByText(/Elegí qué mueble es/)).toBeInTheDocument()
  })
})

describe('volver a entrar', () => {
  test('la ruta con id muestra el mueble que ya estaba', async () => {
    const p = await unPresupuesto()
    await montar(p.id)
    const usuario = userEvent.setup()
    await usuario.click(tarjeta(/Placard/))
    const mueble = await muebleGuardado(p.id)

    // Se monta de nuevo, como quien vuelve desde la pantalla de cuerpos. Se
    // desmonta primero: dos pantallas montadas a la vez dan dos de cada campo.
    cleanup()
    await montar(p.id, mueble!.id)

    expect(await screen.findByLabelText('Nombre del mueble')).toHaveValue('Placard')
    expect(screen.getByLabelText('Alto (cm)')).toHaveValue('236')
  })

  test('un id que no existe vuelve a la pantalla de crear, no rompe', async () => {
    const p = await unPresupuesto()
    await montar(p.id, 'no-existe')

    expect(screen.getByRole('radio', { name: /Bajo mesada/ })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Continuar' })).toBeDisabled()
  })

  test('elegir la tarjeta pone el id del mueble en la URL', async () => {
    const p = await unPresupuesto()
    const { router } = await montar(p.id)
    const usuario = userEvent.setup()

    await usuario.click(tarjeta(/Bajo mesada/))

    await waitFor(async () => {
      const mueble = await muebleGuardado(p.id)
      expect(router.state.location.pathname).toBe(`/presupuesto/${p.id}/mueble/${mueble?.id}`)
    })
  })

  test('volver a entrar y corregir una medida no crea un segundo mueble', async () => {
    const p = await unPresupuesto()
    await montar(p.id)
    const usuario = userEvent.setup()
    await usuario.click(tarjeta(/Bajo mesada/))
    await usuario.type(await screen.findByLabelText('Ancho del espacio (cm)'), '270')

    await waitFor(async () => {
      expect((await obtenerPresupuesto(db, p.id))?.muebles).toHaveLength(1)
    })
  })
})
