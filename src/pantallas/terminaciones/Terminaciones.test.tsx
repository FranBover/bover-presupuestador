// @vitest-environment jsdom
import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, test } from 'vitest'
import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { db } from '../../datos/db.ts'
import {
  crearCliente,
  crearPresupuesto,
  guardarPresupuesto,
  obtenerPresupuesto,
} from '../../datos/repositorios.ts'
import { sembrar } from '../../datos/semillas.ts'
import type { MuebleGuardado, TramoGuardado } from '../../datos/tipos.ts'
import { cuerpoPorDefecto } from '../../motor/motor.ts'
import { muebleVacio, terminacionesPorDefecto } from '../mueble/logica.ts'
import { patrones } from '../../rutas/rutas'
import { limpiarBase, montarRuta } from '../../pruebas/montar.tsx'
import { cargarTerminaciones } from './cargador.ts'
import { Terminaciones } from './Terminaciones.tsx'

/**
 * Lo que estos tests cubren y los puros no: que la pantalla lea los seis
 * campos de un mueble de verdad —creado igual que lo crearía la pantalla 3—,
 * que tocarlos mueva el total en vivo con el motor de verdad enchufado, y que
 * un acabado sin precio se vea marcado y no se pueda elegir.
 */
const rutas = [
  { path: patrones.terminaciones, element: <Terminaciones />, loader: cargarTerminaciones },
  { path: patrones.muebleNuevo, element: <p>pantalla de mueble</p> },
  { path: patrones.resumen, element: <p>pantalla de resumen</p> },
  { path: patrones.inicio, element: <p>pantalla de inicio</p> },
]

function tramo(anchoEspacio: number, cuerpos: TramoGuardado['cuerpos'] = []): TramoGuardado {
  return {
    anchoEspacio,
    cuerpos,
    uniones: [],
    extremoIzq: 'oculto',
    extremoDer: 'oculto',
    profundidad: 56,
  }
}

/**
 * Un mueble nuevo, armado exactamente como lo arma la pantalla 3:
 * `muebleVacio` con las terminaciones de `terminacionesPorDefecto`. Con un
 * cuerpo de puertas adentro, para que haya bisagras y material de sobra que
 * mover con cada toque.
 */
async function nuevoMuebleDesde(
  id: string,
  anteriores: MuebleGuardado[],
  // 56: el ancho justo donde una tira de zócalo de 10 cm y una de 15 cm caen en
  // franjas distintas del plan de corte y mueven el total. Verificado corriendo
  // el motor real contra un barrido de anchos; con 120 el criterio 3 no
  // pasaba, porque en blanca el redondeo a media placa se comía la diferencia.
  anchoEspacio = 56,
): Promise<MuebleGuardado> {
  const acabados = await db.acabados.toArray()
  const terminaciones = terminacionesPorDefecto(anteriores, acabados)
  const base = muebleVacio(id, 'bajo_mesada', terminaciones)
  return {
    ...base,
    tramos: [tramo(anchoEspacio, [cuerpoPorDefecto('c1', 'puertas', anchoEspacio)])],
  }
}

async function unPresupuesto(muebles: MuebleGuardado[]) {
  const cliente = await crearCliente(db, { nombre: 'Milla Norma', tipo: 'particular' })
  const p0 = await crearPresupuesto(db, cliente.id)
  const { presupuesto } = await guardarPresupuesto(db, { ...p0, muebles })
  return presupuesto
}

async function montar(idPresupuesto: string, idMueble: string) {
  const montado = await montarRuta(
    rutas,
    `/presupuesto/${idPresupuesto}/mueble/${idMueble}/terminaciones`,
  )
  await screen.findByRole('heading', { name: 'Terminaciones' })
  return montado
}

/** El total que se lee en la franja fija de arriba, como número. */
function totalEnLaBarra(): number {
  const franja = screen.getByText('Total en efectivo').parentElement
  if (!franja) throw new Error('no esta la franja del total')
  const texto = within(franja).getByText(/^\$[\d.]+$/).textContent ?? ''
  return Number(texto.replace(/[$.]/g, ''))
}

const grupo = (nombre: string) => screen.getByRole('group', { name: nombre })
const radios = (nombre: string) => screen.getByRole('radiogroup', { name: nombre })

/** El mueble tal como quedó guardado. */
async function muebleGuardado(idPresupuesto: string, idMueble: string) {
  const presupuesto = await obtenerPresupuesto(db, idPresupuesto)
  return presupuesto?.muebles.find((m) => m.id === idMueble)
}

beforeEach(async () => {
  await limpiarBase()
  await sembrar(db)
})

// ─────────────────────────────────────────────────────────────────────────────
// Criterio 1 y 2: los valores con los que arranca
// ─────────────────────────────────────────────────────────────────────────────

describe('con qué valores arranca', () => {
  test('el segundo mueble de un presupuesto arranca con los del anterior', async () => {
    const acabados = await db.acabados.toArray()
    const roble = acabados.find((a) => a.nombre === 'Roble dakar')
    if (!roble) throw new Error('falta el acabado de prueba')

    const primero = await nuevoMuebleDesde('m0', [])
    const conElegidos: MuebleGuardado = {
      ...primero,
      acabadoExterior: roble.id,
      cierreSuavePuertas: true,
      llevaZocalo: true,
      alturaZocalo: 15,
    }
    const segundo = await nuevoMuebleDesde('m1', [conElegidos])

    const p = await unPresupuesto([conElegidos, segundo])
    await montar(p.id, 'm1')

    expect(
      within(radios('Acabado exterior')).getByRole('radio', { name: /Roble dakar/ }),
    ).toHaveAttribute('aria-checked', 'true')
    expect(
      within(grupo('Cierre suave en las puertas')).getByRole('button', { name: 'Sí' }),
    ).toHaveAttribute('aria-pressed', 'true')
    expect(within(grupo('Zócalo')).getByRole('button', { name: 'Sí' })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
    expect(screen.getByLabelText('Altura del zócalo (cm)')).toHaveValue('15')
  })

  test('el primer mueble de un presupuesto nuevo arranca con los supuestos por defecto', async () => {
    const mueble = await nuevoMuebleDesde('m1', [])
    const p = await unPresupuesto([mueble])
    await montar(p.id, 'm1')

    const acabados = await db.acabados.toArray()
    const blanco = acabados.find((a) => a.esBlanco)
    if (!blanco) throw new Error('falta el acabado blanco')

    expect(
      within(radios('Acabado interior')).getByRole('radio', { name: new RegExp(blanco.nombre) }),
    ).toHaveAttribute('aria-checked', 'true')
    expect(
      within(radios('Acabado exterior')).getByRole('radio', { name: new RegExp(blanco.nombre) }),
    ).toHaveAttribute('aria-checked', 'true')
    expect(
      within(grupo('Cierre suave en las puertas')).getByRole('button', { name: 'No' }),
    ).toHaveAttribute('aria-pressed', 'true')
    expect(
      within(grupo('Cierre suave en los cajones')).getByRole('button', { name: 'No' }),
    ).toHaveAttribute('aria-pressed', 'true')
    expect(within(grupo('Manijas')).getByRole('button', { name: 'Sí' })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
    expect(screen.getByLabelText('Tipo de manija')).toHaveValue('')
    expect(within(grupo('Zócalo')).getByRole('button', { name: 'No' })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
    expect(screen.queryByLabelText('Altura del zócalo (cm)')).not.toBeInTheDocument()
  })
})

// ─────────────────────────────────────────────────────────────────────────────
// Criterio 3: el zócalo
// ─────────────────────────────────────────────────────────────────────────────

describe('el zócalo', () => {
  test('encenderlo muestra la altura en 10, marcada como provisional, y cambiarla mueve el total', async () => {
    // 45 de ancho y dos estantes, no el mueble de nuevoMuebleDesde tal cual:
    // desde que las fajas del bajo mesada van de canto (Misión de listones),
    // ocupan menos placa blanca y el mueble por defecto (56, un estante) deja
    // de cruzar ningún escalón de media placa entre zócalo de 10 y de 15 —
    // el total no se mueve nunca, para ningún ancho. Verificado corriendo el
    // motor real contra un barrido de anchos y de cantidad de estantes: con
    // 45 y dos estantes las dos alturas caen en franjas distintas del plan
    // de corte y el total sí se mueve.
    const base = await nuevoMuebleDesde('m1', [], 45)
    const mueble: MuebleGuardado = {
      ...base,
      tramos: [{ ...base.tramos[0], cuerpos: [{ ...base.tramos[0].cuerpos[0], estantes: 2 }] }],
    }
    const p = await unPresupuesto([mueble])
    await montar(p.id, 'm1')
    const usuario = userEvent.setup()

    await usuario.click(within(grupo('Zócalo')).getByRole('button', { name: 'Sí' }))

    const campoAltura = await screen.findByLabelText('Altura del zócalo (cm)')
    expect(campoAltura).toHaveValue('10')
    expect(screen.getByText('Altura sin confirmar')).toBeInTheDocument()

    const totalCon10 = totalEnLaBarra()

    await usuario.clear(campoAltura)
    await usuario.type(campoAltura, '15')

    await waitFor(() => expect(totalEnLaBarra()).not.toBe(totalCon10))

    await waitFor(async () => {
      expect((await muebleGuardado(p.id, 'm1'))?.alturaZocalo).toBe(15)
    })
  })
})

// ─────────────────────────────────────────────────────────────────────────────
// Criterios 4 y 5: mover el total
// ─────────────────────────────────────────────────────────────────────────────

describe('lo que mueve el total', () => {
  test('cambiar el exterior de blanco a un acabado revestido mueve el total', async () => {
    const mueble = await nuevoMuebleDesde('m1', [])
    const p = await unPresupuesto([mueble])
    await montar(p.id, 'm1')
    const usuario = userEvent.setup()

    const totalBlanco = totalEnLaBarra()

    await usuario.click(
      within(radios('Acabado exterior')).getByRole('radio', { name: /Roble dakar/ }),
    )

    await waitFor(() => expect(totalEnLaBarra()).not.toBe(totalBlanco))
  })

  test('encender el cierre suave de puertas mueve el total', async () => {
    const mueble = await nuevoMuebleDesde('m1', [])
    const p = await unPresupuesto([mueble])
    await montar(p.id, 'm1')
    const usuario = userEvent.setup()

    const antes = totalEnLaBarra()

    await usuario.click(
      within(grupo('Cierre suave en las puertas')).getByRole('button', { name: 'Sí' }),
    )

    await waitFor(() => expect(totalEnLaBarra()).not.toBe(antes))
  })
})

// ─────────────────────────────────────────────────────────────────────────────
// Criterio 6: acabados sin precio en la lista
// ─────────────────────────────────────────────────────────────────────────────

describe('un acabado sin precio en la lista', () => {
  test('se ve marcado y no se puede elegir', async () => {
    await db.acabados.add({
      id: 'sin-precio',
      nombre: 'Gama fantasma',
      colorHex: '#000000',
      esBlanco: false,
      codigoPrecio: 'placa_gama_que_no_existe',
      confianzaPrecio: 'pendiente',
      origen: 'test',
    })

    const mueble = await nuevoMuebleDesde('m1', [])
    const p = await unPresupuesto([mueble])
    await montar(p.id, 'm1')

    const boton = within(radios('Acabado exterior')).getByRole('radio', { name: /Gama fantasma/ })
    expect(boton).toBeDisabled()
    expect(within(boton).getByText('Sin precio en la lista')).toBeInTheDocument()

    const usuario = userEvent.setup()
    await usuario.click(boton)

    // No cambio nada: el toque en un item deshabilitado no hace nada.
    expect((await muebleGuardado(p.id, 'm1'))?.acabadoExterior).not.toBe('sin-precio')
  })
})

// ─────────────────────────────────────────────────────────────────────────────
// Criterio 7: el interior que no se cobra
// ─────────────────────────────────────────────────────────────────────────────

describe('el aviso del acabado interior', () => {
  test('un interior que no es blanco avisa que no se cobra', async () => {
    const acabados = await db.acabados.toArray()
    const roble = acabados.find((a) => a.nombre === 'Roble dakar')
    if (!roble) throw new Error('falta el acabado de prueba')

    const mueble = await nuevoMuebleDesde('m1', [])
    const p = await unPresupuesto([mueble])
    await montar(p.id, 'm1')
    const usuario = userEvent.setup()

    expect(
      screen.queryByText(/todo lo que queda oculto se cobra como placa blanca/),
    ).not.toBeInTheDocument()

    await usuario.click(
      within(radios('Acabado interior')).getByRole('radio', { name: /Roble dakar/ }),
    )

    expect(
      await screen.findByText(/todo lo que queda oculto se cobra como placa blanca/),
    ).toBeInTheDocument()
  })
})

// ─────────────────────────────────────────────────────────────────────────────
// Criterio 8: los dos botones navegan
// ─────────────────────────────────────────────────────────────────────────────

describe('los dos botones de la barra', () => {
  test('"Agregar otro mueble" navega a crear un mueble nuevo', async () => {
    const mueble = await nuevoMuebleDesde('m1', [])
    const p = await unPresupuesto([mueble])
    await montar(p.id, 'm1')
    const usuario = userEvent.setup()

    await usuario.click(screen.getByRole('button', { name: 'Agregar otro mueble' }))

    expect(await screen.findByText('pantalla de mueble')).toBeInTheDocument()
  })

  test('"Ir al resumen" navega al resumen', async () => {
    const mueble = await nuevoMuebleDesde('m1', [])
    const p = await unPresupuesto([mueble])
    await montar(p.id, 'm1')
    const usuario = userEvent.setup()

    await usuario.click(screen.getByRole('button', { name: 'Ir al resumen' }))

    expect(await screen.findByText('pantalla de resumen')).toBeInTheDocument()
  })
})

// ─────────────────────────────────────────────────────────────────────────────
// Criterio 9: guardado automático
// ─────────────────────────────────────────────────────────────────────────────

describe('el guardado automático', () => {
  test('cada cambio queda guardado sin tocar nada más', async () => {
    const mueble = await nuevoMuebleDesde('m1', [])
    const p = await unPresupuesto([mueble])
    await montar(p.id, 'm1')
    const usuario = userEvent.setup()

    await usuario.click(within(grupo('Manijas')).getByRole('button', { name: 'No' }))
    await usuario.click(
      within(grupo('Cierre suave en los cajones')).getByRole('button', { name: 'Sí' }),
    )

    await waitFor(async () => {
      const guardado = await muebleGuardado(p.id, 'm1')
      expect(guardado?.llevaManijas).toBe(false)
      expect(guardado?.cierreSuaveCajones).toBe(true)
    })
  })
})
