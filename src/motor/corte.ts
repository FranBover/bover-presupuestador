import {
  PLACA_ANCHO,
  PLACA_ALTO,
  KERF,
  medidasCorte,
  type Pieza,
  type Material,
} from './dominio.ts'

// KERF se define en dominio.ts, con el resto de las constantes. Se reexporta
// para no cambiar lo que ve quien importa este modulo.
export { KERF } from './dominio.ts'

export interface PiezaColocada {
  pieza: Pieza
  ancho: number
  largo: number
  x: number
  y: number
  rotada: boolean
}

export interface Franja {
  y: number
  largo: number
  anchoUsado: number
  piezas: PiezaColocada[]
}

export interface PlacaCortada {
  franjas: Franja[]
  largoUsado: number
}

export interface ResultadoCorte {
  material: Material
  placasEnteras: number
  largoUltima: number
  placasCobradas: number
  areaPiezas: number
  aprovechamiento: number
  sinUbicar: Pieza[]
  placas: PlacaCortada[]
}

function dimensiones(p: Pieza): { conVeta: number; contraVeta: number } {
  const [a, b] = medidasCorte(p)
  return p.vetaVertical ? { conVeta: b, contraVeta: a } : { conVeta: a, contraVeta: b }
}

/** Como puede quedar apoyada una pieza en la placa, con el kerf ya sumado. */
interface Opcion {
  ancho: number
  largo: number
  rotada: boolean
}

/**
 * Las orientaciones posibles de una pieza, con el kerf sumado en las dos
 * dimensiones.
 *
 * Una sola: la veta manda. Dos: la pieza puede girar, que es lo que pasa con la
 * melamina blanca lisa (ESPECIFICACION 5.4).
 */
function opcionesDe(p: Pieza, respetaVeta: boolean): Opcion[] {
  const d = dimensiones(p)
  const fija = { ancho: d.contraVeta + KERF, largo: d.conVeta + KERF, rotada: false }
  if (respetaVeta) return [fija]
  return [fija, { ancho: d.conVeta + KERF, largo: d.contraVeta + KERF, rotada: true }]
}

/** Si la pieza cabe en una placa virgen, en alguna de sus orientaciones. */
function cabe(o: Opcion): boolean {
  return o.ancho <= PLACA_ANCHO + 0.001 && o.largo <= PLACA_ALTO + 0.001
}

/**
 * Si lo unico que la deja afuera es el kerf.
 *
 * Es el caso del borde exacto: un piso de 275,0 cm en una placa de 275 "mide lo
 * mismo" y no sale igual, porque el corte se lleva 4 mm. Sin decirlo, el mensaje
 * parece equivocado.
 */
function laDejaAfueraElKerf(p: Pieza, respetaVeta: boolean): boolean {
  if (opcionesDe(p, respetaVeta).some(cabe)) return false
  return opcionesDe(p, respetaVeta).some(
    (o) => o.ancho - KERF <= PLACA_ANCHO + 0.001 && o.largo - KERF <= PLACA_ALTO + 0.001,
  )
}

/**
 * Si la pieza se puede cortar de una placa, en alguna orientacion.
 *
 * Vive aca y no repetida en `validarMueble` a proposito: el chequeo temprano de
 * la interfaz y el corte de verdad tienen que usar el MISMO limite. Con dos
 * copias, la validacion podria decir que un mueble esta bien y la cotizacion
 * fallar igual —o al reves, que es peor— y el desfasaje seria de 4 mm de kerf,
 * o sea invisible hasta que aparezca un mueble justo en el borde.
 */
export function entraEnLaPlaca(p: Pieza, respetaVeta = respetaVetaDe(p.material)): boolean {
  return opcionesDe(p, respetaVeta).some(cabe)
}

/** La veta solo restringe a las placas revestidas. ESPECIFICACION 5.4. */
export function respetaVetaDe(material: Material): boolean {
  return material === 'revestida'
}

/**
 * El plan de corte pide una pieza que no sale de ninguna placa.
 *
 * Misma forma que `PrecioFaltante`: una clase, para que la capa de datos la
 * distinga con `instanceof` sin leerle el mensaje. La diferencia con aquella es
 * que esta no se arregla en la pantalla de precios ni en ninguna otra: se
 * arregla en el mueble, partiendo la seccion.
 *
 * Antes de esto, `consumoPlacas` descartaba estas piezas en silencio y el
 * mueble salia MAS BARATO cuanto mas grande era. Ver DEUDA-MOTOR 18.
 */
export class PiezaQueNoEntra extends Error {
  readonly piezas: Pieza[]

  constructor(piezas: Pieza[]) {
    super(mensajeDePiezasQueNoEntran(piezas))
    this.name = 'PiezaQueNoEntra'
    this.piezas = piezas
  }
}

const NOMBRE_DE_PIEZA: Record<Pieza['tipo'], string> = {
  lateral: 'El lateral',
  piso: 'El piso',
  techo: 'El techo',
  estante: 'Un estante',
  frente_puerta: 'Una puerta',
  frente_cajon: 'Un frente de cajón',
  fondo: 'El fondo',
  zocalo: 'El zócalo',
  faja_superior: 'La faja superior',
  lateral_cajon: 'El lateral de un cajón',
  contrafrente_cajon: 'El contrafrente de un cajón',
  contrafondo_cajon: 'El contrafondo de un cajón',
  fondo_cajon: 'El fondo de un cajón',
}

/**
 * Que pieza no entra, por que, y que hacer.
 *
 * Los dos numeros van adentro —cuanto mide la pieza y cuanto mide la placa—
 * porque sin ellos el mensaje no se puede accionar. Y dice que hacer: un mueble
 * de tres metros se fabrica igual, con dos secciones en vez de una, que es lo
 * que Fernando ya hace en el cuaderno.
 */
export function mensajeDePiezasQueNoEntran(piezas: Pieza[]): string {
  const primera = piezas[0]
  if (!primera) return 'Hay piezas que no salen de una placa.'

  const [a, b] = medidasCorte(primera)
  const medidas = `${redondearCm(a)} × ${redondearCm(b)} cm`

  const cuantas = piezas.length - 1
  const otras =
    cuantas > 0
      ? cuantas === 1
        ? ' Hay otra pieza igual que tampoco entra.'
        : ` Hay ${cuantas} piezas más que tampoco entran.`
      : ''

  // Cuando la pieza "mide lo mismo" que la placa, hay que decir por que no sale
  // igual: si no, el mensaje se lee como un error de la app.
  const porElKerf = laDejaAfueraElKerf(primera, respetaVetaDe(primera.material))
    ? `, contando los ${KERF * 10} mm que se lleva el corte`
    : ''

  return (
    `${NOMBRE_DE_PIEZA[primera.tipo]} de la sección "${primera.cuerpoId}" mide ${medidas} y ` +
    `no sale de una placa de ${PLACA_ANCHO} × ${PLACA_ALTO} cm${porElKerf}.${otras} ` +
    'Partí la sección en dos: un mueble de tres metros se hace con dos secciones, no con una.'
  )
}

/** Una medida para leer: entera donde se pueda, con coma donde no. */
function redondearCm(cm: number): string {
  const x = Math.round(cm * 10) / 10
  return Number.isInteger(x) ? String(x) : String(x).replace('.', ',')
}

export function redondearMediaPlaca(x: number): number {
  return Math.ceil(x * 2) / 2
}

export function planificarCorte(
  piezas: Pieza[],
  material: Material,
  respetaVeta: boolean,
): ResultadoCorte {
  const delMaterial = piezas.filter((p) => p.material === material)
  const areaPiezas = delMaterial.reduce((a, p) => {
    const [x, y] = medidasCorte(p)
    return a + x * y
  }, 0)

  const candidatas = delMaterial.map((p) => ({ pieza: p, opciones: opcionesDe(p, respetaVeta) }))

  candidatas.sort((a, b) => {
    const la = Math.max(...a.opciones.map((o) => o.largo))
    const lb = Math.max(...b.opciones.map((o) => o.largo))
    return lb - la
  })

  const placas: PlacaCortada[] = []
  const sinUbicar: Pieza[] = []

  const nuevaPlaca = (): PlacaCortada => {
    const p: PlacaCortada = { franjas: [], largoUsado: 0 }
    placas.push(p)
    return p
  }

  for (const c of candidatas) {
    let colocada = false

    for (const placa of placas) {
      for (const franja of placa.franjas) {
        const op = c.opciones.find(
          (o) =>
            o.largo <= franja.largo + 0.001 && franja.anchoUsado + o.ancho <= PLACA_ANCHO + 0.001,
        )
        if (op) {
          franja.piezas.push({
            pieza: c.pieza,
            ancho: op.ancho,
            largo: op.largo,
            x: franja.anchoUsado,
            y: franja.y,
            rotada: op.rotada,
          })
          franja.anchoUsado += op.ancho
          colocada = true
          break
        }
      }
      if (colocada) break

      const op = c.opciones.find(
        (o) => o.ancho <= PLACA_ANCHO + 0.001 && placa.largoUsado + o.largo <= PLACA_ALTO + 0.001,
      )
      if (op) {
        const franja: Franja = {
          y: placa.largoUsado,
          largo: op.largo,
          anchoUsado: op.ancho,
          piezas: [
            {
              pieza: c.pieza,
              ancho: op.ancho,
              largo: op.largo,
              x: 0,
              y: placa.largoUsado,
              rotada: op.rotada,
            },
          ],
        }
        placa.franjas.push(franja)
        placa.largoUsado += op.largo
        colocada = true
        break
      }
    }

    if (colocada) continue

    const op = c.opciones.find(cabe)
    if (!op) {
      sinUbicar.push(c.pieza)
      continue
    }
    const placa = nuevaPlaca()
    placa.franjas.push({
      y: 0,
      largo: op.largo,
      anchoUsado: op.ancho,
      piezas: [{ pieza: c.pieza, ancho: op.ancho, largo: op.largo, x: 0, y: 0, rotada: op.rotada }],
    })
    placa.largoUsado = op.largo
  }

  const placasEnteras = placas.length
  const largoUltima = placasEnteras ? placas[placasEnteras - 1].largoUsado : 0
  const placasCobradas =
    placasEnteras === 0 ? 0 : placasEnteras - 1 + redondearMediaPlaca(largoUltima / PLACA_ALTO)

  const areaComprada = placasCobradas * PLACA_ANCHO * PLACA_ALTO

  return {
    material,
    placasEnteras,
    largoUltima,
    placasCobradas,
    areaPiezas,
    aprovechamiento: areaComprada ? areaPiezas / areaComprada : 0,
    sinUbicar,
    placas,
  }
}

export function planificarTodo(piezas: Pieza[]): ResultadoCorte[] {
  const materiales = [...new Set(piezas.map((p) => p.material))]
  return materiales.map((m) => planificarCorte(piezas, m, respetaVetaDe(m)))
}
