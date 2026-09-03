import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import * as THREE from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'
import { IconoOjo } from '../componentes/IconoOjo.tsx'
import {
  anchoOcupado,
  piezasDeMueble,
  type Cuerpo,
  type Material,
  type Mueble,
  type Pieza,
  type TipoCuerpo,
} from '../motor/motor.ts'
import { anguloDelSegundoTramo } from '../datos/conversion.ts'
import type { Acabado, OrientacionEsquina } from '../datos/tipos.ts'

/**
 * Componente por defecto: es el que llega con `lazy()` desde Vista3D.tsx, así
 * que este archivo —y con él Three.js entero, addons incluidos— solo se
 * descarga cuando Fernando toca "Ver en 3D". `index.js` no lo ve.
 *
 * Es el puerto de `vista-previa-3d.html`: misma cámara, mismas luces, mismos
 * controles, mismo render bajo demanda. Lo que cambia es de dónde salen las
 * piezas —acá de `piezasDeMueble(mueble)`, con el mueble de verdad, no de un
 * mueble de prueba fijo— y que ahora suma despiece, aislar, abrir puertas, el
 * acabado real, la captura para el PDF y el giro del segundo tramo en un
 * mueble en L.
 */

/** Las piezas blancas y de fondo no corresponden a ningún acabado elegible:
 *  CLAUDE.md y DECISIONES-TECNICAS §5 son explícitos en que el interior se
 *  cobra siempre como placa blanca, sea cual sea el acabado interior que
 *  Fernando haya puesto. Pintar esas piezas con el acabado interior real
 *  mostraría un color que no es el que se está cobrando. */
const COLOR_BLANCA = 0xf2f1ed
const COLOR_FONDO = 0xd8d3c8
/** Si el acabado exterior no se pudo resolver —mismo caso que
 *  `acabado_exterior_desconocido` en conversion.ts—, la escena no se queda
 *  sin color: usa este tono neutro en vez de romperse. */
const COLOR_REVESTIDA_POR_DEFECTO = 0xa87f4e

const NOMBRE_DE_TIPO: Record<TipoCuerpo, string> = {
  puertas: 'Puertas',
  cajones: 'Cajones',
  estanteria: 'Estantería',
  bajo_pileta: 'Bajo pileta',
  hueco: 'Hueco',
  esquinero: 'Rincón',
}

const ETIQUETA_DESPIECE = 'Despiece'
const ETIQUETA_AISLAR = 'Aislar sección'
const VER_TODO = 'Ver todo'
const PISTA_PUERTAS = 'Tocá una puerta para abrirla'
const ABRIR_PUERTAS = 'Abrir puertas'
const CERRAR_PUERTAS = 'Cerrar puertas'
const ADJUNTAR_AL_PDF = 'Adjuntar al PDF'
const ADJUNTADA_AL_PDF = 'Adjuntada al PDF'
const SEGUNDOS_DE_LA_CONFIRMACION = 2000
const OCULTAR_CONTROLES = 'Ocultar controles'
const MOSTRAR_CONTROLES = 'Mostrar controles'

/** Cuánto se abre una puerta, sugerido: una bisagra de mueble no pasa de acá. */
const ANGULO_PUERTA_ABIERTA = THREE.MathUtils.degToRad(100)
const DURACION_PUERTA_MS = 380

interface Caja3D {
  minX: number
  maxX: number
  minY: number
  maxY: number
  minZ: number
  maxZ: number
}

/**
 * Gira un punto (x, z) alrededor del origen, en el plano horizontal. Mismo
 * `Ry(θ)` que ya usan las puertas para girar sobre su bisagra, acá aplicado
 * al mueble entero para el segundo tramo de una esquina.
 */
function rotarXZ(x: number, z: number, angulo: number): [number, number] {
  if (angulo === 0) return [x, z]
  const cos = Math.cos(angulo)
  const sin = Math.sin(angulo)
  return [x * cos + z * sin, -x * sin + z * cos]
}

/** El giro y la traslación de mundo que le tocan a una pieza. Ver `origenDeTramo`. */
interface Transformo {
  angulo: number
  ox: number
  oz: number
}

function puntoMundo(x: number, z: number, t: Transformo): [number, number] {
  const [rx, rz] = rotarXZ(x, z, t.angulo)
  return [rx + t.ox, rz + t.oz]
}

/**
 * La caja envolvente, en coordenadas de mundo. `transformo` gira y traslada
 * cada pieza antes de acumularla: sin esto, el segundo tramo de una
 * esquina —que gira 90° y se traslada, ver `origenDeTramo`— se mediría con
 * su ancho y su profundidad cambiados de eje y en el lugar que no es, y el
 * encuadre de la cámara saldría mal para cualquier mueble en L.
 *
 * Girar de a 90° exactos alcanza con dos esquinas opuestas de la caja: una
 * caja con los ejes alineados sigue con los ejes alineados despues de un
 * giro de 90/180/270°, asi que no hace falta rotar las cuatro.
 */
function cajaEnvolvente(piezas: Pieza[], transformo: (pieza: Pieza) => Transformo): Caja3D {
  const caja: Caja3D = { minX: 0, maxX: 0, minY: 0, maxY: 0, minZ: 0, maxZ: 0 }
  piezas.forEach((p, i) => {
    const { x, y, z, w, h, d } = p.caja
    const t = transformo(p)
    const [x1, z1] = puntoMundo(x, z, t)
    const [x2, z2] = puntoMundo(x + w, z + d, t)
    const minX = Math.min(x1, x2)
    const maxX = Math.max(x1, x2)
    const minZ = Math.min(z1, z2)
    const maxZ = Math.max(z1, z2)
    if (i === 0) {
      caja.minX = minX
      caja.maxX = maxX
      caja.minY = y
      caja.maxY = y + h
      caja.minZ = minZ
      caja.maxZ = maxZ
      return
    }
    caja.minX = Math.min(caja.minX, minX)
    caja.maxX = Math.max(caja.maxX, maxX)
    caja.minY = Math.min(caja.minY, y)
    caja.maxY = Math.max(caja.maxY, y + h)
    caja.minZ = Math.min(caja.minZ, minZ)
    caja.maxZ = Math.max(caja.maxZ, maxZ)
  })
  return caja
}

/**
 * Las secciones del mueble, para el selector de aislar.
 *
 * "Sección" y no "cuerpo": CLAUDE.md pide no exponer esa palabra en la
 * interfaz. Cuando el mismo tipo se repite —dos cuerpos de puertas, por
 * ejemplo— se numeran, porque "Puertas" sin más no distingue cuál es cuál.
 */
function etiquetasDeSecciones(cuerpos: Cuerpo[]): { id: string; etiqueta: string }[] {
  const totalPorTipo = new Map<TipoCuerpo, number>()
  cuerpos.forEach((c) => totalPorTipo.set(c.tipo, (totalPorTipo.get(c.tipo) ?? 0) + 1))

  const vistos = new Map<TipoCuerpo, number>()
  return cuerpos.map((c) => {
    const total = totalPorTipo.get(c.tipo) ?? 1
    if (total === 1) return { id: c.id, etiqueta: NOMBRE_DE_TIPO[c.tipo] }
    const numero = (vistos.get(c.tipo) ?? 0) + 1
    vistos.set(c.tipo, numero)
    return { id: c.id, etiqueta: `${NOMBRE_DE_TIPO[c.tipo]} ${numero}` }
  })
}

/** Suaviza el final del giro de la puerta, para que no frene en seco. */
function facilitarSalida(t: number): number {
  return 1 - Math.pow(1 - t, 3)
}

interface PiezaRegistrada {
  cuerpoId: string
  /** El objeto que se mueve con el despiece: el mesh, o el pivote si es una puerta. */
  objeto: THREE.Object3D
  posOriginal: THREE.Vector3
  /** Unitario, desde el centro del mueble hacia la pieza. */
  direccion: THREE.Vector3
}

interface InfoPuerta {
  pivote: THREE.Group
  abierta: boolean
  /**
   * El ángulo de reposo (cerrada) y el de apertura, en radianes absolutos —no
   * relativos a la bisagra—. Para el primer tramo son 0 y ±100°; para el
   * segundo tramo de una esquina llevan sumado el giro de ese tramo, así que
   * la puerta sigue abriendo hacia afuera de su propia pared aunque esa
   * pared esté rotada 90°.
   */
  cerrado: number
  abierto: number
  cancelar: (() => void) | null
}

interface ApiEscena {
  aplicarDespiece: (k: number) => void
  aplicarAislado: (cuerpoId: string | null) => void
  aplicarPuertas: (abrir: boolean) => void
  /** El PNG del cuadro actual, con el ángulo y el despiece que haya puesto
   *  Fernando. Ver la nota técnica sobre `preserveDrawingBuffer` más abajo. */
  capturarPNG: () => string
}

export default function Escena3D({
  mueble,
  acabadoExterior,
  orientacionEsquina,
  alAdjuntarCaptura,
}: {
  mueble: Mueble
  /** El acabado real del exterior, para pintar las piezas revestidas. Puede
   *  faltar si el id guardado ya no está en el catálogo — mismo caso límite
   *  que ya contempla `aMuebleDelMotor`. */
  acabadoExterior: Acabado | undefined
  /** Solo importa con dos tramos —un mueble en L—. Ver `anguloDelSegundoTramo`. */
  orientacionEsquina: OrientacionEsquina | undefined
  alAdjuntarCaptura: (dataUrlPng: string) => void
}) {
  const referenciaCanvas = useRef<HTMLCanvasElement>(null)
  const apiRef = useRef<ApiEscena | null>(null)
  const cronometroCapturaRef = useRef<number | null>(null)

  const [despiece, setDespiece] = useState(0)
  const [aislado, setAislado] = useState<string | null>(null)
  const [puertasAbiertas, setPuertasAbiertas] = useState(false)
  const [capturaConfirmada, setCapturaConfirmada] = useState(false)
  // El panel tapa el modelo en muebles chicos o en telefonos angostos. Se
  // puede colapsar entero, dejando el canvas limpio, y el boton que lo hace
  // sigue visible siempre para poder volver a mostrarlo.
  const [panelVisible, setPanelVisible] = useState(true)

  // El aviso de "Adjuntada al PDF" se apaga solo. Mismo patron que el
  // "cuanto se movio" de TotalEnVivo en cuerpos/Cuerpos.tsx.
  useEffect(() => {
    return () => {
      if (cronometroCapturaRef.current !== null) window.clearTimeout(cronometroCapturaRef.current)
    }
  }, [])

  useEffect(() => {
    const canvas = referenciaCanvas.current
    const contenedor = canvas?.parentElement
    if (!canvas || !contenedor) return

    const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true })
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2))
    renderer.shadowMap.enabled = true
    // `PCFSoftShadowMap` del prototipo esta deprecado desde tres versiones
    // mas nuevo que el 0.160 con el que se escribio: la propia libreria avisa
    // por consola y cae a `PCFShadowMap`, sin sombra suave. El reemplazo
    // oficial es este.
    renderer.shadowMap.type = THREE.VSMShadowMap
    renderer.toneMapping = THREE.ACESFilmicToneMapping
    renderer.toneMappingExposure = 1.05

    const scene = new THREE.Scene()
    const pmrem = new THREE.PMREMGenerator(renderer)
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture

    const camera = new THREE.PerspectiveCamera(38, 1, 1, 3000)

    const controls = new OrbitControls(camera, canvas)
    controls.enableDamping = true
    controls.dampingFactor = 0.08
    controls.minPolarAngle = 0.25
    controls.maxPolarAngle = Math.PI / 2 - 0.03

    scene.add(new THREE.HemisphereLight(0xffffff, 0xcfcabf, 0.85))
    const sol = new THREE.DirectionalLight(0xfff6e8, 1.5)
    sol.position.set(150, 260, 190)
    sol.castShadow = true
    sol.shadow.mapSize.set(2048, 2048)
    sol.shadow.bias = -0.0012
    scene.add(sol)
    const relleno = new THREE.DirectionalLight(0xffffff, 0.35)
    relleno.position.set(-180, 90, -120)
    scene.add(relleno)

    const suelo = new THREE.Mesh(
      new THREE.PlaneGeometry(1600, 1600),
      new THREE.ShadowMaterial({ opacity: 0.16 }),
    )
    suelo.rotation.x = -Math.PI / 2
    suelo.receiveShadow = true
    scene.add(suelo)

    const grupo = new THREE.Group()
    scene.add(grupo)

    const matBorde = new THREE.LineBasicMaterial({
      color: 0x000000,
      transparent: true,
      opacity: 0.2,
    })
    const geometrias: THREE.BufferGeometry[] = []
    const materiales: THREE.Material[] = []
    const registro: PiezaRegistrada[] = []
    const infoPuertas = new Map<THREE.Object3D, InfoPuerta>()
    const objetosDePuertas: THREE.Object3D[] = []

    const piezas = piezasDeMueble(mueble)

    // El giro del segundo tramo, para el mueble en L. `piezasDeMueble`
    // concatena los tramos sin ningun offset entre ellos —cada uno arranca
    // en su propio x=0—, asi que sin esto un esquinero se dibuja como una
    // linea recta. `tramoDeCuerpo` es lo que le falta a `Pieza`: el motor no
    // guarda de que tramo salio cada una, pero `mueble.tramos` si lo sabe.
    const tramoDeCuerpo = new Map<string, number>()
    const cuerpoPorId = new Map<string, Cuerpo>()
    mueble.tramos.forEach((tramo, indiceTramo) => {
      tramo.cuerpos.forEach((cuerpo) => {
        tramoDeCuerpo.set(cuerpo.id, indiceTramo)
        cuerpoPorId.set(cuerpo.id, cuerpo)
      })
    })
    const esEnL = mueble.tramos.length === 2
    const anguloTramo2 = esEnL ? anguloDelSegundoTramo(orientacionEsquina) : 0

    // Dónde ancla el segundo tramo, además de cuánto gira. El tramo 1 (el
    // del esquinero) nunca se mueve.
    //
    // "Izquierda" gira -90° y ancla en el vértice del esquinero (x=0, z=0
    // del tramo 1, motor.ts `esVerticeDeEsquina`): con ese signo, el ANCHO
    // del tramo 2 se proyecta hacia +Z —se aleja de la pared del tramo 1,
    // arrancando justo del vertice— y su PROFUNDIDAD hacia -X —se aleja del
    // tramo 1 hacia el lado que no pisa nada—. Las dos caras que se tocan
    // (el lado sin lateral del esquinero, x=0 del tramo 1 en Z ∈
    // [0, profundidad], contra el fondo del tramo 2, X=0 en Z ∈
    // [0, anchoOcupado(tramo2)]) quedan en el mismo plano de verdad, no solo
    // tocandose en un punto.
    //
    // "Derecha" (el default) gira +90°, el signo opuesto, y con ESE giro la
    // profundidad del tramo 2 se proyecta hacia +X en vez de -X: anclado en
    // el mismo vértice se superpondría con el propio esquinero (mismo rango
    // de X que el tramo 1). Por eso ancla en cambio en el otro extremo del
    // tramo 1 en X —`anchoOcupado(tramo1)`, el final de esa pared, un lugar
    // que no pisa nada— y, para que las caras se toquen a lo largo de un
    // borde y no en un solo punto, en el ancho ENTERO del tramo 2 en Z: así
    // la cara de atrás del tramo 2 (x local 0, el extremo mas lejano del
    // vértice) queda pegada al plano Z=0 y el resto se acomoda hacia el
    // mismo lado que el tramo 1, en vez de proyectarse para el lado
    // contrario y solo tocarlo en la esquina.
    const anchoTramo1 = esEnL ? anchoOcupado(mueble.tramos[0], mueble.profundidad) : 0
    const anchoTramo2 = esEnL ? anchoOcupado(mueble.tramos[1], mueble.profundidad) : 0
    const origenTramo2 =
      orientacionEsquina === 'izquierda' ? { x: 0, z: 0 } : { x: anchoTramo1, z: anchoTramo2 }

    const TRANSFORMO_IDENTIDAD: Transformo = { angulo: 0, ox: 0, oz: 0 }
    function transformoDe(cuerpoId: string): Transformo {
      if (tramoDeCuerpo.get(cuerpoId) !== 1) return TRANSFORMO_IDENTIDAD
      return { angulo: anguloTramo2, ox: origenTramo2.x, oz: origenTramo2.z }
    }
    function anguloDe(cuerpoId: string): number {
      return transformoDe(cuerpoId).angulo
    }

    // La caja envolvente sube antes del loop de mallas: la necesitan tanto el
    // encuadre de la cámara (mas abajo) como la direccion de despiece y la
    // bisagra de cada puerta (aca adentro).
    const caja = cajaEnvolvente(piezas, (p) => transformoDe(p.cuerpoId))
    const centroX = (caja.minX + caja.maxX) / 2
    const centroZ = (caja.minZ + caja.maxZ) / 2
    const centroDespiece = new THREE.Vector3(centroX, mueble.alto / 2, centroZ)

    function direccionDesde(pos: THREE.Vector3): THREE.Vector3 {
      const dir = pos.clone().sub(centroDespiece)
      if (dir.lengthSq() < 1) dir.set(0, 1, 0)
      return dir.normalize()
    }

    // Las puertas de un mismo cuerpo, agrupadas y ordenadas de izquierda a
    // derecha: hace falta para decidir de que lado va la bisagra de cada una.
    const puertasPorCuerpo = new Map<string, Pieza[]>()
    for (const p of piezas) {
      if (p.tipo !== 'frente_puerta') continue
      const lista = puertasPorCuerpo.get(p.cuerpoId) ?? []
      lista.push(p)
      puertasPorCuerpo.set(p.cuerpoId, lista)
    }
    puertasPorCuerpo.forEach((lista) => lista.sort((a, b) => a.caja.x - b.caja.x))

    /**
     * De que lado va la bisagra. No es un dato del motor —la geometria no
     * dice nada de herrajes— así que es una suposición sólo para el dibujo,
     * igual de espíritu que `ALTO_PUERTA_TRES_BISAGRAS`: una sugerencia
     * razonable, no una medida.
     *
     * Con dos o más puertas en el mismo cuerpo, las bisagras van hacia afuera
     * —la de más a la izquierda a la izquierda, la de más a la derecha a la
     * derecha—, que es como se arma un mueble de dos puertas de verdad. Esa
     * regla se expresa en coordenadas LOCALES del cuerpo y sigue valiendo tal
     * cual en el segundo tramo de una esquina: como la puerta entera gira en
     * bloque con su pared, "hacia afuera del cuerpo" sigue siendo hacia
     * afuera despues del giro.
     *
     * Con una sola puerta no hay "afuera" del cuerpo: se compara contra el
     * centro de TODO el mueble, para que una puerta de la punta izquierda
     * abra hacia la izquierda y no hacia el pasillo del medio. Esta
     * comparacion SI es en coordenadas de mundo —`centroX` lo es—, asi que la
     * puerta se rota antes de comparar.
     */
    function bisagraIzquierda(pieza: Pieza): boolean {
      const grupo = puertasPorCuerpo.get(pieza.cuerpoId) ?? [pieza]
      if (grupo.length === 1) {
        const [xMundo] = puntoMundo(
          pieza.caja.x + pieza.caja.w / 2,
          pieza.caja.z + pieza.caja.d / 2,
          transformoDe(pieza.cuerpoId),
        )
        return xMundo < centroX
      }
      return grupo.indexOf(pieza) < grupo.length / 2
    }

    // La textura del acabado exterior, si tiene una: carga diferida y
    // asincronica, como toda imagen — el `TextureLoader` no bloquea la
    // escena, y cuando termina de bajar solo pide un cuadro mas para
    // mostrarla. Ningun acabado de la semilla trae `texturaUrl` todavia
    // (DECISIONES-TECNICAS), asi que este camino no se ejercita con datos
    // reales aun, pero el tipo ya lo declara y el catalogo de precios ya
    // deja cargarlo (pantalla 9).
    let texturaRevestida: THREE.Texture | null = null
    let sigueMontado = true
    if (acabadoExterior?.texturaUrl) {
      const cargador = new THREE.TextureLoader()
      // Sin esto, una textura servida desde otro origen deja el canvas
      // "tainted" y `capturarPNG` tira SecurityError al leerlo.
      cargador.setCrossOrigin('anonymous')
      texturaRevestida = cargador.load(acabadoExterior.texturaUrl, () => {
        if (sigueMontado) pedirRender()
      })
      texturaRevestida.colorSpace = THREE.SRGBColorSpace
    }

    // Un material por tipo y no uno por pieza: los tres tipos de placa
    // agotan las combinaciones visuales que hay, asi que compartirlo ademas
    // de ahorrar memoria es lo que hace que la textura entre una sola vez.
    const materialesPorTipo = new Map<Material, THREE.MeshStandardMaterial>()
    function materialParaTipo(tipo: Material): THREE.MeshStandardMaterial {
      const existente = materialesPorTipo.get(tipo)
      if (existente) return existente

      const opciones: THREE.MeshStandardMaterialParameters = {
        roughness: 0.6,
        metalness: 0.02,
        envMapIntensity: 0.55,
      }
      if (tipo === 'blanca') {
        opciones.color = COLOR_BLANCA
      } else if (tipo === 'fondo') {
        opciones.color = COLOR_FONDO
      } else if (texturaRevestida) {
        // Blanco de base para que el mapa se vea con sus colores propios: si
        // ademas se tiñera con `colorHex` el resultado saldria mas oscuro de
        // lo que es la textura real.
        opciones.color = 0xffffff
        opciones.map = texturaRevestida
      } else {
        opciones.color = acabadoExterior?.colorHex ?? COLOR_REVESTIDA_POR_DEFECTO
      }

      const nuevo = new THREE.MeshStandardMaterial(opciones)
      materialesPorTipo.set(tipo, nuevo)
      materiales.push(nuevo)
      return nuevo
    }

    for (const pieza of piezas) {
      const c = pieza.caja
      const angulo = anguloDe(pieza.cuerpoId)
      const geometria = new THREE.BoxGeometry(c.w, c.h, c.d)
      const material = materialParaTipo(pieza.material)
      geometrias.push(geometria)

      const mesh = new THREE.Mesh(geometria, material)
      mesh.castShadow = true
      mesh.receiveShadow = true
      const bordes = new THREE.EdgesGeometry(geometria)
      geometrias.push(bordes)
      mesh.add(new THREE.LineSegments(bordes, matBorde))

      if (pieza.tipo === 'frente_puerta') {
        const izquierda = bisagraIzquierda(pieza)
        const bisagraXLocal = izquierda ? c.x : c.x + c.w
        const [bisagraX, bisagraZ] = puntoMundo(
          bisagraXLocal,
          c.z + c.d / 2,
          transformoDe(pieza.cuerpoId),
        )

        // La puerta de rincón del esquinero es bi-fold: dos hojas que,
        // cerradas, quedan a 90° entre sí para cerrar visualmente la L
        // (Tarea 3 / sesión). La hoja del vértice —la que hace bisagra
        // contra el lado sin lateral, ver motor.ts `esVerticeDeEsquina`— es
        // siempre la primera del grupo (`puertasPorCuerpo` ordena por x, y
        // esa hoja arranca en frenteIzq, que coincide con el vértice): gira
        // un extra de 90° sobre su propio reposo para plegarse hacia el
        // hueco en vez de quedar coplanar con la otra hoja.
        const cuerpoDeLaPuerta = cuerpoPorId.get(pieza.cuerpoId)
        const grupoDeEstaPuerta = puertasPorCuerpo.get(pieza.cuerpoId) ?? [pieza]
        const esHojaDelVerticeDelEsquinero =
          cuerpoDeLaPuerta?.tipo === 'esquinero' &&
          grupoDeEstaPuerta.length === 2 &&
          grupoDeEstaPuerta.indexOf(pieza) === 0
        const reposo = angulo + (esHojaDelVerticeDelEsquinero ? Math.PI / 2 : 0)

        // La puerta no gira sobre su propio centro: gira sobre el borde de la
        // bisagra. Un `Group` puesto justo ahí, con la malla corrida adentro,
        // es la forma estándar de rotar alrededor de un borde en vez del
        // centro en three.js. `reposo` es el descanso del pivote —la pared a
        // la que pertenece la puerta, más el pliegue extra si es la hoja del
        // vértice—; abrir y cerrar suma o resta a partir de ahí, nunca lo
        // reemplaza (ver `animarPuerta`).
        const pivote = new THREE.Group()
        pivote.position.set(bisagraX, 0, bisagraZ)
        pivote.rotation.y = reposo
        mesh.position.set(c.x + c.w / 2 - bisagraXLocal, c.y + c.h / 2, 0)
        pivote.add(mesh)
        grupo.add(pivote)

        const posOriginal = pivote.position.clone()
        registro.push({
          cuerpoId: pieza.cuerpoId,
          objeto: pivote,
          posOriginal,
          direccion: direccionDesde(posOriginal),
        })

        const signoBisagra = izquierda ? -1 : 1
        infoPuertas.set(mesh, {
          pivote,
          abierta: false,
          cerrado: reposo,
          abierto: reposo + ANGULO_PUERTA_ABIERTA * signoBisagra,
          cancelar: null,
        })
        objetosDePuertas.push(mesh)
      } else {
        const [x, z] = puntoMundo(c.x + c.w / 2, c.z + c.d / 2, transformoDe(pieza.cuerpoId))
        mesh.position.set(x, c.y + c.h / 2, z)
        mesh.rotation.y = angulo
        grupo.add(mesh)

        const posOriginal = mesh.position.clone()
        registro.push({
          cuerpoId: pieza.cuerpoId,
          objeto: mesh,
          posOriginal,
          direccion: direccionDesde(posOriginal),
        })
      }
    }

    // Recentrar el grupo entero en vez de calcular la camara contra
    // coordenadas corridas: es el mismo truco del prototipo
    // (`mueble.position.set(-total/2, 0, -profundidad/2)`), generalizado a la
    // caja envolvente real en vez del ancho de un solo tramo, para que
    // tambien centre el esquinero de dos paredes.
    grupo.position.set(-centroX, 0, -centroZ)
    controls.target.set(0, mueble.alto / 2, 0)

    // El radio de encuadre sale del tamano real del mueble, no de un numero
    // fijo: el prototipo probo un solo bajo mesada y esta pantalla tiene que
    // servir igual para un placard alto que para una alacena baja. El
    // despiece usa el mismo radio para que la distancia que se alejan las
    // piezas tambien escale con el mueble.
    const radio = Math.max(caja.maxX - caja.minX, mueble.alto, caja.maxZ - caja.minZ, 60)
    const escalaDespiece = radio * 0.5
    camera.position.set(radio * 1.6, radio * 1.1, radio * 1.9)
    controls.minDistance = radio * 0.5
    controls.maxDistance = radio * 3.5
    controls.update()

    // Render bajo demanda: nunca un loop permanente. Cada interaccion pide un
    // puñado de cuadros —lo que dura el damping de OrbitControls— y despues
    // se apaga sola. CLAUDE.md: "le funde la bateria" es la razon.
    let corriendo = false
    let restantes = 0
    let cuadroPedido = 0
    function pedirRender(cuadros = 40) {
      restantes = Math.max(restantes, cuadros)
      if (corriendo) return
      corriendo = true
      cuadroPedido = requestAnimationFrame(function loop() {
        controls.update()
        renderer.render(scene, camera)
        if (--restantes > 0) cuadroPedido = requestAnimationFrame(loop)
        else corriendo = false
      })
    }

    // La animación de la puerta es SU PROPIO loop, acotado por tiempo y no
    // por cuadros: arranca al tocar, corre exactamente `DURACION_PUERTA_MS` y
    // se apaga sola. Es la regla crítica del hito 5: nunca sigue corriendo
    // después de que la puerta terminó de abrirse o cerrarse.
    const animacionesActivas = new Set<() => void>()

    function animarPuerta(info: InfoPuerta) {
      info.cancelar?.()
      const desde = info.pivote.rotation.y
      info.abierta = !info.abierta
      const hacia = info.abierta ? info.abierto : info.cerrado
      const inicio = performance.now()
      let idCuadro = 0

      const cancelar = () => {
        cancelAnimationFrame(idCuadro)
        animacionesActivas.delete(cancelar)
        info.cancelar = null
      }

      const paso = (ahora: number) => {
        const t = Math.min(1, (ahora - inicio) / DURACION_PUERTA_MS)
        info.pivote.rotation.y = desde + (hacia - desde) * facilitarSalida(t)
        controls.update()
        renderer.render(scene, camera)
        if (t < 1) {
          idCuadro = requestAnimationFrame(paso)
        } else {
          animacionesActivas.delete(cancelar)
          info.cancelar = null
        }
      }

      idCuadro = requestAnimationFrame(paso)
      info.cancelar = cancelar
      animacionesActivas.add(cancelar)
    }

    // Tocar una puerta la abre o la cierra. Un click y no un pointerdown: asi
    // no compite con el arrastre de OrbitControls, que ya vive en el mismo
    // canvas —un click solo llega si el gesto no se movió como para ser un
    // arrastre—.
    const raycaster = new THREE.Raycaster()
    const puntero = new THREE.Vector2()

    const alTocarCanvas = (evento: MouseEvent) => {
      const rect = canvas.getBoundingClientRect()
      puntero.x = ((evento.clientX - rect.left) / rect.width) * 2 - 1
      puntero.y = -((evento.clientY - rect.top) / rect.height) * 2 + 1
      raycaster.setFromCamera(puntero, camera)
      const impacto = raycaster.intersectObjects(objetosDePuertas, false)[0]
      if (!impacto) return
      const info = infoPuertas.get(impacto.object)
      if (info) animarPuerta(info)
    }
    canvas.addEventListener('click', alTocarCanvas)

    const alCambiar = () => pedirRender()
    controls.addEventListener('change', alCambiar)

    const observador = new ResizeObserver(() => {
      const w = contenedor.clientWidth
      const h = contenedor.clientHeight
      if (!w || !h) return
      renderer.setSize(w, h, false)
      camera.aspect = w / h
      camera.updateProjectionMatrix()
      pedirRender()
    })
    observador.observe(contenedor)

    apiRef.current = {
      aplicarDespiece(k) {
        registro.forEach(({ objeto, posOriginal, direccion }) => {
          objeto.position.copy(posOriginal).addScaledVector(direccion, k * escalaDespiece)
        })
        pedirRender()
      },
      aplicarAislado(cuerpoId) {
        registro.forEach(({ objeto, cuerpoId: idDeLaPieza }) => {
          objeto.visible = cuerpoId === null || idDeLaPieza === cuerpoId
        })
        pedirRender()
      },
      aplicarPuertas(abrir) {
        infoPuertas.forEach((info) => {
          if (info.abierta !== abrir) animarPuerta(info)
        })
      },
      capturarPNG() {
        // Nota tecnica: sin `preserveDrawingBuffer: true` -que el renderer no
        // pide, a proposito, porque duplica memoria de video en cada
        // cuadro- el buffer se puede llegar a limpiar apenas se compone la
        // pantalla. Forzar un render ACA, sincronico y justo antes de leerlo,
        // deja el buffer con contenido fresco en el mismo tick en el que se
        // lee: es la forma de evitar el canvas negro sin pagar esa memoria en
        // cada cuadro de toda la sesion.
        renderer.render(scene, camera)
        return canvas.toDataURL('image/png')
      },
    }

    return () => {
      apiRef.current = null
      sigueMontado = false
      animacionesActivas.forEach((cancelar) => cancelar())
      canvas.removeEventListener('click', alTocarCanvas)
      observador.disconnect()
      controls.removeEventListener('change', alCambiar)
      cancelAnimationFrame(cuadroPedido)
      controls.dispose()
      renderer.dispose()
      pmrem.dispose()
      texturaRevestida?.dispose()
      geometrias.forEach((g) => g.dispose())
      materiales.forEach((m) => m.dispose())
      matBorde.dispose()
    }
  }, [mueble, acabadoExterior, orientacionEsquina])

  const secciones = useMemo(
    () => etiquetasDeSecciones(mueble.tramos.flatMap((t) => t.cuerpos)),
    [mueble],
  )
  const hayPuertas = useMemo(
    () => piezasDeMueble(mueble).some((p) => p.tipo === 'frente_puerta'),
    [mueble],
  )

  function alCambiarDespiece(valor: number) {
    setDespiece(valor)
    apiRef.current?.aplicarDespiece(valor / 100)
  }

  function alElegirAislar(cuerpoId: string | null) {
    setAislado(cuerpoId)
    apiRef.current?.aplicarAislado(cuerpoId)
  }

  function alAlternarPuertas() {
    const nuevoValor = !puertasAbiertas
    setPuertasAbiertas(nuevoValor)
    apiRef.current?.aplicarPuertas(nuevoValor)
  }

  /**
   * Adjunta el cuadro actual al presupuesto. `apiRef.current` guarda el PNG
   * en `MuebleGuardado.capturaVista3D`, en el mismo lugar y con el mismo
   * guardado automático que cualquier otro cambio del mueble —Cuerpos.tsx es
   * quien de verdad persiste, acá solo se pide la captura y se avisa.
   */
  function alTocarAdjuntar() {
    const dataUrlPng = apiRef.current?.capturarPNG()
    if (!dataUrlPng) return
    alAdjuntarCaptura(dataUrlPng)

    setCapturaConfirmada(true)
    if (cronometroCapturaRef.current !== null) window.clearTimeout(cronometroCapturaRef.current)
    cronometroCapturaRef.current = window.setTimeout(() => {
      setCapturaConfirmada(false)
      cronometroCapturaRef.current = null
    }, SEGUNDOS_DE_LA_CONFIRMACION)
  }

  const hayControles = secciones.length > 0

  return (
    <div className="relative h-full w-full touch-none">
      <canvas ref={referenciaCanvas} className="block h-full w-full" />

      {/* Fijo arriba a la derecha y no adentro de la tarjeta: tiene que
          seguir visible aunque el panel este colapsado, porque es el unico
          camino de vuelta. Descuenta el area seguro de arriba a mano: desde
          la Mision 2 esta escena vive de fondo permanente en Cuerpos.tsx, sin
          ningun encabezado por encima que ya lo haga (DECISIONES-TECNICAS
          §6, actualizado). */}
      {hayControles && (
        <button
          type="button"
          onClick={() => setPanelVisible((visible) => !visible)}
          aria-pressed={panelVisible}
          aria-label={panelVisible ? OCULTAR_CONTROLES : MOSTRAR_CONTROLES}
          className="tocable absolute right-[calc(0.75rem+env(safe-area-inset-right))]
                     top-[calc(0.75rem+env(safe-area-inset-top))] rounded-full border
                     border-linea bg-white/95 text-tinta-2 shadow-lg backdrop-blur"
        >
          <IconoOjo abierto={panelVisible} />
        </button>
      )}

      {hayControles && panelVisible && (
        <PanelDeControles
          secciones={secciones}
          aislado={aislado}
          alElegirAislar={alElegirAislar}
          despiece={despiece}
          alCambiarDespiece={alCambiarDespiece}
          hayPuertas={hayPuertas}
          puertasAbiertas={puertasAbiertas}
          alAlternarPuertas={alAlternarPuertas}
          capturaConfirmada={capturaConfirmada}
          alTocarAdjuntar={alTocarAdjuntar}
        />
      )}
    </div>
  )
}

/**
 * Los controles flotan sobre el canvas, en una tarjeta anclada abajo. Verde
 * para lo que se elige —el despiece y la sección aislada, misma paleta que el
 * resto de la app— y marrón, el otro color de marca, para el interruptor de
 * puertas: es la única acción que dispara una animación en vez de un cambio
 * inmediato, y conviene que se note distinta de un vistazo.
 */
function PanelDeControles({
  secciones,
  aislado,
  alElegirAislar,
  despiece,
  alCambiarDespiece,
  hayPuertas,
  puertasAbiertas,
  alAlternarPuertas,
  capturaConfirmada,
  alTocarAdjuntar,
}: {
  secciones: { id: string; etiqueta: string }[]
  aislado: string | null
  alElegirAislar: (cuerpoId: string | null) => void
  despiece: number
  alCambiarDespiece: (valor: number) => void
  hayPuertas: boolean
  puertasAbiertas: boolean
  alAlternarPuertas: () => void
  capturaConfirmada: boolean
  alTocarAdjuntar: () => void
}) {
  return (
    <div
      className="pointer-events-none absolute inset-x-0 bottom-0 p-3
                 pb-[calc(0.75rem+env(safe-area-inset-bottom))]"
    >
      <div
        className="pointer-events-auto mx-auto flex max-w-md flex-col gap-3 rounded-2xl
                   border border-linea bg-white/95 p-3 shadow-lg backdrop-blur"
      >
        <div className="flex items-center gap-3">
          <span className="w-16 shrink-0 text-xs font-medium text-tinta-2">
            {ETIQUETA_DESPIECE}
          </span>
          <input
            type="range"
            min={0}
            max={100}
            value={despiece}
            onChange={(evento) => alCambiarDespiece(Number(evento.target.value))}
            aria-label={ETIQUETA_DESPIECE}
            className="h-11 flex-1 accent-verde"
          />
          <span className="w-9 shrink-0 text-right text-xs tabular-nums text-tinta-2">
            {despiece}%
          </span>
        </div>

        {secciones.length > 1 && (
          <div
            role="radiogroup"
            aria-label={ETIQUETA_AISLAR}
            className="flex gap-2 overflow-x-auto pb-0.5"
          >
            <Chip activo={aislado === null} alTocar={() => alElegirAislar(null)}>
              {VER_TODO}
            </Chip>
            {secciones.map((s) => (
              <Chip key={s.id} activo={aislado === s.id} alTocar={() => alElegirAislar(s.id)}>
                {s.etiqueta}
              </Chip>
            ))}
          </div>
        )}

        {hayPuertas && (
          <div className="flex items-center justify-between gap-3">
            <span className="text-xs text-tinta-2">{PISTA_PUERTAS}</span>
            <button
              type="button"
              onClick={alAlternarPuertas}
              aria-pressed={puertasAbiertas}
              className={`tocable shrink-0 rounded-xl px-3 text-sm font-semibold ${
                puertasAbiertas
                  ? 'bg-marron text-white'
                  : 'border border-linea bg-white text-tinta-2'
              }`}
            >
              {puertasAbiertas ? CERRAR_PUERTAS : ABRIR_PUERTAS}
            </button>
          </div>
        )}

        <button
          type="button"
          onClick={alTocarAdjuntar}
          className="tocable rounded-xl bg-verde text-sm font-semibold text-white"
        >
          {capturaConfirmada ? ADJUNTADA_AL_PDF : ADJUNTAR_AL_PDF}
        </button>
      </div>
    </div>
  )
}

function Chip({
  activo,
  alTocar,
  children,
}: {
  activo: boolean
  alTocar: () => void
  children: ReactNode
}) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={activo}
      onClick={alTocar}
      className={`tocable shrink-0 whitespace-nowrap rounded-full border px-3 text-sm ${
        activo
          ? 'border-verde bg-verde/5 font-medium text-verde'
          : 'border-linea bg-white text-tinta-2'
      }`}
    >
      {children}
    </button>
  )
}
