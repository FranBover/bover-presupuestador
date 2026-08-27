export type Confianza = 'confirmado' | 'inferido' | 'pendiente'

/** Como agrupa la pantalla 9. ESPECIFICACION 6.9 la pide agrupada por
 *  categoria. Es un campo explicito y no algo derivado del prefijo del codigo:
 *  algun dia va a haber un item cuyo codigo no siga el patron. */
export type CategoriaPrecio = 'placas' | 'herrajes' | 'otros'

export interface ItemPrecio {
  codigo: string
  descripcion: string
  unidad: string
  categoria: CategoriaPrecio
  precio: number
  /** ISO corta, aaaa-mm-dd. La pantalla 9 la marca en rojo a los 30 dias. */
  actualizadoEn: string
  confianza: Confianza
  origen: string
}

export interface ListaPrecios {
  id: string
  vigenteDesde: string
  items: Record<string, ItemPrecio>
}

// Toda la lista del cuaderno es de la misma fecha: no hay item que se haya
// actualizado por separado.
const JUNIO_2025 = '2025-06-01'

// La categoria va como argumento y no sale de una tabla aparte: asi no se puede
// agregar un item nuevo y olvidarse de categorizarlo.
function item(
  codigo: string,
  descripcion: string,
  unidad: string,
  categoria: CategoriaPrecio,
  precio: number,
  confianza: Confianza,
  origen: string,
  actualizadoEn: string = JUNIO_2025,
): ItemPrecio {
  return { codigo, descripcion, unidad, categoria, precio, actualizadoEn, confianza, origen }
}

export const LISTA_CUADERNO: ListaPrecios = {
  id: 'cuaderno-2025',
  vigenteDesde: '2025-06-01',
  items: {
    placa_blanca: item(
      'placa_blanca',
      'Placa MDF blanca 18mm 183x275',
      'placa',
      'placas',
      93000,
      'inferido',
      'Foto 2: 2 1/2 placas = 230.000. Foto 3: 1 placa = 93.000',
    ),
    placa_revestida_a: item(
      'placa_revestida_a',
      'Placa MDF revestida gama A 18mm',
      'placa',
      'placas',
      122200,
      'inferido',
      'Foto 3: 3 placas = 366.600',
    ),
    placa_revestida_b: item(
      'placa_revestida_b',
      'Placa MDF revestida gama B 18mm',
      'placa',
      'placas',
      138300,
      'inferido',
      'Foto 3: 1 placa = 138.300 y 3 placas = 414.000',
    ),
    fondo: item(
      'fondo',
      'Placa de fondo 3mm',
      'placa',
      'placas',
      35000,
      'confirmado',
      'Foto 2 y foto 3: 1 fondo = 35.000 en dos bloques distintos',
    ),
    bisagra_simple: item(
      'bisagra_simple',
      'Bisagra cierre simple',
      'unidad',
      'herrajes',
      2000,
      'inferido',
      'Foto 3: 16 bisagras = 32.000',
    ),
    bisagra_suave: item(
      'bisagra_suave',
      'Bisagra cierre suave',
      'unidad',
      'herrajes',
      3000,
      'inferido',
      'Foto 2: 8 bisagras = 24.000. Falta confirmar si la diferencia es el cierre suave',
    ),
    corredera_simple: item(
      'corredera_simple',
      'Corredera cierre simple (juego por cajon)',
      'cajon',
      'herrajes',
      20000,
      'inferido',
      'Foto 2: 3 correderas = 60.000',
    ),
    corredera_suave: item(
      'corredera_suave',
      'Corredera cierre suave (juego por cajon)',
      'cajon',
      'herrajes',
      25000,
      'inferido',
      'Foto 3: 3 correderas = 75.000. Otro bloque da 30.000, hay mas de un tipo',
    ),
    manija: item(
      'manija',
      'Manija',
      'unidad',
      'herrajes',
      5000,
      'confirmado',
      'Foto 2: 6 = 30.000. Foto 3: 2 = 10.000 y 3 = 15.000',
    ),
    perfil_aluminio: item(
      'perfil_aluminio',
      'Perfil de aluminio tipo C',
      'unidad',
      'herrajes',
      40000,
      'inferido',
      'Foto 3: 1 1/2 perfil = 60.000',
    ),
    kit: item(
      'kit',
      'Kit x 200',
      'unidad',
      'otros',
      100000,
      'pendiente',
      'Foto 3: 1 kit = 100.000. Aparece una sola vez y no se sabe que incluye. Preguntado a Fernando',
    ),
    zocalo: item(
      'zocalo',
      'Zocalo',
      'metro',
      'otros',
      0,
      'pendiente',
      'No aparece desglosado en el cuaderno',
    ),
    tapacantos: item(
      'tapacantos',
      'Tapacantos',
      'metro',
      'otros',
      0,
      'pendiente',
      'Va dentro del 10% de varios, no se cotiza aparte',
    ),
  },
}

/**
 * La lista no tiene el item que el calculo pidio.
 *
 * Es una clase y no un Error suelto para que quien lo agarre pueda distinguirlo
 * de cualquier otra falla sin leerle el mensaje: un `instanceof` no se rompe el
 * dia que la frase cambie. Quien lo necesita es la capa de datos, que segun sea
 * esto u otra cosa lleva a Fernando a la pantalla de precios o no.
 */
export class PrecioFaltante extends Error {
  readonly codigo: string

  constructor(codigo: string) {
    super(`No hay precio cargado para "${codigo}"`)
    this.name = 'PrecioFaltante'
    this.codigo = codigo
  }
}

export function precio(lista: ListaPrecios, codigo: string): number {
  const it = lista.items[codigo]
  if (!it) throw new PrecioFaltante(codigo)
  return it.precio
}

export function pendientes(lista: ListaPrecios): ItemPrecio[] {
  return Object.values(lista.items).filter((i) => i.confianza !== 'confirmado')
}
