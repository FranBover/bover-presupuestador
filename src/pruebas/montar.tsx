import '@testing-library/jest-dom/vitest'
import { afterEach } from 'vitest'
import { cleanup, render, type RenderResult } from '@testing-library/react'
import { createMemoryRouter, RouterProvider, type RouteObject } from 'react-router-dom'
import { db } from '../datos/db.ts'

// Ayudantes de los tests de componente. Este archivo no lleva
// @vitest-environment: lo lleva cada test que lo importa.

// Testing Library desmonta sola despues de cada test, pero solo si encuentra el
// afterEach global, y este proyecto no usa globals: true a proposito. Sin esto,
// cada test se monta encima del anterior y todas las consultas encuentran dos
// de todo. Se registra aca para que ningun archivo de test tenga que acordarse.
afterEach(cleanup)

/**
 * jsdom no trae ResizeObserver. La barra lo usa para medirse, y aunque el
 * codigo ya sobrevive sin el, con este doble se ejercita el camino de verdad en
 * vez del de respaldo.
 */
class ResizeObserverDePrueba {
  constructor(private readonly alMedir: () => void) {}
  observe() {
    this.alMedir()
  }
  unobserve() {}
  disconnect() {}
}

if (typeof globalThis.ResizeObserver === 'undefined') {
  globalThis.ResizeObserver = ResizeObserverDePrueba as unknown as typeof ResizeObserver
}

/**
 * jsdom tampoco trae scrollIntoView: no hace layout, asi que no tiene que
 * scrollear a ningun lado.
 *
 * Sin esto, useCentrarAlEnfocar tira dentro de un setTimeout cada vez que un
 * test enfoca un campo. Nadie puede agarrar esa excepcion —no esta en la pila
 * de nadie— asi que Vitest la cuenta como error suelto y sale con codigo 1
 * aunque todas las pruebas pasen. Es lo que le estaba pasando a la pantalla 1
 * desde la 3.1, con dos errores que no se veian entre los 274 en verde.
 *
 * Va como doble de prueba y no como guarda en barra.ts, al reves que el
 * ResizeObserver: scrollIntoView existe en todos los navegadores desde siempre,
 * asi que una guarda ahi seria codigo muerto que finge cubrir algo.
 */
if (typeof Element.prototype.scrollIntoView !== 'function') {
  Element.prototype.scrollIntoView = function scrollIntoView() {}
}

/**
 * Deja la base como recien instalada. Los componentes importan el `db`
 * singleton, asi que se vacia entre test y test en vez de crear una base nueva.
 */
export async function limpiarBase() {
  await Promise.all([
    db.clientes.clear(),
    db.presupuestos.clear(),
    db.listasPrecios.clear(),
    db.acabados.clear(),
  ])
}

/**
 * Monta una pantalla con su loader, dentro de un router de memoria.
 *
 * El router de memoria y no el del navegador porque jsdom no tiene historial de
 * verdad, y porque asi cada test arranca en la ruta que quiere.
 */
export async function montarRuta(
  rutas: RouteObject[],
  inicial = '/',
): Promise<RenderResult & { router: ReturnType<typeof createMemoryRouter> }> {
  const router = createMemoryRouter(rutas, { initialEntries: [inicial] })
  const resultado = render(<RouterProvider router={router} />)
  // El loader corre antes del primer render util: se espera a que termine.
  await esperarA(() => router.state.initialized)
  return { ...resultado, router }
}

/** Espera hasta que la condicion se cumpla, o falla. */
export async function esperarA(condicion: () => boolean, ms = 2000) {
  const limite = Date.now() + ms
  while (!condicion()) {
    if (Date.now() > limite) throw new Error('La condicion no se cumplio a tiempo')
    await new Promise((r) => setTimeout(r, 10))
  }
}
