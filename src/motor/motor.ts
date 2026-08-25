import {
  ESPESOR,
  FONDO_ESPESOR,
  MARGEN_VARIOS,
  MULTIPLICADOR_MANO_OBRA,
  RECARGO_BANCARIZADO,
  RECARGO_TARJETA,
  ALTO_PUERTA_TRES_BISAGRAS,
  HOLGURA_FRENTE,
  type Cuerpo,
  type Tramo,
  type Mueble,
  type Pieza,
  type Material,
  type Herrajes,
  type ConsumoPlacas,
} from './dominio.ts'
import { type ListaPrecios, precio } from './precios.ts'
import { planificarTodo } from './corte.ts'

export function interiorDe(cuerpo: Cuerpo): number {
  return cuerpo.ancho - 2 * ESPESOR
}

export function anchoOcupado(tramo: Tramo): number {
  const suma = tramo.cuerpos.reduce((a, c) => a + c.ancho, 0)
  const compartidas = tramo.uniones.filter((u) => u === 'compartida').length
  return suma - compartidas * ESPESOR
}

export function contarLaterales(tramo: Tramo): number {
  const extremos =
    (tramo.extremoIzq === 'sin_lateral' ? 0 : 1) + (tramo.extremoDer === 'sin_lateral' ? 0 : 1)
  const internos = tramo.uniones.reduce((a, u) => a + (u === 'compartida' ? 1 : 2), 0)
  return extremos + internos
}

export function piezasDeTramo(tramo: Tramo, mueble: Mueble): Pieza[] {
  const piezas: Pieza[] = []
  const { alto, profundidad: prof, exteriorRevestido } = mueble
  const ultimo = tramo.cuerpos.length - 1

  const mat = (visible: boolean): Material =>
    visible && exteriorRevestido ? 'revestida' : 'blanca'

  const push = (
    tipo: Pieza['tipo'],
    cuerpoId: string,
    caja: Pieza['caja'],
    espesorEje: Pieza['espesorEje'],
    visible: boolean,
    vetaVertical: boolean,
    material?: Material,
  ) => {
    piezas.push({
      tipo,
      cuerpoId,
      caja,
      espesorEje,
      visible,
      vetaVertical,
      material: material ?? mat(visible),
    })
  }

  let x = 0

  tramo.cuerpos.forEach((cuerpo, i) => {
    const esquinero = cuerpo.tipo === 'esquinero'
    const anchoUtil = esquinero ? prof : cuerpo.ancho

    const hayIzq =
      !(i === 0 && tramo.extremoIzq === 'sin_lateral') &&
      !(i > 0 && tramo.uniones[i - 1] === 'compartida')
    const hayDer = !(i === ultimo && tramo.extremoDer === 'sin_lateral')

    if (hayIzq) {
      const visible = i === 0 && tramo.extremoIzq === 'visible'
      push(
        'lateral',
        cuerpo.id,
        { x, y: 0, z: 0, w: ESPESOR, h: alto, d: prof },
        'x',
        visible,
        true,
      )
    }
    if (hayDer) {
      const visible = i === ultimo && tramo.extremoDer === 'visible'
      push(
        'lateral',
        cuerpo.id,
        { x: x + anchoUtil - ESPESOR, y: 0, z: 0, w: ESPESOR, h: alto, d: prof },
        'x',
        visible,
        true,
      )
    }

    const ix = x + ESPESOR
    // Entre los laterales, tambien en el esquinero. anchoUtil ya vale prof
    // cuando el cuerpo es esquinero, asi que no hace falta distinguirlo: la
    // regla general de CLAUDE.md alcanza para los dos casos.
    const iw = anchoUtil - 2 * ESPESOR

    if (cuerpo.llevaPiso) {
      push('piso', cuerpo.id, { x: ix, y: 0, z: 0, w: iw, h: ESPESOR, d: prof }, 'y', false, false)
    }
    if (cuerpo.llevaTecho) {
      push(
        'techo',
        cuerpo.id,
        { x: ix, y: alto - ESPESOR, z: 0, w: iw, h: ESPESOR, d: prof },
        'y',
        false,
        false,
      )
    }
    for (let j = 0; j < cuerpo.estantes; j++) {
      const y = (alto * (j + 1)) / (cuerpo.estantes + 1)
      push(
        'estante',
        cuerpo.id,
        { x: ix, y, z: 0, w: iw, h: ESPESOR, d: prof - 2 },
        'y',
        false,
        false,
      )
    }

    if (cuerpo.llevaFondo) {
      push(
        'fondo',
        cuerpo.id,
        { x, y: 0, z: 0, w: anchoUtil, h: alto, d: FONDO_ESPESOR },
        'z',
        false,
        true,
        'fondo',
      )
    }

    const zFrente = prof

    // Limites horizontales del frente. Va de borde exterior a borde exterior,
    // salvo donde hay una union compartida: ahi el limite cae en el eje del
    // panel compartido, asi que cada vecino llega hasta la mitad y los dos
    // frentes se tocan sin pisarse. En una union doble los cuerpos no se
    // solapan y los frentes ya quedaban pegados.
    // La holgura es media de cada lado que de a un vecino, para que entre los
    // dos vecinos quede una completa.
    const vecinoIzq = i > 0
    const vecinoDer = i < ultimo
    const compartidaIzq = vecinoIzq && tramo.uniones[i - 1] === 'compartida'
    const compartidaDer = vecinoDer && tramo.uniones[i] === 'compartida'

    const frenteIzq = x + (compartidaIzq ? ESPESOR / 2 : 0) + (vecinoIzq ? HOLGURA_FRENTE / 2 : 0)
    const frenteDer =
      x + anchoUtil - (compartidaDer ? ESPESOR / 2 : 0) - (vecinoDer ? HOLGURA_FRENTE / 2 : 0)
    const anchoFrente = frenteDer - frenteIzq

    if (esquinero && cuerpo.anchoPuertaEsquinero) {
      // El ancho lo escribe Fernando a mano, porque parte del frente queda
      // tapado por el retorno del cuerpo vecino. Se respeta tal cual: solo se
      // ubica desde el limite que corresponde.
      push(
        'frente_puerta',
        cuerpo.id,
        { x: frenteIzq, y: 0, z: zFrente, w: cuerpo.anchoPuertaEsquinero, h: alto, d: ESPESOR },
        'z',
        true,
        true,
      )
    } else {
      for (let j = 0; j < cuerpo.puertas; j++) {
        // Entre dos puertas del mismo cuerpo va una holgura completa.
        const w = (anchoFrente - (cuerpo.puertas - 1) * HOLGURA_FRENTE) / cuerpo.puertas
        push(
          'frente_puerta',
          cuerpo.id,
          { x: frenteIzq + j * (w + HOLGURA_FRENTE), y: 0, z: zFrente, w, h: alto, d: ESPESOR },
          'z',
          true,
          true,
        )
      }
      for (let j = 0; j < cuerpo.cajones; j++) {
        const h = alto / cuerpo.cajones
        push(
          'frente_cajon',
          cuerpo.id,
          { x: frenteIzq, y: j * h, z: zFrente, w: anchoFrente, h, d: ESPESOR },
          'z',
          true,
          true,
        )
      }
    }

    const compartida = i < ultimo && tramo.uniones[i] === 'compartida'
    x += anchoUtil - (compartida ? ESPESOR : 0)
  })

  return piezas
}

export function piezasDeMueble(mueble: Mueble): Pieza[] {
  return mueble.tramos.flatMap((t) => piezasDeTramo(t, mueble))
}

export function consumoPlacas(piezas: Pieza[]): ConsumoPlacas[] {
  return planificarTodo(piezas).map((r) => ({
    material: r.material,
    areaCm2: r.areaPiezas,
    placas: r.placasCobradas,
    placasEnteras: r.placasEnteras,
    aprovechamiento: r.aprovechamiento,
  }))
}

export function puertasDe(cuerpo: Cuerpo): number {
  // El esquinero lleva puertas: 0 porque su frente sale de
  // anchoPuertaEsquinero. Se cuenta una sola vez, antes de cualquier bifurcacion.
  return cuerpo.tipo === 'esquinero' && cuerpo.anchoPuertaEsquinero ? 1 : cuerpo.puertas
}

export function bisagrasDe(cuerpo: Cuerpo, altoPuerta: number): number {
  const puertas = puertasDe(cuerpo)
  if (cuerpo.bisagrasPorPuerta) return puertas * cuerpo.bisagrasPorPuerta
  const sugeridas = altoPuerta > ALTO_PUERTA_TRES_BISAGRAS ? 3 : 2
  return puertas * sugeridas
}

export function contarHerrajes(mueble: Mueble): Herrajes {
  let bisagras = 0
  let correderas = 0
  let manijas = 0

  for (const tramo of mueble.tramos) {
    for (const cuerpo of tramo.cuerpos) {
      bisagras += bisagrasDe(cuerpo, mueble.alto)
      correderas += cuerpo.cajones
      const frentes = cuerpo.cajones + puertasDe(cuerpo)
      if (mueble.llevaManijas) manijas += frentes
    }
  }

  return { bisagras, correderas, manijas }
}

export interface LineaMateriales {
  codigo: string
  cantidad: number
  precioUnitario: number
  subtotal: number
}

export interface Cotizacion {
  lineas: LineaMateriales[]
  subtotalMateriales: number
  varios: number
  totalMateriales: number
  efectivo: number
  bancarizado: number
  tarjeta: number
}

export function cotizarDesdeLineas(lineas: LineaMateriales[], variosManual?: number): Cotizacion {
  const subtotalMateriales = lineas.reduce((a, l) => a + l.subtotal, 0)
  const varios = variosManual ?? subtotalMateriales * MARGEN_VARIOS
  const totalMateriales = subtotalMateriales + varios
  const efectivo = totalMateriales * MULTIPLICADOR_MANO_OBRA
  const bancarizado = efectivo * (1 + RECARGO_BANCARIZADO)
  const tarjeta = bancarizado * (1 + RECARGO_TARJETA)
  return {
    lineas,
    subtotalMateriales,
    varios,
    totalMateriales,
    efectivo,
    bancarizado,
    tarjeta,
  }
}

export interface OpcionesCotizacion {
  codigoRevestida?: string
  codigoBisagra?: string
  codigoCorredera?: string
}

export function cotizarMueble(
  mueble: Mueble,
  lista: ListaPrecios,
  opciones: OpcionesCotizacion = {},
): Cotizacion {
  const piezas = piezasDeMueble(mueble)
  const placas = consumoPlacas(piezas)
  const herrajes = contarHerrajes(mueble)

  const codigoRevestida = opciones.codigoRevestida ?? 'placa_revestida_a'
  const codigoBisagra =
    opciones.codigoBisagra ?? (mueble.cierreSuavePuertas ? 'bisagra_suave' : 'bisagra_simple')
  const codigoCorredera =
    opciones.codigoCorredera ?? (mueble.cierreSuaveCajones ? 'corredera_suave' : 'corredera_simple')

  const lineas: LineaMateriales[] = []

  const agregar = (codigo: string, cantidad: number) => {
    if (cantidad <= 0) return
    const precioUnitario = precio(lista, codigo)
    lineas.push({
      codigo,
      cantidad,
      precioUnitario,
      subtotal: cantidad * precioUnitario,
    })
  }

  for (const c of placas) {
    const codigo =
      c.material === 'blanca' ? 'placa_blanca' : c.material === 'fondo' ? 'fondo' : codigoRevestida
    agregar(codigo, c.placas)
  }

  agregar(codigoBisagra, herrajes.bisagras)
  agregar(codigoCorredera, herrajes.correderas)
  agregar('manija', herrajes.manijas)

  return cotizarDesdeLineas(lineas)
}

export function sugerenciasRedondeo(efectivo: number): number[] {
  const a = Math.floor(efectivo / 10000) * 10000
  const b = Math.floor(efectivo / 50000) * 50000
  const c = Math.floor(efectivo / 100000) * 100000
  return [...new Set([a, b, c])].filter((x) => x > 0)
}

// redondearMediaPlaca vivia duplicada, identica, aca y en corte.ts. Queda la
// de corte.ts, que es donde se usa, y se reexporta para no cambiar lo que ve
// quien importa el motor.
export { planificarTodo, planificarCorte, redondearMediaPlaca } from './corte.ts'
export type { ResultadoCorte, PlacaCortada } from './corte.ts'
export {
  ESPESOR,
  FONDO_ESPESOR,
  PLACA_ANCHO,
  PLACA_ALTO,
  KERF,
  medidasCorte,
  areaCorte,
  cuerpoVacio,
} from './dominio.ts'
export type { Pieza, Cuerpo, Tramo, Mueble, Material } from './dominio.ts'
export { LISTA_CUADERNO, pendientes } from './precios.ts'
