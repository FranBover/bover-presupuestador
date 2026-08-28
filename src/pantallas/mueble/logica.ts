import type { Confianza } from '../../motor/motor.ts'
import type { Arquetipo, MuebleGuardado } from '../../datos/tipos.ts'

// La logica pura de la pantalla 3. Nada de React y nada de base: recibe datos y
// devuelve datos, igual que cliente/logica.ts.

// ─────────────────────────────────────────────────────────────────────────────
// Los seis arquetipos
//
// ESPECIFICACION 6.3. Al elegir uno quedan puestos el alto, la profundidad y el
// nombre del mueble, que despues usa descripcionMueble como titulo del PDF.
//
// Y CADA UNO DICE DE DONDE SALIO. Dos de los seis salen de presupuestos reales,
// tres son una lectura o una suposicion que nadie confirmo, y uno no tiene
// medidas. Es el mismo patron del sello de confianza de la lista de precios:
// CLAUDE.md pide que la interfaz sea honesta sobre que esta confirmado y que
// no, y una medida inventada que se ve igual que una verificada es exactamente
// lo que esa regla evita.
//
// Todo editable. Los presets son sugerencias, no reglas.
// ─────────────────────────────────────────────────────────────────────────────

export interface Preset {
  arquetipo: Arquetipo
  /** El nombre que queda puesto en el mueble. Fernando lo puede cambiar. */
  nombre: string
  /** null cuando no hay preset: la estanteria no tiene medidas de ningun lado. */
  alto: number | null
  profundidad: number | null
  confianza: Confianza
  /** De donde salio la medida. Es lo que permite decidir si esta bien o mal. */
  origen: string
}

/** En el orden en que se dibujan las tarjetas, que es el de ESPECIFICACION 6.3. */
export const ARQUETIPOS: readonly Preset[] = [
  {
    arquetipo: 'bajo_mesada',
    nombre: 'Bajo mesada',
    alto: 74,
    profundidad: 56,
    confianza: 'confirmado',
    origen: 'PDF de QTH SRL, 09/06/2025: “un módulo de 120×74×56 con tres cajones y dos puertas”.',
  },
  {
    arquetipo: 'placard',
    nombre: 'Placard',
    alto: 236,
    profundidad: 60,
    confianza: 'confirmado',
    origen: 'PDF de Daniela Jerez, 23/05/2025: placard de 180×236×60.',
  },
  {
    arquetipo: 'alacena',
    nombre: 'Alacena',
    alto: 72,
    profundidad: 35,
    confianza: 'inferido',
    origen:
      'Leído del cuaderno, foto 1 (Pablo Cabello): entre las medidas anotadas están 72 y 35. Nadie lo confirmó.',
  },
  {
    arquetipo: 'comoda',
    nombre: 'Cómoda',
    alto: 78,
    profundidad: 50,
    confianza: 'inferido',
    origen: 'Leído del cuaderno. Nadie lo confirmó.',
  },
  {
    arquetipo: 'cajonera',
    nombre: 'Cajonera',
    alto: 74,
    profundidad: 56,
    confianza: 'inferido',
    origen:
      'Asumido igual que el bajo mesada: la misma altura de mesada y la misma profundidad. No sale de ningún papel.',
  },
  {
    arquetipo: 'estanteria',
    nombre: 'Estantería',
    alto: null,
    profundidad: null,
    confianza: 'pendiente',
    origen:
      'No hay ninguna estantería en el cuaderno ni en los dos PDF. Las medidas las ponés vos.',
  },
]

export function presetDe(arquetipo: Arquetipo): Preset {
  const preset = ARQUETIPOS.find((p) => p.arquetipo === arquetipo)
  // El tipo Arquetipo tiene seis valores y ARQUETIPOS tiene los seis. Si algun
  // dia se agrega uno al tipo y no a la tabla, esto lo dice en vez de devolver
  // undefined y romper tres pantallas mas adelante.
  if (!preset) throw new Error(`No hay preset para el arquetipo "${arquetipo}"`)
  return preset
}

// ─────────────────────────────────────────────────────────────────────────────
// Las medidas escritas
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Lo que hay escrito en un campo de medida, en centimetros.
 *
 * Devuelve null si no hay un numero, y NUNCA un negativo: un alto de -74 no es
 * un mueble, es un campo a medio escribir con un signo colado.
 *
 * Se redondea a enteros. CLAUDE.md pide centimetros enteros donde se pueda, y
 * ninguna medida del cuaderno tiene decimales: los unicos decimales del dominio
 * son los espesores, que son constantes y no se escriben acá.
 */
export function interpretarMedida(texto: string): number | null {
  const limpio = texto.replace(/[^\d,.]/g, '').trim()
  if (limpio === '') return null
  // Coma o punto, los dos como decimal: en un teclado numerico de iPhone salen
  // los dos y Fernando no tiene por que saber cual espera la app.
  const valor = Number(limpio.replace(',', '.'))
  if (!Number.isFinite(valor)) return null
  return Math.round(valor)
}

/** El texto de un campo de medida a partir de un numero guardado. */
export function textoDeMedida(valor: number | null): string {
  return valor === null || valor === 0 ? '' : String(valor)
}

// ─────────────────────────────────────────────────────────────────────────────
// El formulario
//
// Todo como texto, igual que en la pantalla 2: un campo vacio es la cadena
// vacia y no undefined, para que ningun input pase de no controlado a
// controlado a mitad de la carga.
// ─────────────────────────────────────────────────────────────────────────────

export interface FormularioMueble {
  /** null hasta que elige una tarjeta. Sin arquetipo no hay mueble. */
  arquetipo: Arquetipo | null
  nombre: string
  alto: string
  profundidad: string
  /**
   * El ancho de la PARED disponible, no el del mueble.
   *
   * Es la primera medida que Fernando carga y la que arruina el contador de la
   * pantalla 4 si la confunde: ahi se muestra cuanto de ese ancho se ocupo y
   * cuanto falta. Con el ancho del mueble cargado ahi, el contador diria que
   * falta cero desde el primer cuerpo.
   *
   * Se guarda en el tramo (ver TramoGuardado). En la esquina no se usa: los dos
   * anchos salen de los brazos.
   */
  anchoEspacio: string
}

export const FORMULARIO_VACIO: FormularioMueble = {
  arquetipo: null,
  nombre: '',
  alto: '',
  profundidad: '',
  anchoEspacio: '',
}

/**
 * El formulario que corresponde a un mueble ya guardado, para volver a entrar.
 */
export function formularioDe(mueble: MuebleGuardado | null): FormularioMueble {
  if (!mueble) return FORMULARIO_VACIO
  return {
    arquetipo: mueble.arquetipo,
    nombre: mueble.nombre,
    alto: textoDeMedida(mueble.alto),
    profundidad: textoDeMedida(mueble.profundidad),
    // El del primer tramo. Con un solo tramo es EL ancho del espacio; con dos
    // —la esquina— los dos salen de los brazos y este campo no se muestra.
    anchoEspacio: textoDeMedida(mueble.tramos[0]?.anchoEspacio ?? null),
  }
}

/**
 * Elegir una tarjeta pone el alto, la profundidad y el nombre.
 *
 * Pisa lo que hubiera escrito, tambien el nombre. Elegir otro arquetipo es
 * decir que es otro mueble, no corregir una medida: si dejaramos el alto de la
 * alacena adentro de un placard, el preset no serviria para nada.
 *
 * La estanteria no tiene preset, asi que deja las medidas como estaban: es el
 * unico caso donde elegir la tarjeta no contesta ninguna de las dos preguntas.
 */
export function aplicarPreset(form: FormularioMueble, arquetipo: Arquetipo): FormularioMueble {
  const preset = presetDe(arquetipo)
  return {
    ...form,
    arquetipo,
    nombre: preset.nombre,
    alto: preset.alto === null ? form.alto : String(preset.alto),
    profundidad: preset.profundidad === null ? form.profundidad : String(preset.profundidad),
  }
}
