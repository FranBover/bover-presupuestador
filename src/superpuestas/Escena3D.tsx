import { useEffect, useRef } from 'react'
import * as THREE from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'
import { piezasDeMueble, type Material, type Mueble, type Pieza } from '../motor/motor.ts'

/**
 * Componente por defecto: es el que llega con `lazy()` desde Vista3D.tsx, así
 * que este archivo —y con él Three.js entero, addons incluidos— solo se
 * descarga cuando Fernando toca "Ver en 3D". `index.js` no lo ve.
 *
 * Es el puerto de `vista-previa-3d.html`: misma cámara, mismas luces, mismos
 * controles, mismo render bajo demanda. Lo que cambia es de dónde salen las
 * piezas — acá de `piezasDeMueble(mueble)`, con el mueble de verdad, no de un
 * mueble de prueba fijo — y por eso la cámara y la sombra se calculan contra
 * la caja envolvente en vez de números a mano: el prototipo probó un solo
 * bajo mesada de 180×74×56, y esta pantalla tiene que servir para los seis
 * arquetipos de la pantalla 3, de tamaños bien distintos.
 */
const COLOR_POR_MATERIAL: Record<Material, number> = {
  blanca: 0xf2f1ed,
  revestida: 0xa87f4e,
  fondo: 0xd8d3c8,
}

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

export default function Escena3D({ mueble }: { mueble: Mueble }) {
  const referenciaCanvas = useRef<HTMLCanvasElement>(null)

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

    const piezas = piezasDeMueble(mueble)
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
      mesh.position.set(c.x + c.w / 2, c.y + c.h / 2, c.z + c.d / 2)
      const bordes = new THREE.EdgesGeometry(geometria)
      geometrias.push(bordes)
      mesh.add(new THREE.LineSegments(bordes, matBorde))
      grupo.add(mesh)
    }

    // Recentrar el grupo entero en vez de calcular la camara contra
    // coordenadas corridas: es el mismo truco del prototipo
    // (`mueble.position.set(-total/2, 0, -profundidad/2)`), generalizado a la
    // caja envolvente real en vez del ancho de un solo tramo, para que
    // tambien centre el esquinero de dos paredes.
    const caja = cajaEnvolvente(piezas)
    const centroX = (caja.minX + caja.maxX) / 2
    const centroZ = (caja.minZ + caja.maxZ) / 2
    grupo.position.set(-centroX, 0, -centroZ)
    controls.target.set(0, mueble.alto / 2, 0)

    // El radio de encuadre sale del tamano real del mueble, no de un numero
    // fijo: el prototipo probo un solo bajo mesada y esta pantalla tiene que
    // servir igual para un placard alto que para una alacena baja.
    const radio = Math.max(caja.maxX - caja.minX, mueble.alto, caja.maxZ - caja.minZ, 60)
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

    return () => {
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

  return (
    <div className="h-full w-full touch-none">
      <canvas ref={referenciaCanvas} className="block h-full w-full" />
    </div>
  )
}
