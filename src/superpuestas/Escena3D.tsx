import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import * as THREE from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'
import {
  piezasDeMueble,
  type Cuerpo,
  type Material,
  type Mueble,
  type Pieza,
  type TipoCuerpo,
} from '../motor/motor.ts'

/**
 * Componente por defecto: es el que llega con `lazy()` desde Vista3D.tsx, así
 * que este archivo —y con él Three.js entero, addons incluidos— solo se
 * descarga cuando Fernando toca "Ver en 3D". `index.js` no lo ve.
 *
 * Es el puerto de `vista-previa-3d.html`: misma cámara, mismas luces, mismos
 * controles, mismo render bajo demanda. Lo que cambia es de dónde salen las
 * piezas —acá de `piezasDeMueble(mueble)`, con el mueble de verdad, no de un
 * mueble de prueba fijo— y que ahora suma las tres interacciones del hito 5:
 * despiece, aislar y abrir puertas.
 */
const COLOR_POR_MATERIAL: Record<Material, number> = {
  blanca: 0xf2f1ed,
  revestida: 0xa87f4e,
  fondo: 0xd8d3c8,
}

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

function cajaEnvolvente(piezas: Pieza[]): Caja3D {
  const caja: Caja3D = { minX: 0, maxX: 0, minY: 0, maxY: 0, minZ: 0, maxZ: 0 }
  piezas.forEach((p, i) => {
    const { x, y, z, w, h, d } = p.caja
    if (i === 0) {
      caja.minX = x
      caja.maxX = x + w
      caja.minY = y
      caja.maxY = y + h
      caja.minZ = z
      caja.maxZ = z + d
      return
    }
    caja.minX = Math.min(caja.minX, x)
    caja.maxX = Math.max(caja.maxX, x + w)
    caja.minY = Math.min(caja.minY, y)
    caja.maxY = Math.max(caja.maxY, y + h)
    caja.minZ = Math.min(caja.minZ, z)
    caja.maxZ = Math.max(caja.maxZ, z + d)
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
  /** Hacia qué lado gira al abrirse: -1 bisagra a la izquierda, +1 a la derecha. */
  signo: -1 | 1
  cancelar: (() => void) | null
}

interface ApiEscena {
  aplicarDespiece: (k: number) => void
  aplicarAislado: (cuerpoId: string | null) => void
  aplicarPuertas: (abrir: boolean) => void
}

export default function Escena3D({ mueble }: { mueble: Mueble }) {
  const referenciaCanvas = useRef<HTMLCanvasElement>(null)
  const apiRef = useRef<ApiEscena | null>(null)

  const [despiece, setDespiece] = useState(0)
  const [aislado, setAislado] = useState<string | null>(null)
  const [puertasAbiertas, setPuertasAbiertas] = useState(false)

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

    // La caja envolvente sube antes del loop de mallas: la necesitan tanto el
    // encuadre de la cámara (mas abajo) como la direccion de despiece y la
    // bisagra de cada puerta (aca adentro).
    const caja = cajaEnvolvente(piezas)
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
     * derecha—, que es como se arma un mueble de dos puertas de verdad. Con
     * una sola puerta no hay "afuera" del cuerpo: se compara contra el centro
     * de TODO el mueble, para que una puerta de la punta izquierda abra hacia
     * la izquierda y no hacia el pasillo del medio.
     */
    function bisagraIzquierda(pieza: Pieza): boolean {
      const grupo = puertasPorCuerpo.get(pieza.cuerpoId) ?? [pieza]
      if (grupo.length === 1) return pieza.caja.x + pieza.caja.w / 2 < centroX
      return grupo.indexOf(pieza) < grupo.length / 2
    }

    for (const pieza of piezas) {
      const c = pieza.caja
      const geometria = new THREE.BoxGeometry(c.w, c.h, c.d)
      const material = new THREE.MeshStandardMaterial({
        color: COLOR_POR_MATERIAL[pieza.material],
        roughness: 0.6,
        metalness: 0.02,
        envMapIntensity: 0.55,
      })
      geometrias.push(geometria)
      materiales.push(material)

      const mesh = new THREE.Mesh(geometria, material)
      mesh.castShadow = true
      mesh.receiveShadow = true
      const bordes = new THREE.EdgesGeometry(geometria)
      geometrias.push(bordes)
      mesh.add(new THREE.LineSegments(bordes, matBorde))

      if (pieza.tipo === 'frente_puerta') {
        const izquierda = bisagraIzquierda(pieza)
        const bisagraX = izquierda ? c.x : c.x + c.w

        // La puerta no gira sobre su propio centro: gira sobre el borde de la
        // bisagra. Un `Group` puesto justo ahí, con la malla corrida adentro,
        // es la forma estándar de rotar alrededor de un borde en vez del
        // centro en three.js.
        const pivote = new THREE.Group()
        pivote.position.set(bisagraX, 0, c.z + c.d / 2)
        mesh.position.set(c.x + c.w / 2 - bisagraX, c.y + c.h / 2, 0)
        pivote.add(mesh)
        grupo.add(pivote)

        const posOriginal = pivote.position.clone()
        registro.push({
          cuerpoId: pieza.cuerpoId,
          objeto: pivote,
          posOriginal,
          direccion: direccionDesde(posOriginal),
        })

        infoPuertas.set(mesh, {
          pivote,
          abierta: false,
          signo: izquierda ? -1 : 1,
          cancelar: null,
        })
        objetosDePuertas.push(mesh)
      } else {
        mesh.position.set(c.x + c.w / 2, c.y + c.h / 2, c.z + c.d / 2)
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
      const hacia = info.abierta ? ANGULO_PUERTA_ABIERTA * info.signo : 0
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
    }

    return () => {
      apiRef.current = null
      animacionesActivas.forEach((cancelar) => cancelar())
      canvas.removeEventListener('click', alTocarCanvas)
      observador.disconnect()
      controls.removeEventListener('change', alCambiar)
      cancelAnimationFrame(cuadroPedido)
      controls.dispose()
      renderer.dispose()
      pmrem.dispose()
      geometrias.forEach((g) => g.dispose())
      materiales.forEach((m) => m.dispose())
      matBorde.dispose()
    }
  }, [mueble])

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

  return (
    <div className="relative h-full w-full touch-none">
      <canvas ref={referenciaCanvas} className="block h-full w-full" />
      {secciones.length > 0 && (
        <PanelDeControles
          secciones={secciones}
          aislado={aislado}
          alElegirAislar={alElegirAislar}
          despiece={despiece}
          alCambiarDespiece={alCambiarDespiece}
          hayPuertas={hayPuertas}
          puertasAbiertas={puertasAbiertas}
          alAlternarPuertas={alAlternarPuertas}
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
}: {
  secciones: { id: string; etiqueta: string }[]
  aislado: string | null
  alElegirAislar: (cuerpoId: string | null) => void
  despiece: number
  alCambiarDespiece: (valor: number) => void
  hayPuertas: boolean
  puertasAbiertas: boolean
  alAlternarPuertas: () => void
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
