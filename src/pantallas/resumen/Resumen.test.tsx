// @vitest-environment jsdom
import 'fake-indexeddb/auto'
import { beforeEach, describe, expect, test } from 'vitest'
import { cleanup, screen, waitFor, within } from '@testing-library/react'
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
import { cuerpoPorDefecto, MULTIPLICADOR_MANO_OBRA } from '../../motor/motor.ts'
import { muebleVacio, terminacionesPorDefecto } from '../mueble/logica.ts'
import { patrones } from '../../rutas/rutas'
import { limpiarBase, montarRuta } from '../../pruebas/montar.tsx'
import { cargarResumen } from './cargador.ts'
import { Resumen } from './Resumen.tsx'

/**
 * Lo que estos tests cubren y los puros no: que la pantalla lea TODOS los
 * muebles del presupuesto con el motor de verdad enchufado, que cada uno
 * mueva su propio total sin mover a los demás, que el redondeo mueva
 * bancarizado y tarjeta, y que modo cliente esconda lo interno.
 */
const rutas = [
  { path: patrones.resumen, element: <Resumen />, loader: cargarResumen },
  { path: patrones.inicio, element: <p>pantalla de inicio</p> },
]

function tramo(anchoEspacio: number, cuerpos: TramoGuardado['cuerpos'] = []): TramoGuardado {
  return {
    anchoEspacio,
    cuerpos,
    uniones: [],
    extremoIzq: 'oculto',
    extremoDer: 'oculto',
  }
}

/** Un mueble de bajo mesada, listo para cotizar, con un cuerpo de puertas. */
async function nuevoMueble(id: string, nombre: string, anchoEspacio: number): Promise<MuebleGuardado> {
  const acabados = await db.acabados.toArray()
  const terminaciones = terminacionesPorDefecto([], acabados)
  const base = muebleVacio(id, 'bajo_mesada', terminaciones)
  return {
    ...base,
    nombre,
    tramos: [tramo(anchoEspacio, [cuerpoPorDefecto('c1', 'puertas', anchoEspacio)])],
  }
}

async function unPresupuesto(muebles: MuebleGuardado[]) {
  const cliente = await crearCliente(db, { nombre: 'Milla Norma', tipo: 'particular' })
  const p0 = await crearPresupuesto(db, cliente.id)
  const { presupuesto } = await guardarPresupuesto(db, { ...p0, muebles })
  return presupuesto
}

async function montar(idPresupuesto: string) {
  const montado = await montarRuta(rutas, `/presupuesto/${idPresupuesto}/resumen`)
  await screen.findByRole('heading', { name: 'Resumen' })
  return montado
}

/** La sección de un mueble, acotada por su identificador. */
function seccionDe(nombreMueble: string) {
  const encabezado = screen.getByRole('heading', { name: new RegExp(nombreMueble) })
  const seccion = encabezado.closest('section')
  if (!seccion) throw new Error('no se encontró la sección del mueble')
  return within(seccion)
}

/** El número que se lee al lado de una etiqueta de fila de total. */
function filaDeTotal(etiqueta: string): number {
  const el = screen.getByText(etiqueta).parentElement
  if (!el) throw new Error(`no está la fila "${etiqueta}"`)
  const texto = within(el).getByText(/^\$[\d.]+$/).textContent ?? ''
  return Number(texto.replace(/[$.]/g, ''))
}

/** El total que se lee en la franja fija de arriba. */
function totalEnLaBarra(): number {
  const franja = screen.getByText('Total en efectivo').parentElement
  if (!franja) throw new Error('no está la franja del total')
  const texto = within(franja).getByText(/^\$[\d.]+$/).textContent ?? ''
  return Number(texto.replace(/[$.]/g, ''))
}

function efectivoDeLaSeccion(nombreMueble: string): number {
  const texto = seccionDe(nombreMueble).getByText(/Efectivo de este mueble/).textContent ?? ''
  return Number(texto.replace(/[^\d]/g, ''))
}

async function muebleGuardado(idPresupuesto: string, idMueble: string) {
  const presupuesto = await obtenerPresupuesto(db, idPresupuesto)
  return presupuesto?.muebles.find((m) => m.id === idMueble)
}

beforeEach(async () => {
  await limpiarBase()
  await sembrar(db)
})

// ─────────────────────────────────────────────────────────────────────────────
// Criterio 1: cada mueble con su propio desglose, descripción y multiplicador
// ─────────────────────────────────────────────────────────────────────────────

describe('una sección por mueble', () => {
  test('cada uno muestra su propia descripción editable, sus materiales y su multiplicador', async () => {
    const a = await nuevoMueble('a', 'Bajo mesada A', 90)
    const b = await nuevoMueble('b', 'Bajo mesada B', 120)
    const p = await unPresupuesto([a, b])
    await montar(p.id)

    const seccionA = seccionDe('Bajo mesada A')
    const seccionB = seccionDe('Bajo mesada B')

    expect(seccionA.getByLabelText('Descripción')).toBeInTheDocument()
    expect(seccionB.getByLabelText('Descripción')).toBeInTheDocument()

    expect(seccionA.getByLabelText('Multiplicador de mano de obra')).toHaveValue(
      String(MULTIPLICADOR_MANO_OBRA),
    )
    expect(seccionB.getByLabelText('Multiplicador de mano de obra')).toHaveValue(
      String(MULTIPLICADOR_MANO_OBRA),
    )

    // El desglose de materiales: al menos una fila de línea, además del header.
    expect(seccionA.getAllByRole('row').length).toBeGreaterThan(1)
    expect(seccionB.getAllByRole('row').length).toBeGreaterThan(1)
  })
})

// ─────────────────────────────────────────────────────────────────────────────
// Criterio 2: el multiplicador de un mueble no mueve a los demás
// ─────────────────────────────────────────────────────────────────────────────

describe('el multiplicador', () => {
  test('cambiarlo en un mueble mueve su total y el del presupuesto, sin mover al otro', async () => {
    const a = await nuevoMueble('a', 'Bajo mesada A', 90)
    const b = await nuevoMueble('b', 'Bajo mesada B', 120)
    const p = await unPresupuesto([a, b])
    await montar(p.id)
    const usuario = userEvent.setup()

    const totalAntes = totalEnLaBarra()
    const efectivoBAntes = efectivoDeLaSeccion('Bajo mesada B')

    const campo = seccionDe('Bajo mesada A').getByLabelText('Multiplicador de mano de obra')
    await usuario.clear(campo)
    await usuario.type(campo, '3')

    await waitFor(() => expect(totalEnLaBarra()).not.toBe(totalAntes))
    expect(efectivoDeLaSeccion('Bajo mesada B')).toBe(efectivoBAntes)

    await waitFor(async () => {
      expect((await muebleGuardado(p.id, 'a'))?.multiplicadorManoObra).toBe(3)
    })
  })
})

// ─────────────────────────────────────────────────────────────────────────────
// Criterio 3: el campo de redondeo arranca en la suma, con tres sugerencias
// ─────────────────────────────────────────────────────────────────────────────

describe('el campo de redondeo', () => {
  test('arranca en la suma de los efectivos y muestra hasta tres sugerencias tocables', async () => {
    const a = await nuevoMueble('a', 'Bajo mesada A', 90)
    const p = await unPresupuesto([a])
    await montar(p.id)

    const sinRedondear = filaDeTotal('Sin redondear')
    const campo = screen.getByLabelText('Efectivo') as HTMLInputElement
    expect(campo.value.replace(/\./g, '')).toBe(String(sinRedondear))

    const sugerencias = screen.getAllByRole('button', { name: /^\$[\d.]+$/ })
    expect(sugerencias.length).toBeGreaterThan(0)
    expect(sugerencias.length).toBeLessThanOrEqual(3)
  })

  // ───────────────────────────────────────────────────────────────────────────
  // Criterio 4: mueve bancarizado y tarjeta desde ese número
  // ───────────────────────────────────────────────────────────────────────────

  test('elegir una sugerencia mueve bancarizado y tarjeta, calculados desde ese número', async () => {
    const a = await nuevoMueble('a', 'Bajo mesada A', 90)
    const p = await unPresupuesto([a])
    await montar(p.id)
    const usuario = userEvent.setup()

    const boton = screen.getAllByRole('button', { name: /^\$[\d.]+$/ })[0]
    const monto = Number((boton.textContent ?? '').replace(/[$.]/g, ''))

    await usuario.click(boton)

    await waitFor(() => {
      expect(filaDeTotal('Bancarizado')).toBe(Math.round(monto * 1.21))
    })
    expect(filaDeTotal('Tarjeta en cuotas')).toBe(Math.round(Math.round(monto * 1.21) * 1.2))
  })

  // ───────────────────────────────────────────────────────────────────────────
  // Criterio 5: un multiplicador que cambia después no lo pisa en silencio
  // ───────────────────────────────────────────────────────────────────────────

  test('cambiar un multiplicador después de redondear a mano dispara un aviso, no lo pisa en silencio', async () => {
    const a = await nuevoMueble('a', 'Bajo mesada A', 90)
    const p = await unPresupuesto([a])
    await montar(p.id)
    const usuario = userEvent.setup()

    const boton = screen.getAllByRole('button', { name: /^\$[\d.]+$/ })[0]
    const montoElegido = Number((boton.textContent ?? '').replace(/[$.]/g, ''))
    await usuario.click(boton)

    await waitFor(() => expect(filaDeTotal('Bancarizado')).toBe(Math.round(montoElegido * 1.21)))

    expect(screen.queryByText(/quedó desactualizado/)).not.toBeInTheDocument()

    const campo = seccionDe('Bajo mesada A').getByLabelText('Multiplicador de mano de obra')
    await usuario.clear(campo)
    await usuario.type(campo, '3')

    expect(await screen.findByText(/quedó desactualizado/)).toBeInTheDocument()

    // No lo pisa: el campo elegido sigue mostrando lo que Fernando puso.
    const campoRedondeo = screen.getByLabelText('Efectivo') as HTMLInputElement
    expect(campoRedondeo.value.replace(/\./g, '')).toBe(String(montoElegido))
  })
})

// ─────────────────────────────────────────────────────────────────────────────
// Criterio 6: modo cliente
// ─────────────────────────────────────────────────────────────────────────────

describe('modo cliente', () => {
  test('oculta materiales y multiplicador en todos los muebles, deja ver descripciones y los tres totales', async () => {
    const a = await nuevoMueble('a', 'Bajo mesada A', 90)
    const b = await nuevoMueble('b', 'Bajo mesada B', 120)
    const p = await unPresupuesto([a, b])
    await montar(p.id)
    const usuario = userEvent.setup()

    await usuario.click(
      within(screen.getByRole('group', { name: 'Modo cliente' })).getByRole('button', {
        name: 'Sí',
      }),
    )

    expect(screen.queryByLabelText('Multiplicador de mano de obra')).not.toBeInTheDocument()
    expect(screen.queryByRole('table')).not.toBeInTheDocument()

    expect(seccionDe('Bajo mesada A').getByLabelText('Descripción')).toBeInTheDocument()
    expect(seccionDe('Bajo mesada B').getByLabelText('Descripción')).toBeInTheDocument()

    expect(screen.getByText('Efectivo')).toBeInTheDocument()
    expect(screen.getByText('Bancarizado')).toBeInTheDocument()
    expect(screen.getByText('Tarjeta en cuotas')).toBeInTheDocument()
    expect(screen.queryByText('Sin redondear')).not.toBeInTheDocument()
  })
})

// ─────────────────────────────────────────────────────────────────────────────
// Criterio 7: una descripción editada sobrevive a reabrir
// ─────────────────────────────────────────────────────────────────────────────

describe('la descripción editada', () => {
  test('persiste, y sobrevive a reabrir el presupuesto', async () => {
    const a = await nuevoMueble('a', 'Bajo mesada A', 90)
    const p = await unPresupuesto([a])
    await montar(p.id)
    const usuario = userEvent.setup()

    const campo = seccionDe('Bajo mesada A').getByLabelText('Descripción')
    await usuario.clear(campo)
    await usuario.type(campo, 'Descripción escrita a mano')

    await waitFor(async () => {
      expect((await muebleGuardado(p.id, 'a'))?.descripcion).toBe('Descripción escrita a mano')
    })

    // Se desmonta primero: dos pantallas montadas a la vez dan dos de cada
    // campo. Mismo patrón que mueble/Mueble.test.tsx.
    cleanup()
    await montar(p.id)

    expect(seccionDe('Bajo mesada A').getByLabelText('Descripción')).toHaveValue(
      'Descripción escrita a mano',
    )
  })
})

// ─────────────────────────────────────────────────────────────────────────────
// El guardado automático
// ─────────────────────────────────────────────────────────────────────────────

describe('el guardado automático', () => {
  test('el redondeo elegido queda guardado sin tocar nada más', async () => {
    const a = await nuevoMueble('a', 'Bajo mesada A', 90)
    const p = await unPresupuesto([a])
    await montar(p.id)
    const usuario = userEvent.setup()

    const boton = screen.getAllByRole('button', { name: /^\$[\d.]+$/ })[0]
    const monto = Number((boton.textContent ?? '').replace(/[$.]/g, ''))
    await usuario.click(boton)

    await waitFor(async () => {
      const guardado = await obtenerPresupuesto(db, p.id)
      expect(guardado?.totalCobrado).toBe(monto)
    })
  })
})
