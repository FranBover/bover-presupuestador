import { contiene } from '../../datos/texto.ts'
import type { Cliente, TipoCliente } from '../../datos/tipos.ts'

// La logica pura de la pantalla 2. Nada de React y nada de base: recibe datos y
// devuelve datos, igual que precios/logica.ts.

/**
 * Lo que hay escrito en la pantalla, siempre como texto.
 *
 * `Cliente` tiene campos opcionales y esto no: un campo vacio es la cadena
 * vacia, no `undefined`. Un formulario controlado con `undefined` adentro es un
 * input que React pasa de no controlado a controlado a mitad de la carga. La
 * traduccion de los dos lados vive en `formularioDe` y `datosDelCliente`.
 */
export interface FormularioCliente {
  nombre: string
  telefono: string
  direccion: string
  tipo: TipoCliente
  razonSocial: string
  /** Solo los digitos. El formato XX-XXXXXXXX-X es de presentacion. */
  cuit: string
}

export const FORMULARIO_VACIO: FormularioCliente = {
  nombre: '',
  telefono: '',
  direccion: '',
  // ESPECIFICACION 6.2 no dice cual es el caso normal, pero el cuaderno son
  // casi todos particulares y los dos PDF que tenemos tambien.
  tipo: 'particular',
  razonSocial: '',
  cuit: '',
}

export function formularioDe(cliente: Cliente | null): FormularioCliente {
  if (!cliente) return FORMULARIO_VACIO
  return {
    nombre: cliente.nombre,
    telefono: soloDigitos(cliente.telefono ?? ''),
    direccion: cliente.direccion ?? '',
    tipo: cliente.tipo,
    razonSocial: cliente.razonSocial ?? '',
    cuit: soloDigitos(cliente.cuit ?? ''),
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// Que campos corresponden segun el tipo
//
// ESPECIFICACION 6.2: "los campos de empresa aparecen solo si corresponde". La
// regla vive aca, en un solo lugar, porque la usan dos cosas distintas: que se
// dibuja en pantalla y que se guarda. Si estuvieran separadas, un cliente que
// paso de empresa a particular seguiria con el CUIT guardado abajo, invisible,
// y saldria impreso en el PDF.
// ─────────────────────────────────────────────────────────────────────────────

export type CampoCliente = 'nombre' | 'telefono' | 'direccion' | 'razonSocial' | 'cuit'

const CAMPOS_COMUNES: readonly CampoCliente[] = ['nombre', 'telefono', 'direccion']
const CAMPOS_DE_EMPRESA: readonly CampoCliente[] = ['razonSocial', 'cuit']

export function camposDelTipo(tipo: TipoCliente): CampoCliente[] {
  return tipo === 'empresa' ? [...CAMPOS_COMUNES, ...CAMPOS_DE_EMPRESA] : [...CAMPOS_COMUNES]
}

export function llevaDatosDeEmpresa(tipo: TipoCliente): boolean {
  return camposDelTipo(tipo).includes('cuit')
}

// ─────────────────────────────────────────────────────────────────────────────
// El CUIT
// ─────────────────────────────────────────────────────────────────────────────

export const DIGITOS_CUIT = 11

/** Lo que quede de sacarle todo lo que no sea un numero. */
export function soloDigitos(texto: string): string {
  return texto.replace(/\D/g, '')
}

/**
 * XX-XXXXXXXX-X, y solo cuando estan los once digitos.
 *
 * Con menos devuelve lo que hay, sin guiones. Formatear a medio escribir
 * significa meter guiones abajo del dedo mientras Fernando tipea, que mueve el
 * cursor y hace que se equivoque. Cuando el numero esta completo se acomoda
 * solo, y si nunca se completa el aviso lo dice y nadie queda bloqueado.
 */
export function formatearCuit(cuit: string): string {
  const digitos = soloDigitos(cuit)
  if (digitos.length !== DIGITOS_CUIT) return digitos
  return `${digitos.slice(0, 2)}-${digitos.slice(2, 10)}-${digitos.slice(10)}`
}

export function cuitCompleto(cuit: string): boolean {
  return soloDigitos(cuit).length === DIGITOS_CUIT
}

// ─────────────────────────────────────────────────────────────────────────────
// El telefono
//
// ESPECIFICACION 4.2 lo llama "clave para enviar por WhatsApp", y es el campo
// que no se descubre mal cargado hasta que hay que mandarlo, delante del
// cliente. Por eso se formatea y se avisa, igual que el CUIT.
//
// El largo sale de los dos telefonos reales del cuaderno, 2942-477960 y
// 2942-537041 (ANALISIS-CUADERNO): diez digitos, con el corte despues del
// cuarto. Es el numero nacional argentino.
//
// El 9 del celular se acepta como onceavo digito adelante y NO se avisa: es el
// mismo numero con el prefijo de celular, no un error. No hace falta para nada
// mas: ESPECIFICACION 7.4 comparte el PDF con navigator.share y la hoja nativa
// de iOS, no armando un enlace de wa.me, asi que el sistema nunca tiene que
// construir un +549.
//
// OJO CON EL CORTE. Los dos numeros que tenemos son de la caracteristica 2942,
// que es de cuatro digitos. Con una de tres —299, Neuquen capital— el guion
// caeria un lugar corrido: 2994-771234 en vez de 299-4771234. Es SOLO
// presentacion: lo que se guarda son los digitos, asi que el dia que aparezca
// un cliente de otra caracteristica se corrige el corte y ningun dato se
// perdio. Anotado en PREGUNTAS-FERNANDO, prioridad 3.
// ─────────────────────────────────────────────────────────────────────────────

export const DIGITOS_TELEFONO = 10

/** Cuantos digitos tiene el numero nacional con el 9 del celular adelante. */
export const DIGITOS_TELEFONO_CELULAR = DIGITOS_TELEFONO + 1

/** Si el numero tiene una cantidad de digitos que pueda ser un telefono de aca. */
export function telefonoRazonable(telefono: string): boolean {
  const digitos = soloDigitos(telefono)
  if (digitos.length === DIGITOS_TELEFONO) return true
  return digitos.length === DIGITOS_TELEFONO_CELULAR && digitos.startsWith('9')
}

/**
 * XXXX-XXXXXX, como los del cuaderno. Con el 9 del celular, `9 XXXX-XXXXXX`.
 *
 * Con cualquier otra cantidad devuelve los digitos pelados, igual que el CUIT:
 * poner el guion a medio escribir lo mueve abajo del dedo, y poner uno donde no
 * corresponde hace parecer bien formado a un numero que esta mal.
 */
export function formatearTelefono(telefono: string): string {
  const digitos = soloDigitos(telefono)
  if (!telefonoRazonable(digitos)) return digitos
  const nacional = digitos.length === DIGITOS_TELEFONO ? digitos : digitos.slice(1)
  const conGuion = `${nacional.slice(0, 4)}-${nacional.slice(4)}`
  return digitos.length === DIGITOS_TELEFONO ? conGuion : `9 ${conGuion}`
}

// ─────────────────────────────────────────────────────────────────────────────
// Lo que se guarda
// ─────────────────────────────────────────────────────────────────────────────

/**
 * El formulario, listo para escribir en la tabla de clientes.
 *
 * Nombra los cinco campos SIEMPRE, tambien los que no corresponden, y ahi los
 * pone en `undefined`. Es a proposito: quien actualiza hace
 * `{ ...existente, ...datosDelCliente(form) }`, y un campo ausente no pisaria
 * nada. Un cliente que dejo de ser empresa tiene que quedarse sin CUIT de
 * verdad, no con el CUIT viejo escondido.
 */
export function datosDelCliente(form: FormularioCliente): Omit<Cliente, 'id' | 'creadoEn'> {
  const campos = camposDelTipo(form.tipo)
  const limpio = (valor: string) => {
    const texto = valor.trim()
    return texto === '' ? undefined : texto
  }
  return {
    nombre: form.nombre.trim(),
    // Los digitos, no el texto con guiones: el formato es de presentacion y se
    // vuelve a aplicar en la pantalla y en el PDF. Es la misma regla del CUIT.
    telefono: limpio(soloDigitos(form.telefono)),
    direccion: limpio(form.direccion),
    tipo: form.tipo,
    razonSocial: campos.includes('razonSocial') ? limpio(form.razonSocial) : undefined,
    // Se guardan los digitos, no el texto con guiones: el formato es de
    // presentacion y se vuelve a aplicar en la pantalla y en el PDF.
    cuit: campos.includes('cuit') ? limpio(soloDigitos(form.cuit)) : undefined,
  }
}

/** Los seis que Fernando escribe. `clienteId` no es uno de ellos. */
export const CAMPOS_DEL_FORMULARIO: readonly (keyof FormularioCliente)[] = [
  'nombre',
  'telefono',
  'direccion',
  'tipo',
  'razonSocial',
  'cuit',
]

/**
 * Si los dos estados tienen lo mismo escrito.
 *
 * Es lo que el autoguardado usa como `interesa`. Sin esto se guardaria en
 * bucle: al crear el cliente, la pantalla escribe el `clienteId` nuevo en su
 * propio estado, eso cuenta como un cambio, y ese cambio agenda otro guardado.
 */
export function mismosCampos(a: FormularioCliente, b: FormularioCliente): boolean {
  return CAMPOS_DEL_FORMULARIO.every((campo) => a[campo] === b[campo])
}

/** Sin nombre no hay cliente que crear. ESPECIFICACION 6.2. */
export function hayNombre(form: FormularioCliente): boolean {
  return form.nombre.trim() !== ''
}

// ─────────────────────────────────────────────────────────────────────────────
// El autocompletado
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Con una sola letra sugeriria media agenda y taparia la pantalla justo cuando
 * Fernando empieza a escribir.
 */
export const MINIMO_PARA_SUGERIR = 2

/** Con el teclado abierto no entran mas, y la quinta ya no se lee. */
export const MAXIMO_SUGERENCIAS = 5

/**
 * Los clientes ya cargados que empiezan a parecerse a lo que escribio.
 *
 * Usa el mismo `contiene` normalizado del buscador de la pantalla 1: sin tildes
 * y sin mayusculas. Que las dos cosas se comporten igual no es prolijidad, es
 * que si el buscador encuentra "Peña" escribiendo "pena" y el autocompletado no,
 * Fernando carga dos veces al mismo cliente.
 *
 * El que ya esta vinculado no se sugiere: seria ofrecerle lo que ya eligio,
 * arriba del campo que esta corrigiendo. Los demas si, para poder cambiar de
 * cliente sin borrar todo.
 */
export function sugerirClientes(
  clientes: Cliente[],
  texto: string,
  vinculadoId: string | null = null,
): Cliente[] {
  const busqueda = texto.trim()
  if (busqueda.length < MINIMO_PARA_SUGERIR) return []
  return clientes
    .filter((c) => c.id !== vinculadoId && contiene(c.nombre, busqueda))
    .slice(0, MAXIMO_SUGERENCIAS)
}
