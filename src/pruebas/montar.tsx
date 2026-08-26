import '@testing-library/jest-dom/vitest'
import { render, type RenderResult } from '@testing-library/react'
import { createMemoryRouter, RouterProvider, type RouteObject } from 'react-router-dom'
import { db } from '../datos/db.ts'

// Ayudantes de los tests de componente. Este archivo no lleva
// @vitest-environment: lo lleva cada test que lo importa.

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
