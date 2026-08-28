import { useEffect, useRef, useState } from 'react'
import { createStore, useStore, type StoreApi } from 'zustand'
import { cicloDelNavegador, iniciarAutoguardado } from './autoguardado.ts'

// El cableado de React del guardado automatico, en un solo lugar.
//
// `autoguardado.ts` sigue sin saber nada de React —se suscribe al store con
// `subscribe` y se testea sin montar nada— y este archivo es el puente. Por eso
// son dos archivos y no uno.
//
// Se llama useX y no usarX, contra el vocabulario en castellano del resto del
// proyecto, por el mismo motivo que los hooks de `barra.ts`:
// react-hooks/rules-of-hooks reconoce los hooks propios por el prefijo "use" y
// en castellano no los ve. El prefijo es una marca del protocolo de React, como
// el `on` de los manejadores, no vocabulario del dominio.
//
// ─────────────────────────────────────────────────────────────────────────────
// Por que existe
//
// Las pantallas 2, 3 y 4 tenian las mismas cuarenta lineas copiadas: crear un
// store vanilla, suscribirlo, arrancar el autoguardado con el ciclo del
// navegador, y volcar al desmontar. En la 3.2 dije que con la segunda copia
// convenia sacarlo a un hook; con la tercera ya era peor no hacerlo. Lo unico
// que cambiaba entre las tres era la funcion `persistir`.
// ─────────────────────────────────────────────────────────────────────────────

export interface OpcionesDePantallaGuardada<T> {
  /** El estado inicial. Se llama UNA sola vez, al montar. */
  inicial: () => T
  /** Que hacer con el estado cuando toca escribir. */
  guardar: (estado: T) => void | Promise<void>
  /** Si devuelve false, ese cambio no dispara guardado. */
  interesa?: (ahora: T, antes: T) => boolean
}

export interface PantallaGuardada<T> {
  /** El estado, ya suscripto: la pantalla se vuelve a pintar cuando cambia. */
  estado: T
  /** El store, para `setState` y `getState`. */
  store: StoreApi<T>
  /** Escribe ya lo que haya pendiente. Se llama antes de navegar. */
  volcar: () => Promise<void>
}

/**
 * Un store propio de la pantalla que se guarda solo.
 *
 * El store es vanilla y no `useState` porque `iniciarAutoguardado` pide
 * `getState` y `subscribe`, que el estado de React no da. Vive y muere con la
 * pantalla: no hay nada global.
 *
 * **`guardar` e `interesa` se leen de una referencia que se actualiza en cada
 * render**, asi que pueden ser funciones nuevas cada vez sin que eso reinicie el
 * autoguardado. Sin esa referencia habria que memoizarlas en cada pantalla, y
 * olvidarse de una sola dependencia significaria reiniciar el guardado —o sea
 * volcar y volver a suscribir— en cada tecla.
 */
export function useAutoguardado<T>(opciones: OpcionesDePantallaGuardada<T>): PantallaGuardada<T> {
  const [store] = useState(() => createStore<T>(opciones.inicial))
  const estado = useStore(store)

  // Lo ultimo que le pasaron, sin que cambiar de funcion reinicie nada.
  //
  // Se actualiza en un efecto sin dependencias y no durante el render, que es lo
  // que pide react-hooks/refs. Llega a tiempo igual: lo unico que lee esta
  // referencia es el guardado, que corre 400 ms despues de un cambio o al salir
  // de la pantalla, y los dos momentos son posteriores al efecto.
  const ultimas = useRef(opciones)
  useEffect(() => {
    ultimas.current = opciones
  })

  const volcar = useRef<() => Promise<void>>(() => Promise.resolve())

  useEffect(() => {
    const auto = iniciarAutoguardado<T>({
      store,
      guardar: (actual) => ultimas.current.guardar(actual),
      interesa: (ahora, antes) => ultimas.current.interesa?.(ahora, antes) ?? true,
      // El volcado del ciclo de vida. En iOS no es opcional: si entra una
      // llamada mientras Fernando escribe, Safari suspende la app y el debounce
      // pendiente se muere con ella.
      ciclo: cicloDelNavegador,
    })
    volcar.current = auto.volcar

    return () => {
      // Salir de la pantalla tambien vuelca: el gesto de volver de iOS no pasa
      // por ningun boton y no puede perder lo ultimo que se escribio.
      void auto.volcar().then(() => auto.detener())
    }
  }, [store])

  return { estado, store, volcar: () => volcar.current() }
}
