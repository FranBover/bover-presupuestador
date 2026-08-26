import type { Confianza, ItemPrecio } from '../../motor/motor.ts'
import type { Respaldo } from '../../datos/respaldo.ts'
import {
  diasEntre,
  DIAS_PARA_VENCER,
  estadoDelItem,
  formatearPesos,
  formatearPorcentaje,
  type CambioDePrecio,
  type ResumenAjuste,
} from './logica.ts'

// ─────────────────────────────────────────────────────────────────────────────
// LA UNIDAD PURA ES LA FRASE, NO EL NUMERO.
//
// Los tres defectos que aparecieron recorriendo la pantalla en la tarea 2.3 no
// eran errores de logica: "$38500" sin formatear y "se pierden 1 cambio" eran
// errores de cableado. La funcion de formato existia y no se llamo; la
// concordancia de plural nunca se habia extraido.
//
// Con formatearPesos() suelto siempre queda algun lugar donde alguien no la
// llamo. Con mensajeDeDescarte() que devuelve la oracion completa, el error no
// puede existir: se testea el texto entero en environment: 'node'.
//
// Regla para el hito 3: si un texto tiene un numero adentro o cambia de forma
// segun una cantidad, se arma aca y se testea entero.
// ─────────────────────────────────────────────────────────────────────────────

/** "1 cambio" / "3 cambios". */
export function contar(n: number, singular: string, plural: string): string {
  return `${n} ${n === 1 ? singular : plural}`
}

export interface Mensaje {
  pregunta: string
  detalle: string[]
  confirmar: string
}

// ─────────────────────────────────────────────────────────────────────────────
// Estado de un item
// ─────────────────────────────────────────────────────────────────────────────

export interface TextoDeEstado {
  /** Lo que se lee al lado del precio. */
  antiguedad: string
  /** Si va en rojo. El color nunca va solo: la palabra ya esta en antiguedad. */
  esAlerta: boolean
  confianza: string
  /** Por que ese sello, para revelar al tocarlo. */
  explicacionConfianza: string
}

const SELLO: Record<Confianza, string> = {
  confirmado: 'Confirmado',
  inferido: 'Inferido',
  pendiente: 'A confirmar',
}

const EXPLICACION: Record<Confianza, string> = {
  // No nombra una fuente concreta a proposito: un item confirmado puede venir
  // del cuaderno o de que Fernando lo escribio a mano, y el origen que se
  // muestra justo abajo ya dice cual de las dos.
  confirmado: 'Este precio está confirmado y el cálculo lo usa con confianza.',
  inferido: 'Este precio se dedujo de una sola cuenta del cuaderno. Puede estar mal.',
  pendiente: 'Este precio todavía no está confirmado, pero el cálculo lo usa igual.',
}

export function textoDeEstado(item: ItemPrecio, hoy: string): TextoDeEstado {
  const estado = estadoDelItem(item, hoy)
  const dias = diasEntre(item.actualizadoEn, hoy)

  const antiguedad =
    estado === 'sin_cargar'
      ? 'Sin precio cargado'
      : estado === 'vencido'
        ? `Desactualizado · ${contar(dias, 'día', 'días')}`
        : dias === 0
          ? 'Actualizado hoy'
          : `Actualizado hace ${contar(dias, 'día', 'días')}`

  return {
    antiguedad,
    esAlerta: estado !== 'al_dia',
    confianza: SELLO[item.confianza],
    explicacionConfianza: EXPLICACION[item.confianza],
  }
}

/**
 * El origen que queda cuando Fernando escribe un precio a mano.
 *
 * Reemplaza al del cuaderno, que dejaria de ser cierto: el numero ya no sale de
 * esa cuenta.
 */
export function origenAMano(fecha: string): string {
  return `Cargado a mano el ${fecha}`
}

/** De dónde salió el número. Es lo que permite decidir si estaba bien o mal. */
export function textoDeOrigen(item: ItemPrecio): string {
  return item.origen
}

/**
 * Lo que hay que decir al tocar la gama de precio de un acabado.
 *
 * Ninguno de los revestidos tiene confirmada su gama: hoy los tres apuntan a
 * placa_revestida_a porque había que poner algo.
 */
export function explicacionDeGama(confianza: Confianza, nombreDelItem: string): string {
  if (confianza === 'confirmado') {
    return `Este acabado se cobra como ${nombreDelItem}, y eso está confirmado.`
  }
  return `Suponemos que este acabado se cobra como ${nombreDelItem}, pero no está confirmado a qué gama pertenece. Falta preguntártelo.`
}

// ─────────────────────────────────────────────────────────────────────────────
// Las tres confirmaciones
// ─────────────────────────────────────────────────────────────────────────────

export function mensajeDeDescarte(cambios: CambioDePrecio[]): Mensaje {
  return {
    pregunta: `¿Descartar ${contar(cambios.length, 'cambio', 'cambios')}?`,
    detalle: cambios.map((c) => `${c.descripcion} vuelve a $${formatearPesos(c.antes ?? 0)}.`),
    confirmar: 'Descartar',
  }
}

export function mensajeDeSalida(cambios: CambioDePrecio[]): Mensaje {
  const n = cambios.length
  return {
    pregunta: 'Tenés precios sin guardar',
    detalle: [
      `Si salís ahora se ${n === 1 ? 'pierde' : 'pierden'} ${contar(n, 'cambio', 'cambios')}.`,
    ],
    confirmar: 'Salir sin guardar',
  }
}

export function mensajeDeAjuste(resumen: ResumenAjuste): Mensaje {
  const detalle: string[] = []

  // El ejemplo concreto es lo que hace visible un 150 tipeado por error: el
  // numero de llegada se lee y salta a la vista antes de confirmar.
  if (resumen.ejemplo) {
    detalle.push(
      `${resumen.ejemplo.descripcion}: de $${formatearPesos(resumen.ejemplo.antes)} a $${formatearPesos(resumen.ejemplo.despues)}.`,
    )
  }
  if (resumen.enCero > 0) {
    detalle.push(
      `${contar(resumen.enCero, 'ítem', 'ítems')} sin precio cargado ${resumen.enCero === 1 ? 'queda como está' : 'quedan como están'}, en cero.`,
    )
  }
  detalle.push('Se crea una versión nueva de la lista.')

  return {
    pregunta: `¿Ajustar ${contar(resumen.seAjustan, 'precio', 'precios')} ${formatearPorcentaje(resumen.porcentaje)}?`,
    detalle,
    confirmar: 'Sí, ajustar',
  }
}

export function mensajeDeRestauracion(respaldo: Respaldo): Mensaje {
  const fecha = respaldo.exportadoEn.slice(0, 10)
  const trae = [
    contar(respaldo.presupuestos.length, 'presupuesto', 'presupuestos'),
    contar(respaldo.clientes.length, 'cliente', 'clientes'),
    contar(respaldo.listasPrecios.length, 'versión de precios', 'versiones de precios'),
    contar(respaldo.acabados.length, 'acabado', 'acabados'),
  ]

  return {
    pregunta: 'Restaurar reemplaza todo lo que hay ahora',
    detalle: [
      'Se borran los presupuestos, los clientes, las listas de precios y los acabados que tenés hoy, y quedan los del archivo. No se mezclan.',
      `El archivo es del ${fecha} y trae ${enumerar(trae)}.`,
      'Todo lo posterior a esa fecha se pierde. Si no estás seguro, exportá primero.',
    ],
    confirmar: 'Reemplazar todo',
  }
}

/** "a, b y c". */
export function enumerar(partes: string[]): string {
  if (partes.length <= 1) return partes[0] ?? ''
  return `${partes.slice(0, -1).join(', ')} y ${partes[partes.length - 1]}`
}

// ─────────────────────────────────────────────────────────────────────────────
// Avisos de la pantalla
//
// Estos cuatro estaban armados dentro de los componentes y los cuatro fallaban
// en singular: "1 items sin precio cargado", "hace 1 dias", "1 de 4 apuntan",
// "Ver las 1 version". La regla de DECISIONES-TECNICAS 0 estaba escrita y no
// aplicada en toda la pantalla.
// ─────────────────────────────────────────────────────────────────────────────

export function avisoDeSinCargar(cuantos: number): { titulo: string; explicacion: string } | null {
  if (cuantos === 0) return null
  return {
    titulo: `${contar(cuantos, 'ítem', 'ítems')} sin precio cargado.`,
    explicacion:
      cuantos === 1
        ? 'No es que esté desactualizado: nunca tuvo precio. Un mueble que lo use se va a cotizar de menos sin que nadie avise.'
        : 'No es que estén desactualizados: nunca tuvieron precio. Un mueble que los use se va a cotizar de menos sin que nadie avise.',
  }
}

/** La antigüedad de la lista entera. Devuelve null si todavía no está vieja. */
export function antiguedadDeLaLista(dias: number): string | null {
  if (dias <= DIAS_PARA_VENCER) return null
  return `hace ${contar(dias, 'día', 'días')}`
}

/** El renglón que abre la hoja del historial. */
export function textoDeEnlaceAHistorial(versiones: number): string {
  return versiones === 1
    ? 'Ver la única versión de la lista'
    : `Ver las ${versiones} versiones de la lista`
}

/** Cuántos acabados apuntan a una gama que es suposición nuestra. */
export function avisoDeGamasSupuestas(supuestos: number, total: number): string | null {
  if (supuestos === 0) return null
  return `${supuestos} de ${total} ${supuestos === 1 ? 'apunta' : 'apuntan'} a una gama de precio que es una suposición nuestra. Falta que digas a qué gama pertenece cada acabado.`
}

// ─────────────────────────────────────────────────────────────────────────────
// La barra
// ─────────────────────────────────────────────────────────────────────────────

export function resumenDeCambios(cambios: CambioDePrecio[]): {
  titulo: string
  aclaracion: string
} {
  return {
    titulo: contar(cambios.length, 'precio cambiado', 'precios cambiados'),
    aclaracion: cambios.length === 1 ? 'Todavía no se guardó' : 'Todavía no se guardaron',
  }
}

export function notaDeEdicion(cantidad: number): string {
  return `Edición a mano · ${contar(cantidad, 'precio', 'precios')}`
}

export function resumenDeVersion(
  fecha: string,
  esVigente: boolean,
  cambios: number | null,
): string {
  const partes = [fecha]
  if (esVigente) partes.push('vigente')
  partes.push(
    cambios === null ? 'lista inicial' : contar(cambios, 'ítem cambió', 'ítems cambiaron'),
  )
  return partes.join(' · ')
}
