import type { EstadoPresupuesto, FallaDeCalculo } from '../../datos/tipos.ts'
import { contar } from '../precios/textos.ts'
import { DIAS_PARA_VENCER, formatearPesos } from '../precios/logica.ts'

// Los textos de la pantalla 1, armados enteros. La regla es la de
// DECISIONES-TECNICAS 0: si un texto lleva una cantidad adentro, se arma en una
// funcion pura y se testea completo.
//
// `contar`, `formatearPesos` y `DIAS_PARA_VENCER` se importan de la pantalla de
// precios en vez de reescribirse. Cuando una tercera pantalla los pida conviene
// mudarlos a un lugar comun; con dos todavia no paga.

// ─────────────────────────────────────────────────────────────────────────────
// El aviso de precios viejos
//
// ESPECIFICACION 6.1: es el UNICO recordatorio que Fernando va a tener para
// actualizar los precios. Si no funciona, la app entera cotiza con numeros de
// junio de 2025 y nadie se entera.
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Devuelve null si la lista todavia esta al dia.
 *
 * Dice cuantos dias, no "hace mas de 30": hoy son mas de 450, y ese numero
 * dicho en la cara es mas eficaz que cualquier redaccion.
 */
export function avisoDeListaVieja(dias: number): { titulo: string; accion: string } | null {
  if (dias <= DIAS_PARA_VENCER) return null
  return {
    titulo: `Los precios tienen ${contar(dias, 'día', 'días')}.`,
    accion: 'Actualizalos antes de cotizar',
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// La lista
// ─────────────────────────────────────────────────────────────────────────────

/** Lo que se lee en la fila. El color nunca va solo. */
export const NOMBRE_DE_ESTADO: Record<EstadoPresupuesto, string> = {
  borrador: 'Borrador',
  enviado: 'Enviado',
  aceptado: 'Aceptado',
  rechazado: 'Rechazado',
}

/** Lo que va donde iria el nombre del cliente cuando todavia no hay. */
export const SIN_CLIENTE = 'Falta el cliente'

export function nombreEnLaFila(clienteNombre: string | null): string {
  return clienteNombre ?? SIN_CLIENTE
}

export function totalEnLaFila(totalEfectivo: number): string {
  // Un presupuesto recien creado no tiene muebles, asi que no tiene total.
  return totalEfectivo > 0 ? `$${formatearPesos(totalEfectivo)}` : 'Sin muebles'
}

/**
 * Lo que se dice en la fila de un borrador cuyos precios se movieron.
 *
 * Dice de cuanto a cuanto. "Los precios cambiaron" a secas es un aviso que no
 * informa: no distingue mil pesos de cien mil, y repetido en cinco filas se
 * vuelve ruido que se ignora. Los dos numeros existen porque el recalculo pasa
 * al guardar la version de precios y deja escrito el total anterior; la fila no
 * corre el motor.
 *
 * Devuelve null cuando no hay nada que decir: sin total anterior, o cuando el
 * cambio de precios no movio el numero.
 */
export function preciosMovidos(anterior: number | undefined, ahora: number): string | null {
  if (anterior === undefined || anterior === ahora) return null
  return `Los precios cambiaron · de $${formatearPesos(anterior)} a $${formatearPesos(ahora)}`
}

/**
 * Lo que se dice en la fila de un presupuesto que el motor no pudo cotizar.
 *
 * Pesa mas que "los precios cambiaron" y lo tapa: ahi el numero es viejo, aca
 * no corresponde a ningun precio real, y eso es mas urgente. Por eso el titulo
 * dice que el total NO ES el del presupuesto, en vez de explicar el error: lo
 * que Fernando necesita saber es que no puede confiar en ese numero.
 *
 * La accion es lo unico que cambia segun el motivo, porque es lo unico que
 * cambia para el: si falta un precio, hay algo que hacer y la fila lo lleva
 * ahi. Si es otra cosa, no hay ninguna pantalla que lo arregle y prometerle una
 * seria mentirle.
 */
export function avisoDeFalla(falla: FallaDeCalculo | undefined): {
  titulo: string
  accion: string
} | null {
  if (!falla) return null
  return {
    titulo: 'No se puede calcular.',
    accion:
      falla.motivo === 'falta_precio'
        ? 'Falta cargar un precio en la lista'
        : 'El total es el de la última vez que se pudo',
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// El buscador
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Un presupuesto sin cliente no tiene con que matchear una busqueda por nombre.
 * Se los deja fuera del resultado, pero se dice cuantos quedaron afuera: son
 * trabajo empezado y no pueden desaparecer en silencio.
 */
export function avisoDeSinClienteEnLaBusqueda(cuantos: number): string | null {
  if (cuantos === 0) return null
  return cuantos === 1
    ? '1 presupuesto sin cliente no entra en la búsqueda.'
    : `${cuantos} presupuestos sin cliente no entran en la búsqueda.`
}

export function resultadoVacio(texto: string): string {
  return `Ningún cliente se llama "${texto}".`
}

// ─────────────────────────────────────────────────────────────────────────────
// El estado vacio
//
// ESPECIFICACION 10 fija la estrategia de adopcion: los primeros meses Fernando
// sigue dibujando en el cuaderno y ADEMAS carga en la app. Esta pantalla es el
// unico lugar donde eso se puede decir sin que moleste despues, porque
// desaparece en cuanto haya un presupuesto.
//
// El texto no dice "no hay presupuestos", que no sirve para nada. Dice que
// hacer y que no hay nada que perder.
// ─────────────────────────────────────────────────────────────────────────────

export const PANTALLA_VACIA = {
  titulo: 'Empezá tu primer presupuesto',
  cuerpo:
    'Seguí dibujando en el cuaderno como siempre. Cargá acá lo mismo y compará: si no te cierra, el cuaderno sigue estando.',
  boton: 'Nuevo presupuesto',
} as const

export const NUEVO_PRESUPUESTO = 'Nuevo presupuesto'

// ─────────────────────────────────────────────────────────────────────────────
// De que build es esto
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Hash corto del commit y fecha, al pie de la pantalla de inicio.
 *
 * Va en la interfaz y no en la consola porque el telefono de Fernando no tiene
 * consola. En una PWA instalada desde el icono, un service worker viejo puede
 * seguir sirviendo un build de hace meses y no hay ninguna otra forma de darse
 * cuenta: la app se ve igual. Con esto, la pregunta "¿estás viendo la version
 * nueva?" se contesta leyendo una linea.
 *
 * El texto lo pone `define` al compilar. Ver `vite.config.ts`.
 */
export const VERSION_DEL_BUILD = `Versión ${__VERSION_DEL_BUILD__}`
