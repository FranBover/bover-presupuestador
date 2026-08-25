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

  const candidatas = delMaterial.map((p) => {
    const d = dimensiones(p)
    const fija = { ancho: d.contraVeta + KERF, largo: d.conVeta + KERF, rotada: false }
    if (respetaVeta) return { pieza: p, opciones: [fija] }
    const girada = { ancho: d.conVeta + KERF, largo: d.contraVeta + KERF, rotada: true }
    return { pieza: p, opciones: [fija, girada] }
  })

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

    const op = c.opciones.find(
      (o) => o.ancho <= PLACA_ANCHO + 0.001 && o.largo <= PLACA_ALTO + 0.001,
    )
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
  return materiales.map((m) => planificarCorte(piezas, m, m === 'revestida'))
}
