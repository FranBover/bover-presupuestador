import { describe, expect, test } from 'vitest'
import { create } from 'zustand'
import { ESPERA_AUTOGUARDADO_MS, iniciarAutoguardado, type CicloDeVida } from './autoguardado.ts'

// Timers reales con una espera chica. Mezclar temporizadores falsos con las
// promesas de IndexedDB es una fuente de tests que pasan por casualidad.
const ESPERA = 20
const dormir = (ms: number) => new Promise((r) => setTimeout(r, ms))

interface Prueba {
  ancho: number
  nombre: string
  poner: (ancho: number) => void
  renombrar: (nombre: string) => void
}

function storeDePrueba() {
  return create<Prueba>((set) => ({
    ancho: 0,
    nombre: '',
    poner: (ancho) => set({ ancho }),
    renombrar: (nombre) => set({ nombre }),
  }))
}

/** Un ciclo de vida de mentira, para disparar el volcado a mano. */
function cicloFalso() {
  const escuchas: (() => void)[] = []
  const ciclo: CicloDeVida = {
    alIrseAlFondo(fn) {
      escuchas.push(fn)
      return () => {
        const i = escuchas.indexOf(fn)
        if (i >= 0) escuchas.splice(i, 1)
      }
    },
  }
  return {
    ciclo,
    cuantosEscuchas: () => escuchas.length,
    irseAlFondo: () => escuchas.forEach((fn) => fn()),
  }
}

describe('guardado automatico', () => {
  test('el valor por defecto de la espera esta razonado y es corto', () => {
    expect(ESPERA_AUTOGUARDADO_MS).toBe(400)
    expect(ESPERA_AUTOGUARDADO_MS).toBeGreaterThan(250)
    expect(ESPERA_AUTOGUARDADO_MS).toBeLessThan(1000)
  })

  test('agrupa varios cambios seguidos en una sola escritura', async () => {
    const store = storeDePrueba()
    const escrito: number[] = []
    const auto = iniciarAutoguardado({
      store,
      esperaMs: ESPERA,
      guardar: (e: Prueba) => {
        escrito.push(e.ancho)
      },
    })

    // Tipeando "120": tres cambios en menos de lo que dura la espera.
    store.getState().poner(1)
    store.getState().poner(12)
    store.getState().poner(120)

    await dormir(ESPERA * 3)

    expect(auto.escrituras()).toBe(1)
    expect(escrito).toStrictEqual([120])
    auto.detener()
  })

  test('dos rafagas separadas son dos escrituras', async () => {
    const store = storeDePrueba()
    const auto = iniciarAutoguardado({ store, esperaMs: ESPERA, guardar: () => {} })

    store.getState().poner(1)
    await dormir(ESPERA * 3)
    store.getState().poner(2)
    await dormir(ESPERA * 3)

    expect(auto.escrituras()).toBe(2)
    auto.detener()
  })

  test('un visibilitychange a hidden escribe el cambio pendiente antes de perderlo', async () => {
    const store = storeDePrueba()
    const { ciclo, irseAlFondo } = cicloFalso()
    const escrito: number[] = []
    const auto = iniciarAutoguardado({
      store,
      ciclo,
      // Espera larga a proposito: sin el volcado, este cambio no se escribe.
      esperaMs: 10_000,
      guardar: (e: Prueba) => {
        escrito.push(e.ancho)
      },
    })

    store.getState().poner(120)
    expect(auto.hayPendiente()).toBe(true)
    expect(escrito).toStrictEqual([])

    // Entra una llamada y Safari suspende la PWA.
    irseAlFondo()
    await auto.volcar()

    expect(escrito).toStrictEqual([120])
    expect(auto.hayPendiente()).toBe(false)
    auto.detener()
  })

  test('sin nada pendiente, irse al fondo no escribe de mas', async () => {
    const store = storeDePrueba()
    const { ciclo, irseAlFondo } = cicloFalso()
    const auto = iniciarAutoguardado({ store, ciclo, esperaMs: ESPERA, guardar: () => {} })

    irseAlFondo()
    await auto.volcar()
    expect(auto.escrituras()).toBe(0)
    auto.detener()
  })

  test('un cambio que llega mientras se escribe no se pierde', async () => {
    const store = storeDePrueba()
    const escrito: number[] = []

    const auto = iniciarAutoguardado({
      store,
      esperaMs: ESPERA,
      // Escritura lenta, para que entre un cambio mientras esta en vuelo.
      guardar: async (e: Prueba) => {
        escrito.push(e.ancho)
        await dormir(ESPERA * 4)
      },
    })

    store.getState().poner(1)
    await dormir(ESPERA * 2)
    // La escritura de 1 arranco y todavia no termino.
    expect(escrito).toStrictEqual([1])

    // Entra otro cambio con la escritura anterior en vuelo.
    store.getState().poner(2)
    await dormir(ESPERA * 2)
    expect(escrito).toStrictEqual([1])

    await auto.volcar()

    // Se reagendo solo al terminar la primera: no se perdio.
    expect(escrito).toStrictEqual([1, 2])
    expect(auto.escrituras()).toBe(2)
    auto.detener()
  })

  test('`interesa` deja pasar solo los cambios que importan', async () => {
    const store = storeDePrueba()
    const auto = iniciarAutoguardado({
      store,
      esperaMs: ESPERA,
      guardar: () => {},
      interesa: (e, anterior) => e.ancho !== anterior.ancho,
    })

    store.getState().renombrar('otro nombre')
    await dormir(ESPERA * 3)
    expect(auto.escrituras()).toBe(0)

    store.getState().poner(5)
    await dormir(ESPERA * 3)
    expect(auto.escrituras()).toBe(1)
    auto.detener()
  })

  test('los escuchas del ciclo de vida se registran una vez y se dan de baja', async () => {
    const store = storeDePrueba()
    const { ciclo, cuantosEscuchas } = cicloFalso()
    const auto = iniciarAutoguardado({ store, ciclo, esperaMs: ESPERA, guardar: () => {} })
    expect(cuantosEscuchas()).toBe(1)
    auto.detener()
    expect(cuantosEscuchas()).toBe(0)
  })

  test('despues de detener, un cambio ya no escribe', async () => {
    const store = storeDePrueba()
    const auto = iniciarAutoguardado({ store, esperaMs: ESPERA, guardar: () => {} })
    auto.detener()
    store.getState().poner(9)
    await dormir(ESPERA * 3)
    expect(auto.escrituras()).toBe(0)
  })
})
