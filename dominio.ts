export const ESPESOR = 1.8
export const PLACA_ANCHO = 183
export const PLACA_ALTO = 275
export const PLACA_AREA = PLACA_ANCHO * PLACA_ALTO

export const MARGEN_VARIOS = 0.1
export const MULTIPLICADOR_MANO_OBRA = 2.5
export const RECARGO_BANCARIZADO = 0.21
export const RECARGO_TARJETA = 0.2

export const ALTO_PUERTA_TRES_BISAGRAS = 100

export type Material = 'blanca' | 'revestida' | 'fondo'

export type TipoPieza =
  'lateral' | 'piso' | 'techo' | 'estante' | 'frente_puerta' | 'frente_cajon' | 'fondo'

export type Eje = 'x' | 'y' | 'z'

export interface Caja {
  x: number
  y: number
  z: number
  w: number
  h: number
  d: number
}

export interface Pieza {
  tipo: TipoPieza
  visible: boolean
  material: Material
  cuerpoId: string
  caja: Caja
  espesorEje: Eje
  vetaVertical: boolean
}

export function medidasCorte(p: Pieza): [number, number] {
  const { w, h, d } = p.caja
  if (p.espesorEje === 'x') return [d, h]
  if (p.espesorEje === 'y') return [w, d]
  return [w, h]
}

export function areaCorte(p: Pieza): number {
  const [a, b] = medidasCorte(p)
  return a * b
}

export type TipoCuerpo =
  'puertas' | 'cajones' | 'estanteria' | 'bajo_pileta' | 'hueco' | 'esquinero'

export interface Cuerpo {
  id: string
  tipo: TipoCuerpo
  ancho: number
  estantes: number
  cajones: number
  puertas: number
  llevaFondo: boolean
  llevaPiso: boolean
  llevaTecho: boolean
  anchoPuertaEsquinero?: number
  bisagrasPorPuerta?: number
}

export type Union = 'doble' | 'compartida'

export type Extremo = 'visible' | 'oculto' | 'sin_lateral'

export interface Tramo {
  cuerpos: Cuerpo[]
  uniones: Union[]
  extremoIzq: Extremo
  extremoDer: Extremo
}

export interface Mueble {
  nombre: string
  alto: number
  profundidad: number
  tramos: Tramo[]
  exteriorRevestido: boolean
  cierreSuavePuertas: boolean
  cierreSuaveCajones: boolean
  llevaManijas: boolean
  factorAprovechamiento?: number
}

export interface Herrajes {
  bisagras: number
  correderas: number
  manijas: number
}

export interface ConsumoPlacas {
  material: Material
  areaCm2: number
  placas: number
  placasEnteras: number
  aprovechamiento: number
}

export function cuerpoVacio(id: string, tipo: TipoCuerpo, ancho: number): Cuerpo {
  return {
    id,
    tipo,
    ancho,
    estantes: 0,
    cajones: 0,
    puertas: 0,
    llevaFondo: true,
    llevaPiso: true,
    llevaTecho: true,
  }
}

export const FONDO_ESPESOR = 0.4
