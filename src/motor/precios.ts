export type Confianza = 'confirmado' | 'inferido' | 'pendiente'

export interface ItemPrecio {
  codigo: string
  descripcion: string
  unidad: string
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

function item(
  codigo: string,
  descripcion: string,
  unidad: string,
  precio: number,
  confianza: Confianza,
  origen: string,
  actualizadoEn: string = JUNIO_2025,
): ItemPrecio {
  return { codigo, descripcion, unidad, precio, actualizadoEn, confianza, origen }
}

export const LISTA_CUADERNO: ListaPrecios = {
  id: 'cuaderno-2025',
  vigenteDesde: '2025-06-01',
  items: {
    placa_blanca: item(
      'placa_blanca',
      'Placa MDF blanca 18mm 183x275',
      'placa',
      93000,
      'inferido',
      'Foto 2: 2 1/2 placas = 230.000. Foto 3: 1 placa = 93.000',
    ),
    placa_revestida_a: item(
      'placa_revestida_a',
      'Placa MDF revestida gama A 18mm',
      'placa',
      122200,
      'inferido',
      'Foto 3: 3 placas = 366.600',
    ),
    placa_revestida_b: item(
      'placa_revestida_b',
      'Placa MDF revestida gama B 18mm',
      'placa',
      138300,
      'inferido',
      'Foto 3: 1 placa = 138.300 y 3 placas = 414.000',
    ),
    fondo: item(
      'fondo',
      'Placa de fondo 3mm',
      'placa',
      35000,
      'confirmado',
      'Foto 2 y foto 3: 1 fondo = 35.000 en dos bloques distintos',
    ),
    bisagra_simple: item(
      'bisagra_simple',
      'Bisagra cierre simple',
      'unidad',
      2000,
      'inferido',
      'Foto 3: 16 bisagras = 32.000',
    ),
    bisagra_suave: item(
      'bisagra_suave',
      'Bisagra cierre suave',
      'unidad',
      3000,
      'inferido',
      'Foto 2: 8 bisagras = 24.000. Falta confirmar si la diferencia es el cierre suave',
    ),
    corredera_simple: item(
      'corredera_simple',
      'Corredera cierre simple (juego por cajon)',
      'cajon',
      20000,
      'inferido',
      'Foto 2: 3 correderas = 60.000',
    ),
    corredera_suave: item(
      'corredera_suave',
      'Corredera cierre suave (juego por cajon)',
      'cajon',
      25000,
      'inferido',
      'Foto 3: 3 correderas = 75.000. Otro bloque da 30.000, hay mas de un tipo',
    ),
    manija: item(
      'manija',
      'Manija',
      'unidad',
      5000,
      'confirmado',
      'Foto 2: 6 = 30.000. Foto 3: 2 = 10.000 y 3 = 15.000',
    ),
    perfil_aluminio: item(
      'perfil_aluminio',
      'Perfil de aluminio tipo C',
      'unidad',
      40000,
      'inferido',
      'Foto 3: 1 1/2 perfil = 60.000',
    ),
    kit: item(
      'kit',
      'Kit x 200',
      'unidad',
      100000,
      'pendiente',
      'Foto 3: 1 kit = 100.000. Aparece una sola vez y no se sabe que incluye. Preguntado a Fernando',
    ),
    zocalo: item(
      'zocalo',
      'Zocalo',
      'metro',
      0,
      'pendiente',
      'No aparece desglosado en el cuaderno',
    ),
    tapacantos: item(
      'tapacantos',
      'Tapacantos',
      'metro',
      0,
      'pendiente',
      'Va dentro del 10% de varios, no se cotiza aparte',
    ),
  },
}

export function precio(lista: ListaPrecios, codigo: string): number {
  const it = lista.items[codigo]
  if (!it) throw new Error(`No hay precio cargado para "${codigo}"`)
  return it.precio
}

export function pendientes(lista: ListaPrecios): ItemPrecio[] {
  return Object.values(lista.items).filter((i) => i.confianza !== 'confirmado')
}
