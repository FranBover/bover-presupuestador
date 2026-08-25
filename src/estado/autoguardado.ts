// Guardado automatico. ESPECIFICACION 6.10: se guarda en cada cambio, porque el
// cliente lo va a interrumpir.
//
// Es un modulo comun que se suscribe al store con subscribe, sin React. Zustand
// funciona fuera de componentes, asi que esto se testea sin montar nada.

/**
 * Cuanto se espera desde el ultimo cambio antes de escribir.
 *
 * No hay ningun numero documentado para esto, asi que va razonado:
 *
 * - Por debajo de ~300 ms se escribe a mitad de un numero. Tipeando un ancho de
 *   "120" se guardaria en "1", en "12" y en "120": tres escrituras para un dato.
 * - Por encima de ~1 s, la ventana entre "lo escribi" y "quedo guardado" empieza
 *   a ser larga de verdad. El caso de irse a segundo plano ya esta cubierto por
 *   el volcado del ciclo de vida, pero una caida dura de Safari no avisa nada, y
 *   ahi lo unico que protege es que la ventana sea corta.
 *
 * 400 ms cae en el medio: es mas que el hueco entre dos teclas de alguien
 * tipeando rapido (unos 150-250 ms), asi que un numero entero colapsa en una
 * sola escritura, y es lo bastante corto como para que cualquier pausa para
 * mirar al cliente ya deje todo guardado.
 */
export const ESPERA_AUTOGUARDADO_MS = 400

/**
 * De donde salen las senales de "la app se va a segundo plano".
 *
 * Se inyecta para poder testearlo sin navegador, y para tener un solo lugar
 * donde vive la lista de eventos.
 */
export interface CicloDeVida {
  /** Registra el escucha y devuelve como darlo de baja. */
  alIrseAlFondo(fn: () => void): () => void
}

/**
 * visibilitychange a hidden y pagehide.
 *
 * En iOS esto NO es opcional. Cuando entra una llamada o Fernando cambia de
 * app, Safari suspende la PWA y el debounce pendiente se muere con ella. Sin
 * este volcado, "guardado automatico" es mentira justo en el escenario para el
 * que se diseno.
 *
 * beforeunload no se usa: en iOS no es confiable.
 */
export const cicloDelNavegador: CicloDeVida = {
  alIrseAlFondo(fn) {
    const porVisibilidad = () => {
      if (document.visibilityState === 'hidden') fn()
    }
    document.addEventListener('visibilitychange', porVisibilidad)
    window.addEventListener('pagehide', fn)
    return () => {
      document.removeEventListener('visibilitychange', porVisibilidad)
      window.removeEventListener('pagehide', fn)
    }
  },
}

/** Lo minimo que se le pide a un store de Zustand. */
export interface StoreObservable<T> {
  getState(): T
  subscribe(escucha: (estado: T, anterior: T) => void): () => void
}

export interface OpcionesAutoguardado<T> {
  store: StoreObservable<T>
  guardar: (estado: T) => void | Promise<void>
  /** Si devuelve false, ese cambio no dispara guardado. */
  interesa?: (estado: T, anterior: T) => boolean
  esperaMs?: number
  ciclo?: CicloDeVida
}

export interface Autoguardado {
  /** Escribe ya lo que haya pendiente. Resuelve cuando termino de escribirse. */
  volcar(): Promise<void>
  /** Si hay un cambio esperando a ser escrito. */
  hayPendiente(): boolean
  /** Cuantas veces se llamo a guardar. Para tests y para diagnostico. */
  escrituras(): number
  detener(): void
}

export function iniciarAutoguardado<T>(opciones: OpcionesAutoguardado<T>): Autoguardado {
  const { store, guardar, interesa, esperaMs = ESPERA_AUTOGUARDADO_MS, ciclo } = opciones

  let temporizador: ReturnType<typeof setTimeout> | null = null
  let pendiente = false
  let escrituras = 0
  // Las escrituras se encolan una atras de otra: nunca hay dos a la vez.
  let cola: Promise<void> = Promise.resolve()

  function cancelarTemporizador() {
    if (temporizador !== null) {
      clearTimeout(temporizador)
      temporizador = null
    }
  }

  function volcar(): Promise<void> {
    cancelarTemporizador()
    cola = cola.then(async () => {
      // El while es la segunda garantia: si entro un cambio mientras se estaba
      // escribiendo, pendiente vuelve a quedar en true y se da otra vuelta.
      // Nunca se pierde el ultimo cambio.
      while (pendiente) {
        pendiente = false
        escrituras++
        await guardar(store.getState())
      }
    })
    return cola
  }

  function agendar() {
    pendiente = true
    cancelarTemporizador()
    temporizador = setTimeout(() => {
      temporizador = null
      void volcar()
    }, esperaMs)
  }

  const desuscribir = store.subscribe((estado, anterior) => {
    if (interesa && !interesa(estado, anterior)) return
    agendar()
  })

  // Se registra una sola vez, al arrancar.
  const darDeBajaCiclo = ciclo?.alIrseAlFondo(() => {
    void volcar()
  })

  return {
    volcar,
    hayPendiente: () => pendiente,
    escrituras: () => escrituras,
    detener() {
      cancelarTemporizador()
      desuscribir()
      darDeBajaCiclo?.()
    },
  }
}
