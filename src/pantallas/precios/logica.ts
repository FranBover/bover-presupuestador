import type { CategoriaPrecio, ItemPrecio } from '../../motor/motor.ts'

// Toda la logica de la pantalla 9 que no necesita React, para poder testearla
// en environment: 'node' sin librerias de componentes.

/**
 * A los cuantos dias un precio se marca en rojo. ESPECIFICACION 6.9.
 *
 * Es el unico recordatorio que Fernando va a tener para actualizar la lista.
 */
export const DIAS_PARA_VENCER = 30

/** Dias enteros entre dos fechas aaaa-mm-dd. */
export function diasEntre(desde: string, hasta: string): number {
  const a = Date.parse(`${desde}T00:00:00Z`)
  const b = Date.parse(`${hasta}T00:00:00Z`)
  if (Number.isNaN(a) || Number.isNaN(b)) return 0
  return Math.floor((b - a) / 86_400_000)
}

/** Si el precio quedo viejo. La fecha de hoy se pasa: no se lee del reloj. */
export function estaVencido(item: ItemPrecio, hoy: string): boolean {
  return diasEntre(item.actualizadoEn, hoy) > DIAS_PARA_VENCER
}

/**
 * Un precio en 0 no es un precio viejo: es un precio que nunca existio.
 *
 * Si Fernando cotiza un mueble con zocalo, el calculo le sale mal y nadie
 * avisa. Por eso es un estado aparte y no un caso de "desactualizado".
 */
export function estaSinCargar(item: ItemPrecio): boolean {
  return item.precio === 0
}

export type EstadoItem = 'sin_cargar' | 'vencido' | 'al_dia'

export function estadoDelItem(item: ItemPrecio, hoy: string): EstadoItem {
  if (estaSinCargar(item)) return 'sin_cargar'
  if (estaVencido(item, hoy)) return 'vencido'
  return 'al_dia'
}

// ─────────────────────────────────────────────────────────────────────────────
// Pesos
// ─────────────────────────────────────────────────────────────────────────────

/**
 * 93000 -> "93.000". A la argentina, que es como los lee el.
 *
 * Agrupado a mano en vez de toLocaleString para que no dependa de que datos de
 * idioma tenga el dispositivo: el mismo numero se ve igual en todos lados.
 */
export function formatearPesos(n: number): string {
  const entero = Math.round(Math.abs(n))
  const conPuntos = entero.toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.')
  return n < 0 ? `-${conPuntos}` : conPuntos
}

/**
 * Lo que se tipea, de vuelta a numero. Devuelve null si no se entiende.
 *
 * Se interpreta a la argentina: el punto separa miles y la coma decimales. Los
 * precios van en pesos enteros (CLAUDE.md), asi que los decimales se redondean.
 */
export function interpretarPesos(texto: string): number | null {
  const limpio = texto.replace(/[^\d.,-]/g, '').trim()
  if (limpio === '' || limpio === '-') return null

  const negativo = limpio.startsWith('-')
  const sinSigno = limpio.replace(/-/g, '')
  // Punto = miles, coma = decimales.
  const normalizado = sinSigno.replace(/\./g, '').replace(',', '.')
  const valor = Number(normalizado)
  if (!Number.isFinite(valor)) return null

  return Math.round(negativo ? -valor : valor)
}

// ─────────────────────────────────────────────────────────────────────────────
// Cambios entre dos versiones
// ─────────────────────────────────────────────────────────────────────────────

export interface CambioDePrecio {
  codigo: string
  descripcion: string
  antes: number | null
  despues: number | null
}

/**
 * Que cambio entre dos versiones de la lista. Es lo que muestra el historial y
 * tambien lo que cuenta la barra de "sin guardar".
 *
 * Un item que aparece o desaparece tambien cuenta como cambio.
 */
export function cambiosEntre(
  anterior: Record<string, ItemPrecio>,
  nueva: Record<string, ItemPrecio>,
): CambioDePrecio[] {
  const codigos = [...new Set([...Object.keys(anterior), ...Object.keys(nueva)])].sort()
  const cambios: CambioDePrecio[] = []

  for (const codigo of codigos) {
    const a = anterior[codigo]
    const b = nueva[codigo]
    if (a && b && a.precio === b.precio) continue
    cambios.push({
      codigo,
      descripcion: (b ?? a).descripcion,
      antes: a ? a.precio : null,
      despues: b ? b.precio : null,
    })
  }

  return cambios
}

export function contarCambios(
  anterior: Record<string, ItemPrecio>,
  nueva: Record<string, ItemPrecio>,
): number {
  return cambiosEntre(anterior, nueva).length
}

// ─────────────────────────────────────────────────────────────────────────────
// Agrupado
// ─────────────────────────────────────────────────────────────────────────────

export const CATEGORIAS: { clave: CategoriaPrecio; titulo: string }[] = [
  { clave: 'placas', titulo: 'Placas' },
  { clave: 'herrajes', titulo: 'Herrajes' },
  { clave: 'otros', titulo: 'Otros' },
]

export interface GrupoDeItems {
  clave: CategoriaPrecio
  titulo: string
  items: ItemPrecio[]
}

export function agruparPorCategoria(items: Record<string, ItemPrecio>): GrupoDeItems[] {
  const todos = Object.values(items)
  return CATEGORIAS.map(({ clave, titulo }) => ({
    clave,
    titulo,
    items: todos
      .filter((i) => i.categoria === clave)
      .sort((a, b) => a.descripcion.localeCompare(b.descripcion, 'es')),
  })).filter((g) => g.items.length > 0)
}

// ─────────────────────────────────────────────────────────────────────────────
// El ajuste general
// ─────────────────────────────────────────────────────────────────────────────

export interface ResumenAjuste {
  porcentaje: number
  /** Cuantos items se van a mover. */
  seAjustan: number
  /** Cuantos quedan intactos por estar en 0. */
  enCero: number
  /** Un caso concreto de "de tanto a tanto", para que un 150 mal tipeado se vea. */
  ejemplo?: { descripcion: string; antes: number; despues: number }
}

export function resumirAjuste(
  items: Record<string, ItemPrecio>,
  porcentaje: number,
): ResumenAjuste {
  const todos = Object.values(items)
  const conPrecio = todos.filter((i) => i.precio > 0)
  // El mas caro es el que hace mas evidente un porcentaje mal tipeado.
  const masCaro = conPrecio.reduce<ItemPrecio | undefined>(
    (mayor, i) => (!mayor || i.precio > mayor.precio ? i : mayor),
    undefined,
  )

  return {
    porcentaje,
    seAjustan: conPrecio.length,
    enCero: todos.length - conPrecio.length,
    ejemplo: masCaro && {
      descripcion: masCaro.descripcion,
      antes: masCaro.precio,
      despues: Math.round(masCaro.precio * (1 + porcentaje / 100)),
    },
  }
}

/** El porcentaje que se tipea, a numero. Devuelve null si no se entiende. */
export function interpretarPorcentaje(texto: string): number | null {
  const limpio = texto
    .replace(/[^\d.,-]/g, '')
    .replace(',', '.')
    .trim()
  if (limpio === '' || limpio === '-') return null
  const valor = Number(limpio)
  return Number.isFinite(valor) ? valor : null
}

export function formatearPorcentaje(p: number): string {
  const texto = Number.isInteger(p) ? String(Math.abs(p)) : String(Math.abs(p)).replace('.', ',')
  return `${p < 0 ? '-' : '+'}${texto} %`
}

/** Hoy, en aaaa-mm-dd. Aparte para que los tests pasen su propia fecha. */
export function hoyISO(): string {
  return new Date().toISOString().slice(0, 10)
}
