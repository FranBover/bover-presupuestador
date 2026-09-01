import { ALTURA_ZOCALO, type ItemPrecio } from '../../motor/motor.ts'
import type { Acabado, MuebleGuardado } from '../../datos/tipos.ts'
import { interpretarMedida } from '../../formato.ts'

// La logica pura de la pantalla 6. Nada de React y nada de base: recibe datos
// y devuelve datos, igual que mueble/logica.ts y cuerpos/logica.ts.
//
// A diferencia de esas dos, esta pantalla no arma un formulario aparte: los
// seis campos YA estan en el MuebleGuardado que llega del loader, puestos por
// `terminacionesPorDefecto` cuando la pantalla 3 creo el mueble (mueble/logica.ts).
// Editar es tocar esos mismos campos, igual que hace cuerpos/logica.ts con el
// resto del mueble.

// ─────────────────────────────────────────────────────────────────────────────
// Los acabados sin precio
//
// La pantalla solo deja elegir un acabado cuyo codigoPrecio exista en la lista
// vigente. Los que no lo tienen se muestran igual, marcados, para que la
// pantalla no cree una falla de calculo silenciosa: si se pudieran elegir, el
// mueble quedaria apuntando a un item que `cotizarMueble` no encuentra, y eso
// es lo que dispara fallaDeCalculo mas adelante, en vez de decirlo aca donde se
// elige.
// ─────────────────────────────────────────────────────────────────────────────

export function tienePrecio(acabado: Acabado, items: Record<string, ItemPrecio>): boolean {
  return acabado.codigoPrecio in items
}

// ─────────────────────────────────────────────────────────────────────────────
// Los seis campos, cada uno con su setter puro
// ─────────────────────────────────────────────────────────────────────────────

export type CampoDeAcabado = 'acabadoInterior' | 'acabadoExterior'

export function conAcabado(
  mueble: MuebleGuardado,
  campo: CampoDeAcabado,
  acabadoId: string,
): MuebleGuardado {
  return { ...mueble, [campo]: acabadoId }
}

export function conCierreSuavePuertas(mueble: MuebleGuardado, valor: boolean): MuebleGuardado {
  return { ...mueble, cierreSuavePuertas: valor }
}

export function conCierreSuaveCajones(mueble: MuebleGuardado, valor: boolean): MuebleGuardado {
  return { ...mueble, cierreSuaveCajones: valor }
}

export function conManijas(mueble: MuebleGuardado, valor: boolean): MuebleGuardado {
  return { ...mueble, llevaManijas: valor }
}

export function conTipoManija(mueble: MuebleGuardado, texto: string): MuebleGuardado {
  return { ...mueble, tipoManija: texto }
}

/**
 * Prende o apaga el zocalo.
 *
 * Al prenderlo, si nunca tuvo una altura escrita, arranca en ALTURA_ZOCALO
 * —diez, provisional— para que el criterio de aceptacion 3 se cumpla: encender
 * el zocalo tiene que mostrar 10, no un campo vacio. Al apagarlo la altura NO
 * se borra: si lo vuelve a prender, encuentra la que ya habia puesto.
 */
export function conZocalo(mueble: MuebleGuardado, valor: boolean): MuebleGuardado {
  if (!valor) return { ...mueble, llevaZocalo: false }
  return { ...mueble, llevaZocalo: true, alturaZocalo: mueble.alturaZocalo ?? ALTURA_ZOCALO }
}

/** Lo que hay TIPEADO en el campo de altura del zocalo. */
export interface AlturaZocaloEscrita {
  texto: string
}

/**
 * El mueble despues de escribir la altura del zocalo, y el texto que queda en
 * el campo.
 *
 * Mismo patron que `alEscribirMedida` de cuerpos/logica.ts: un campo vacio o a
 * medio borrar no es una medida, asi que no toca el numero guardado. Solo un
 * numero positivo entero se aplica.
 */
export function alEscribirAlturaZocalo(
  mueble: MuebleGuardado,
  texto: string,
): { mueble: MuebleGuardado; escrito: AlturaZocaloEscrita } {
  const valor = interpretarMedida(texto)
  const hayNumero = valor !== null && valor > 0
  return {
    mueble: hayNumero ? { ...mueble, alturaZocalo: valor } : mueble,
    escrito: { texto },
  }
}

/** El texto que va en el campo: lo tipeado si hay algo pendiente, si no el guardado. */
export function textoDeAlturaZocalo(
  mueble: MuebleGuardado,
  escrito: AlturaZocaloEscrita | null,
): string {
  if (escrito !== null) return escrito.texto
  return String(mueble.alturaZocalo ?? ALTURA_ZOCALO)
}
