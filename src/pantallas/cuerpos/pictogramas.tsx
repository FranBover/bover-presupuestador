import type { TipoCuerpo } from '../../motor/motor.ts'

/**
 * Los dibujos de la grilla de contenido, ESPECIFICACION 6.5.
 *
 * Son pictogramas y no iconos decorativos: cada uno dibuja **lo que Fernando va
 * a construir**, visto de frente, con la misma convencion que la barra de la
 * pantalla —linea llena es una pieza, linea punteada es una pieza que no esta—.
 * Un cuerpo sin fondo o sin piso se distingue de uno completo por eso y nada
 * mas, que es exactamente la diferencia real.
 *
 * Van en SVG inline y no en un archivo aparte por dos motivos: heredan el color
 * del boton, asi que el elegido se pinta solo, y no agregan un pedido de red a
 * una app que tiene que funcionar sin senal.
 *
 * Miden 32 x 40, que es la proporcion de un frente de bajo mesada. El
 * `aria-hidden` es a proposito: el nombre lo dice el texto de abajo, y un
 * dibujo que se lee dos veces es peor que uno que no se lee.
 */

const TRAZO = {
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 2,
  strokeLinecap: 'round',
  strokeLinejoin: 'round',
} as const

/** Lo punteado: una pieza que NO esta. Mismo trazo, para que se lean parejas. */
const AUSENTE = { ...TRAZO, strokeDasharray: '3 3' } as const

function Marco({ children }: { children?: React.ReactNode }) {
  return (
    <svg viewBox="0 0 32 40" className="h-10 w-8" aria-hidden focusable="false">
      {children}
    </svg>
  )
}

/** Dos puertas y un estante detras: el frente partido al medio, con manijas. */
function DibujoPuertas() {
  return (
    <Marco>
      <rect x="2" y="2" width="28" height="36" rx="1" {...TRAZO} />
      <line x1="16" y1="2" x2="16" y2="38" {...TRAZO} />
      <line x1="12" y1="20" x2="12" y2="24" {...TRAZO} />
      <line x1="20" y1="20" x2="20" y2="24" {...TRAZO} />
    </Marco>
  )
}

/** Tres cajones: tres bandas, cada una con su manija a lo ancho. */
function DibujoCajones() {
  return (
    <Marco>
      <rect x="2" y="2" width="28" height="36" rx="1" {...TRAZO} />
      <line x1="2" y1="14" x2="30" y2="14" {...TRAZO} />
      <line x1="2" y1="26" x2="30" y2="26" {...TRAZO} />
      <line x1="12" y1="8" x2="20" y2="8" {...TRAZO} />
      <line x1="12" y1="20" x2="20" y2="20" {...TRAZO} />
      <line x1="12" y1="32" x2="20" y2="32" {...TRAZO} />
    </Marco>
  )
}

/**
 * Bajo pileta: dos puertas y el sifon.
 *
 * El fondo que no lleva no se ve de frente, asi que lo que distingue al dibujo
 * es el caño: es por el sifon que el fondo no va.
 */
function DibujoBajoPileta() {
  return (
    <Marco>
      <rect x="2" y="2" width="28" height="36" rx="1" {...TRAZO} />
      <line x1="16" y1="16" x2="16" y2="38" {...TRAZO} />
      <path d="M16 4v6a4 4 0 0 0 8 0V8" {...TRAZO} />
      <line x1="12" y1="26" x2="12" y2="30" {...TRAZO} />
      <line x1="20" y1="26" x2="20" y2="30" {...TRAZO} />
    </Marco>
  )
}

/**
 * Hueco: el marco, el piso que no va punteado, y el artefacto que entra.
 *
 * El artefacto lleva panel de mandos y dos perillas. No es un adorno: sin eso
 * el dibujo es un rectangulo punteado adentro de otro, o sea lo mismo que
 * "Personalizado" a tamaño de miniatura, y son dos cosas que no se parecen en
 * nada. Se vio poniendo los seis botones uno al lado del otro en la pantalla.
 */
function DibujoHueco() {
  return (
    <Marco>
      <path d="M2 38V2h28v36" {...TRAZO} />
      <line x1="2" y1="38" x2="30" y2="38" {...AUSENTE} />
      <rect x="7" y="12" width="18" height="20" rx="1" {...TRAZO} />
      <line x1="7" y1="18" x2="25" y2="18" {...TRAZO} />
      <circle cx="11" cy="15" r="1" fill="currentColor" stroke="none" />
      <circle cx="15" cy="15" r="1" fill="currentColor" stroke="none" />
    </Marco>
  )
}

/** Estanteria abierta: tres estantes y ningun frente. */
function DibujoEstanteria() {
  return (
    <Marco>
      <rect x="2" y="2" width="28" height="36" rx="1" {...TRAZO} />
      <line x1="2" y1="11" x2="30" y2="11" {...TRAZO} />
      <line x1="2" y1="20" x2="30" y2="20" {...TRAZO} />
      <line x1="2" y1="29" x2="30" y2="29" {...TRAZO} />
    </Marco>
  )
}

/**
 * Personalizado: tres controles, no un mueble.
 *
 * Los otros cinco dibujan un frente de mueble porque contestan **que es** la
 * seccion. Este contesta **que hago**, asi que dibujar otro mueble era decir la
 * categoria equivocada — y ademas quedaba igual que "Hueco", que tambien era un
 * rectangulo punteado. Tres deslizadores se leen como "esto lo ajusto yo" y no
 * se parecen a ninguno de los cinco.
 */
export function DibujoPersonalizado() {
  return (
    <Marco>
      <line x1="4" y1="11" x2="28" y2="11" {...TRAZO} />
      <line x1="4" y1="20" x2="28" y2="20" {...TRAZO} />
      <line x1="4" y1="29" x2="28" y2="29" {...TRAZO} />
      <circle cx="22" cy="11" r="3" {...TRAZO} fill="var(--color-papel)" />
      <circle cx="10" cy="20" r="3" {...TRAZO} fill="var(--color-papel)" />
      <circle cx="18" cy="29" r="3" {...TRAZO} fill="var(--color-papel)" />
    </Marco>
  )
}

const DIBUJO_DE_TIPO: Record<TipoCuerpo, () => React.ReactElement> = {
  puertas: DibujoPuertas,
  cajones: DibujoCajones,
  bajo_pileta: DibujoBajoPileta,
  hueco: DibujoHueco,
  estanteria: DibujoEstanteria,
  // El esquinero no aparece en la grilla —cambiarlo es una decision del mueble,
  // no de la seccion— pero el tipo existe y el registro tiene que ser total.
  esquinero: DibujoEstanteria,
}

/** El dibujo del tipo que se le pida. */
export function Pictograma({ tipo }: { tipo: TipoCuerpo }) {
  const Dibujo = DIBUJO_DE_TIPO[tipo]
  return <Dibujo />
}
