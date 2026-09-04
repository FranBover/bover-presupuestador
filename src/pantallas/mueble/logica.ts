import {
  ANCHO_PUERTA_RINCON_SUGERIDO,
  cuerpoPorDefecto,
  MULTIPLICADOR_MANO_OBRA,
  sinCuerpoEn,
  type Confianza,
  type Cuerpo,
  type Extremo,
  type Union,
} from '../../motor/motor.ts'
import type {
  Acabado,
  Arquetipo,
  MuebleGuardado,
  OrientacionEsquina,
  TramoGuardado,
} from '../../datos/tipos.ts'
import { interpretarMedida, textoDeMedida } from '../../formato.ts'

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
// La ubicacion, y los extremos que deja puestos
//
// ESPECIFICACION 6.3. La ubicacion no es un dato que se guarde: es una forma
// corta de contestar las dos preguntas que si se guardan, que son si cada
// extremo del tramo SE VE. Un extremo visible va en placa revestida y uno
// oculto en placa blanca, que es mas barata, asi que equivocarse es un panel
// revestido donde no se ve, o uno blanco donde si.
//
// `sin_lateral` NO es el valor por defecto de ninguna ubicacion. Es una
// decision de Fernando para ahorrarse un panel resolviendo con el fondo, y se
// elige tocando el extremo en la pantalla 4. La ubicacion dice si el extremo se
// ve, no si existe.
// ─────────────────────────────────────────────────────────────────────────────

export type Ubicacion = 'entre_paredes' | 'contra_pared' | 'suelto' | 'esquina'

/** De que lado esta la pared, cuando esta contra una sola. */
export type LadoPared = 'izquierda' | 'derecha'

export interface Extremos {
  izq: Extremo
  der: Extremo
}

/** Los dos extremos visibles: lo que se asume mientras no eligio nada. */
const LOS_DOS_VISIBLES: Extremos = { izq: 'visible', der: 'visible' }

/**
 * Los extremos por defecto del tramo, segun donde va el mueble.
 *
 * Mientras no eligio ubicacion —y mientras eligio "contra una pared" pero
 * todavia no dijo de que lado— quedan los dos visibles. Es la opcion cara a
 * proposito, la misma regla que usa la conversion con el acabado exterior
 * desconocido: un panel revestido de mas es un presupuesto que se discute, y
 * uno de menos es un panel blanco a la vista de todos.
 *
 * En la esquina el extremo del vertice queda oculto —ahi se juntan los dos
 * brazos— y el otro visible. Vale para los dos tramos: los dos arrancan en el
 * vertice, que es el x = 0 de ESPECIFICACION 4.3.
 */
export function extremosDe(ubicacion: Ubicacion | null, lado: LadoPared | null = null): Extremos {
  switch (ubicacion) {
    case 'entre_paredes':
      return { izq: 'oculto', der: 'oculto' }
    case 'contra_pared':
      if (lado === 'izquierda') return { izq: 'oculto', der: 'visible' }
      if (lado === 'derecha') return { izq: 'visible', der: 'oculto' }
      return LOS_DOS_VISIBLES
    case 'suelto':
      return LOS_DOS_VISIBLES
    case 'esquina':
      return { izq: 'oculto', der: 'visible' }
    default:
      return LOS_DOS_VISIBLES
  }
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
  /** null hasta que toca una de las cuatro. Ver extremosDe. */
  ubicacion: Ubicacion | null
  /** Solo con `contra_pared`, y null hasta que contesta de que lado. */
  ladoPared: LadoPared | null
  /** Los dos brazos de la L, medidos DESDE EL VERTICE. Solo con `esquina`. */
  brazoA: string
  brazoB: string
  /**
   * La profundidad de la pared 2, solo con `esquina`. Vacio es "la misma que
   * la del mueble": es lo mas comun, y asi no hay un numero de mas que
   * escribir. Se guarda en `MuebleGuardado.profundidadBrazo2`.
   */
  profundidadBrazo2: string
  /** Hacia que lado dobla el rincon. Solo importa con `esquina`, pero nunca
   *  es null: sin ella elegida arranca en "derecha", el mismo default que
   *  usa `formularioDe` al releer un mueble de antes de este campo. */
  orientacionEsquina: OrientacionEsquina
}

export const FORMULARIO_VACIO: FormularioMueble = {
  arquetipo: null,
  nombre: '',
  alto: '',
  profundidad: '',
  anchoEspacio: '',
  ubicacion: null,
  ladoPared: null,
  brazoA: '',
  brazoB: '',
  profundidadBrazo2: '',
  orientacionEsquina: 'derecha',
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
    // El del primer tramo, y SOLO si hay un tramo. Con dos —la esquina— los
    // anchos salen de los brazos, y llenar este campo con el brazo A dejaria un
    // ancho que nadie escribio esperando a que cambie de ubicacion.
    anchoEspacio: mueble.tramos.length === 1 ? textoDeMedida(mueble.tramos[0].anchoEspacio) : '',
    // La ubicacion no se guarda: se guardan los extremos, que es lo que el
    // motor necesita. Volver a entrar no la reconstruye, y no hace falta —
    // reconstruirla mentiria en cuanto Fernando toque un extremo en la pantalla
    // 4, que es justo donde esos tres estados se editan de verdad.
    ubicacion: mueble.tramos.length > 1 ? 'esquina' : null,
    ladoPared: null,
    // Los brazos se reconstruyen al reves: el primer tramo ES el brazo A, y al
    // segundo hay que devolverle la profundidad que la esquina se comio. Es la
    // misma cuenta de descripcionMueble, vista al reves.
    brazoA: textoDeMedida(mueble.tramos[0]?.anchoEspacio ?? null),
    brazoB:
      mueble.tramos.length > 1
        ? textoDeMedida((mueble.tramos[1]?.anchoEspacio ?? 0) + mueble.profundidad)
        : '',
    // Vacia cuando no se cargo: la pared 2 tiene la misma profundidad que el
    // mueble, y el campo lo dice.
    profundidadBrazo2: textoDeMedida(mueble.profundidadBrazo2 ?? null),
    // Esta si se guarda de verdad —a diferencia de ladoPared, que solo deja
    // su efecto en los extremos— asi que releerla no miente: es lo que
    // Fernando eligio. "Derecha" es el default para lo guardado antes de que
    // este campo existiera.
    orientacionEsquina: mueble.orientacionEsquina ?? 'derecha',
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

// ─────────────────────────────────────────────────────────────────────────────
// La esquina
//
// ESPECIFICACION 5.2, verificado contra el mueble en L de QTH: los dos brazos
// se miden DESDE EL VERTICE y se solapan en la esquina, asi que el frente util
// real es brazoA + brazoB - profundidad.
//
// El cuerpo esquinero vive en el primer tramo y ocupa la profundidad a lo largo
// de el. Por eso el segundo tramo arranca donde termina la esquina y su ancho
// de pared es brazoB - profundidad: esos centimetros ya estan contados en el
// cuadrado del esquinero, y contarlos dos veces es exactamente el defecto que
// DEUDA-MOTOR 12 arreglo en descripcionMueble, visto del otro lado.
//
// Con los numeros de QTH —brazoA 128, brazoB 84, profundidad 56— da 128 y 28, y
// 128 + 84 - 56 = 156, que es lo que fija el test del cuaderno desde el hito 1.
// ─────────────────────────────────────────────────────────────────────────────

export interface Esquina {
  brazoA: number
  brazoB: number
  /** La profundidad de la pared 1, que es la del mueble. */
  profundidad: number
  /** La de la pared 2. Sin cargar, la misma que la pared 1. */
  profundidadBrazo2?: number
}

/** Las dos profundidades, con la de la pared 2 cayendo en la del mueble. */
export function profundidadesDe(esquina: Esquina): { pared1: number; pared2: number } {
  return { pared1: esquina.profundidad, pared2: esquina.profundidadBrazo2 || esquina.profundidad }
}

export interface AnchosDeEsquina {
  /** Ancho de pared del primer tramo: el brazo A entero. */
  tramo1: number
  /** Ancho de pared del segundo: el brazo B menos el rincon ciego, que sobre
   *  esa pared mide la profundidad de la pared 1. */
  tramo2: number
  /** Lo que queda en la pared 1 despues del rincon ciego, que sobre esa pared
   *  mide la profundidad de la pared 2. La puerta del rincon —su brazo— no
   *  esta descontada: se decide en la pantalla 4 y ahi se descuenta. */
  restoTramo1: number
  /** brazoA + brazoB - profundidad. De punta a punta por las paredes, con la
   *  esquina contada una sola vez (ESPECIFICACION 5.2). */
  frenteUtil: number
}

export function anchosDeEsquina(esquina: Esquina): AnchosDeEsquina {
  const { brazoA, brazoB, profundidad } = esquina
  const { pared1, pared2 } = profundidadesDe(esquina)
  return {
    tramo1: brazoA,
    tramo2: brazoB - pared1,
    restoTramo1: brazoA - pared2,
    frenteUtil: brazoA + brazoB - profundidad,
  }
}

/**
 * Que brazos no llegan.
 *
 * El rincon ciego del vertice mide la profundidad de la pared 2 a lo largo de
 * la pared 1, y la de la pared 1 a lo largo de la pared 2: es lo que los
 * muebles de la otra pared tapan. Un brazo que mide lo mismo o menos que eso
 * no lo puede contener.
 *
 * Devuelve los brazos que fallan y no un booleano: el aviso tiene que decir
 * cual, con el numero.
 */
export function brazosQueNoEntran(esquina: Esquina): ('a' | 'b')[] {
  const { pared1, pared2 } = profundidadesDe(esquina)
  const fallan: ('a' | 'b')[] = []
  if (esquina.brazoA <= pared2) fallan.push('a')
  if (esquina.brazoB <= pared1) fallan.push('b')
  return fallan
}

/**
 * Con que ancho de puerta nace cada hoja del rincon.
 *
 * El motor sugiere ANCHO_PUERTA_RINCON_SUGERIDO (cuerpoPorDefecto), pero aca
 * se sabe algo mas: cuanto mide cada pared. Una hoja de 45 en un brazo que
 * solo tiene 28 despues del rincon ciego se pasaria de la pared antes de que
 * Fernando toque nada, asi que la sugerencia se acota a lo que entra. Sigue
 * siendo una sugerencia: se corrige en la hoja del rincon, en la pantalla 4.
 */
export function puertasSugeridasDelRincon(esquina: Esquina): { puerta1: number; puerta2: number } {
  const anchos = anchosDeEsquina(esquina)
  return {
    puerta1: Math.max(0, Math.min(ANCHO_PUERTA_RINCON_SUGERIDO, anchos.restoTramo1)),
    puerta2: Math.max(0, Math.min(ANCHO_PUERTA_RINCON_SUGERIDO, anchos.tramo2)),
  }
}

/**
 * El cuerpo del rincon como nace: los defaults del motor, con las puertas
 * acotadas a las paredes. La segunda solo se escribe si difiere de la
 * primera: sin cargar cae en ella (motor.ts, `medidasDelRincon`).
 */
export function cuerpoDelRincon(esquina: Esquina, id: string): Cuerpo {
  const { puerta1, puerta2 } = puertasSugeridasDelRincon(esquina)
  const base = cuerpoPorDefecto(id, 'esquinero', esquina.profundidad)
  return puerta2 === puerta1
    ? { ...base, anchoPuertaEsquinero: puerta1 }
    : { ...base, anchoPuertaEsquinero: puerta1, anchoPuertaEsquinero2: puerta2 }
}

export function laEsquinaEntra(esquina: Esquina): boolean {
  return brazosQueNoEntran(esquina).length === 0
}

/**
 * Los dos tramos de la esquina, con el cuerpo esquinero en el primero.
 *
 * El esquinero nace con `cuerpoDelRincon`: los valores por defecto del motor
 * y las dos puertas sugeridas, acotadas a lo que entra en cada pared. Fernando
 * las corrige en la hoja del rincon; si las borra, el motor avisa
 * `esquinero_sin_ancho_de_puerta`.
 *
 * El ancho del cuerpo se carga con la profundidad por costumbre: el motor no
 * lo usa para nada (`anchoUtilDe` mira el rincon ciego y la puerta).
 *
 * El id del cuerpo entra por parametro: esto es puro y no genera identificadores.
 */
export function tramosDeEsquina(esquina: Esquina, idDelEsquinero: string): TramoGuardado[] {
  const anchos = anchosDeEsquina(esquina)
  const { pared1, pared2 } = profundidadesDe(esquina)
  const extremos = extremosDe('esquina')
  return [
    {
      anchoEspacio: anchos.tramo1,
      cuerpos: [cuerpoDelRincon(esquina, idDelEsquinero)],
      uniones: [],
      extremoIzq: extremos.izq,
      extremoDer: extremos.der,
      profundidad: pared1,
    },
    {
      anchoEspacio: anchos.tramo2,
      cuerpos: [],
      uniones: [],
      extremoIzq: extremos.izq,
      extremoDer: extremos.der,
      profundidad: pared2,
    },
  ]
}

/** El tramo sin su cuerpo esquinero, si lo tenia. */
export function quitarEsquinero(tramo: TramoGuardado): TramoGuardado {
  const indice = tramo.cuerpos.findIndex((c) => c.tipo === 'esquinero')
  return indice < 0 ? tramo : sinCuerpoEn(tramo, indice)
}

/**
 * Que se pierde si se sale de esquina, para poder avisar antes de borrarlo.
 *
 * El cuerpo esquinero NO cuenta: lo puso la app, no Fernando, y sacarlo es
 * justamente lo que se le esta pidiendo. Lo que cuenta son los cuerpos que el
 * cargo en el segundo tramo, que se van con el tramo.
 *
 * Devuelve cero cuando no hay nada que avisar, que es el caso normal: la
 * esquina recien creada tiene el segundo tramo vacio.
 */
export function cuerposQueSePierdenAlSalirDeEsquina(mueble: MuebleGuardado | null): number {
  if (!mueble || mueble.tramos.length < 2) return 0
  return mueble.tramos.slice(1).reduce((a, t) => a + t.cuerpos.length, 0)
}

/**
 * La esquina que hay escrita en el formulario, o null si todavia no hay dos
 * brazos y una profundidad.
 */
export function esquinaDelFormulario(form: FormularioMueble): Esquina | null {
  const brazoA = interpretarMedida(form.brazoA)
  const brazoB = interpretarMedida(form.brazoB)
  const profundidad = interpretarMedida(form.profundidad)
  if (brazoA === null || brazoB === null || !profundidad) return null
  // La de la pared 2 es opcional: vacia o en cero es "la misma".
  const profundidadBrazo2 = interpretarMedida(form.profundidadBrazo2)
  return profundidadBrazo2
    ? { brazoA, brazoB, profundidad, profundidadBrazo2 }
    : { brazoA, brazoB, profundidad }
}

// ─────────────────────────────────────────────────────────────────────────────
// Que le falta al formulario para poder seguir
//
// Un solo lugar, y devuelve un codigo y no un booleano: el boton se deshabilita
// y ademas dice POR QUE, con el numero adentro, que es como se comporta el
// resto de los campos de la app.
//
// Los brazos entraron a esta lista en la 3.6, al sacar el boton "Crear la
// esquina". Antes la esquina se confirmaba aparte y Continuar no miraba los
// brazos, asi que se podia salir de esta pantalla con la esquina elegida y sin
// esquina creada: el resultado era un mueble de una sola pared de ancho cero y
// un aviso rojo en la pantalla 4. Aparecio recorriendo el flujo entero.
// ─────────────────────────────────────────────────────────────────────────────

export type FaltaEnElMueble = 'arquetipo' | 'brazos_incompletos' | 'brazos_cortos'

/**
 * Que impide continuar, o null si no falta nada.
 *
 * El arquetipo primero, porque sin el no hay mueble. Despues los brazos, y solo
 * cuando la ubicacion es la esquina: en las otras tres ni se muestran.
 *
 * Un brazo VACIO y un brazo CORTO son dos faltas distintas a proposito. Vacio
 * es "todavia no lo escribiste"; corto es "lo escribiste y no alcanza", y ese
 * ya tiene su propio aviso al lado del campo, con los dos numeros.
 */
export function faltaParaContinuar(form: FormularioMueble): FaltaEnElMueble | null {
  if (!form.arquetipo) return 'arquetipo'
  if (form.ubicacion !== 'esquina') return null

  const esquina = esquinaDelFormulario(form)
  if (!esquina) return 'brazos_incompletos'
  return laEsquinaEntra(esquina) ? null : 'brazos_cortos'
}

// ─────────────────────────────────────────────────────────────────────────────
// De formulario a mueble guardado
// ─────────────────────────────────────────────────────────────────────────────

/** Lo que Fernando escribe. `muebleId` no es uno de estos campos. */
export const CAMPOS_DEL_FORMULARIO: readonly (keyof FormularioMueble)[] = [
  'arquetipo',
  'nombre',
  'alto',
  'profundidad',
  'anchoEspacio',
  'ubicacion',
  'ladoPared',
  'brazoA',
  'brazoB',
  'profundidadBrazo2',
  'orientacionEsquina',
]

/**
 * Si los dos estados tienen lo mismo escrito.
 *
 * Es lo que el autoguardado usa como `interesa`. Sin esto se guardaria en
 * bucle: al crear el mueble la pantalla escribe el `muebleId` en su propio
 * estado, eso cuenta como cambio, y ese cambio agenda otro guardado.
 */
export function mismosCampos(a: FormularioMueble, b: FormularioMueble): boolean {
  return CAMPOS_DEL_FORMULARIO.every((campo) => a[campo] === b[campo])
}

/**
 * Sin arquetipo no hay mueble que crear. Es la unica pregunta obligatoria.
 *
 * Devuelve un predicado de tipo y no un booleano para que quien lo pregunte se
 * quede con el arquetipo ya estrechado, sin un `!` mas abajo.
 */
export function hayArquetipo<T extends FormularioMueble>(
  form: T,
): form is T & { arquetipo: Arquetipo } {
  return form.arquetipo !== null
}

/** Lo que no se decide en esta pantalla, sino en la 6. */
export type Terminaciones = Pick<
  MuebleGuardado,
  | 'acabadoInterior'
  | 'acabadoExterior'
  | 'cierreSuavePuertas'
  | 'cierreSuaveCajones'
  | 'llevaManijas'
  | 'tipoManija'
  | 'llevaZocalo'
  | 'alturaZocalo'
  | 'multiplicadorManoObra'
>

/**
 * Con que terminaciones arranca un mueble nuevo.
 *
 * ESPECIFICACION 6.6: si el presupuesto ya tiene otro mueble, se arranca con
 * las de ese. Nadie hace una cocina con el bajo mesada en roble y la alacena en
 * nogal. Se aplica al crearlo y no al llegar a la pantalla 6, que es lo mismo
 * visto antes y ademas hace que el total en vivo de la pantalla 4 salga desde
 * el primer toque con el acabado que va.
 *
 * Sin ningun mueble anterior van los dos acabados en blanco. Es lo que se ve en
 * el cuaderno —el mueble de QTH esta anotado "blanco"— pero conviene saber que
 * mientras Fernando no toque la pantalla 6, el mueble se cotiza como blanco: si
 * era revestido, ese total sale por debajo.
 */
export function terminacionesPorDefecto(
  muebles: MuebleGuardado[],
  acabados: Acabado[],
): Terminaciones {
  const anterior = muebles[muebles.length - 1]
  if (anterior) {
    return {
      acabadoInterior: anterior.acabadoInterior,
      acabadoExterior: anterior.acabadoExterior,
      cierreSuavePuertas: anterior.cierreSuavePuertas,
      cierreSuaveCajones: anterior.cierreSuaveCajones,
      llevaManijas: anterior.llevaManijas,
      tipoManija: anterior.tipoManija,
      llevaZocalo: anterior.llevaZocalo,
      alturaZocalo: anterior.alturaZocalo,
      multiplicadorManoObra: anterior.multiplicadorManoObra,
    }
  }
  const blanco = acabados.find((a) => a.esBlanco) ?? acabados[0]
  return {
    acabadoInterior: blanco?.id ?? '',
    acabadoExterior: blanco?.id ?? '',
    cierreSuavePuertas: false,
    cierreSuaveCajones: false,
    // Los dos presupuestos que tenemos llevan manijas, y el de QTH las cobra:
    // seis manijas, 30.000. Es una suposicion, pero la contraria cotiza de
    // menos un mueble que casi seguro las lleva.
    llevaManijas: true,
    llevaZocalo: false,
    multiplicadorManoObra: MULTIPLICADOR_MANO_OBRA,
  }
}

/** El mueble recien creado, antes de que el formulario le ponga las medidas. */
export function muebleVacio(
  id: string,
  arquetipo: Arquetipo,
  terminaciones: Terminaciones,
): MuebleGuardado {
  const preset = presetDe(arquetipo)
  return {
    id,
    nombre: preset.nombre,
    arquetipo,
    alto: preset.alto ?? 0,
    profundidad: preset.profundidad ?? 0,
    tramos: [],
    ...terminaciones,
  }
}

const TRAMO_VACIO: TramoGuardado = {
  anchoEspacio: 0,
  cuerpos: [],
  uniones: [],
  extremoIzq: 'visible',
  extremoDer: 'visible',
  profundidad: 0,
}

/**
 * El mueble que resulta de aplicarle el formulario al que ya estaba.
 *
 * NO reconstruye los tramos desde cero, y esa es la regla importante: esta
 * pantalla es duena del alto, la profundidad, el ancho de pared y los extremos;
 * los cuerpos y las uniones son de la pantalla 4. Volver a la pantalla 3 a
 * corregir una medida no puede borrar los cuerpos que ya cargo.
 *
 * `nuevoIdCuerpo` entra por parametro para que esto siga siendo puro: el unico
 * cuerpo que esta pantalla crea es el esquinero, y solo la primera vez.
 */
export function muebleDelFormulario(
  base: MuebleGuardado,
  form: FormularioMueble,
  nuevoIdCuerpo: () => string,
): MuebleGuardado {
  if (!form.arquetipo) return base

  const preset = presetDe(form.arquetipo)
  const alto = interpretarMedida(form.alto) ?? 0
  const profundidad = interpretarMedida(form.profundidad) ?? 0
  // Vacia o en cero es "la misma que el mueble", y se guarda como ausente.
  const profundidadBrazo2 = interpretarMedida(form.profundidadBrazo2) || undefined
  const extremos = extremosDe(form.ubicacion, form.ladoPared)
  // Los extremos y la profundidad son de esta pantalla: se escriben en cada
  // tramo cada vez. La profundidad del tramo tambien la reconstruye la
  // conversion (`profundidadDelTramo`) para los muebles de antes de que se
  // persistiera; aca se escribe para que lo guardado no mienta.
  const conExtremos = (t: TramoGuardado, i: number): TramoGuardado => ({
    ...t,
    extremoIzq: extremos.izq,
    extremoDer: extremos.der,
    profundidad: i === 0 ? profundidad : (profundidadBrazo2 ?? profundidad),
  })

  // La esquina se arma sola en cuanto los dos brazos alcanzan. No hay nada que
  // confirmar: elegir "en esquina" y dar las dos medidas ES la decision, y
  // hasta la 3.6 habia ademas un boton "Crear la esquina" que solo servia para
  // que alguien lo salteara. Mientras falte un brazo o no alcance, se cae en la
  // rama de abajo y los tramos se quedan como estaban.
  const esquina = esquinaDelFormulario(form)
  const laEsquinaManda = form.ubicacion === 'esquina'

  let tramos: TramoGuardado[]

  if (laEsquinaManda && esquina && laEsquinaEntra(esquina)) {
    const anchos = anchosDeEsquina(esquina)
    const primero = base.tramos[0] ?? TRAMO_VACIO
    const yaEsta = primero.cuerpos.some((c) => c.tipo === 'esquinero')

    // El rincon nace una sola vez, con sus puertas sugeridas (`cuerpoDelRincon`).
    // Si ya esta, no se le tocan las puertas: pueden ser las que Fernando
    // corrigio. Su `ancho` sigue a la profundidad por costumbre; el motor no
    // lo usa.
    const cuerpos = yaEsta
      ? primero.cuerpos.map((c) => (c.tipo === 'esquinero' ? { ...c, ancho: profundidad } : c))
      : [cuerpoDelRincon(esquina, nuevoIdCuerpo()), ...primero.cuerpos]

    // Si ya habia cuerpos cargados, el esquinero entra adelante y hace falta una
    // union mas. Doble, que es el valor por defecto: dos cajas independientes.
    const uniones: Union[] =
      yaEsta || primero.cuerpos.length === 0 ? primero.uniones : ['doble', ...primero.uniones]

    const segundo = base.tramos[1] ?? TRAMO_VACIO
    tramos = [
      { ...primero, anchoEspacio: anchos.tramo1, cuerpos, uniones },
      { ...segundo, anchoEspacio: anchos.tramo2 },
      ...base.tramos.slice(2),
    ].map(conExtremos)
  } else if (laEsquinaManda) {
    // La esquina elegida pero todavia sin los dos brazos, o con un brazo que no
    // entra. Los tramos se quedan como estaban.
    //
    // Lo que NO puede pasar es caer en la rama de abajo, que es de donde salio
    // un defecto que aparecio mirando la pantalla en el navegador: con la
    // esquina ya creada, borrar un digito del brazo dejaba la esquina sin leer
    // por un rato, y por ahi se colaba el ancho del espacio —vacio, porque en
    // la esquina ese campo ni se muestra— encima de los 128 del tramo 1.
    // Un mueble sin ningun tramo no genera ni una pieza y el motor lo avisa,
    // asi que el mueble recien creado se queda igual con su tramo vacio.
    tramos = (base.tramos.length > 0 ? base.tramos : [TRAMO_VACIO]).map(conExtremos)
  } else {
    // Salir de esquina DESHACE la esquina. Cambiar de opinion sobre donde va el
    // mueble es lo mas normal del mundo, y hasta la 3.5 dejaba el mueble en un
    // estado que nada mas produce: dos tramos y el rincon puesto en un mueble
    // que ya no es una esquina, con los extremos de los dos tramos pisados en
    // `visible` —la opcion cara— incluido un tramo del que esta pantalla no
    // sabe nada.
    //
    // Ahora queda un solo tramo, sin el cuerpo esquinero, y los extremos salen
    // del mapa de ubicaciones. Los cuerpos que Fernando haya cargado en el
    // primer tramo se quedan: el unico que se saca es el que puso la app.
    const primero = quitarEsquinero(base.tramos[0] ?? TRAMO_VACIO)
    // Un campo vacio no es un cero: es una medida a medio borrar. Pisar con
    // cero el ancho que ya estaba guardado seria perder la unica medida que
    // esta pantalla le da a la pantalla 4.
    tramos = [
      { ...primero, anchoEspacio: interpretarMedida(form.anchoEspacio) ?? primero.anchoEspacio },
    ].map(conExtremos)
  }

  return {
    ...base,
    arquetipo: form.arquetipo,
    // Sin nombre queda el del arquetipo: el titulo del PDF no puede salir vacio.
    nombre: form.nombre.trim() || preset.nombre,
    alto,
    profundidad,
    tramos,
    // Se limpian al salir de esquina, igual que el cuerpo esquinero: fuera de
    // esquina no significan nada, y dejarlas puestas seria un dato viejo
    // esperando a que alguien vuelva a entrar en esquina y lo lea sin querer.
    orientacionEsquina: laEsquinaManda ? form.orientacionEsquina : undefined,
    profundidadBrazo2: laEsquinaManda ? profundidadBrazo2 : undefined,
  }
}
