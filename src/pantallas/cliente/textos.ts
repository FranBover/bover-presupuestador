import { contar } from '../precios/textos.ts'
import { DIGITOS_CUIT, DIGITOS_TELEFONO, soloDigitos, telefonoRazonable } from './logica.ts'

// Los textos de la pantalla 2. La regla de DECISIONES-TECNICAS 0: si un texto
// lleva una cantidad adentro, se arma en una funcion pura y se testea completo.
//
// `contar` se importa de la pantalla de precios, que es la cuarta importacion
// cruzada entre pantallas. Anotado en el informe de la 3.2: el lugar comun para
// estos ayudantes se mudo a la 3.3, con su propio commit.

export const TITULO = 'Cliente'

export const ETIQUETAS = {
  nombre: 'Nombre',
  telefono: 'Teléfono',
  direccion: 'Dirección',
  tipo: 'Tipo de cliente',
  particular: 'Particular',
  empresa: 'Empresa',
  razonSocial: 'Razón social',
  cuit: 'CUIT',
} as const

export const CONTINUAR = 'Continuar'

/** Lo unico obligatorio, dicho donde se escribe y no despues de tocar el boton. */
export const AYUDA_NOMBRE = 'Es lo único que hace falta. El resto podés completarlo después.'

/**
 * Lo que se lee abajo del boton cuando todavia no hay nombre.
 *
 * No bloquea nada: el boton funciona igual. Dice lo que va a pasar, que es que
 * el presupuesto sigue sin cliente, y que puede volver. La regla de CLAUDE.md
 * es que nunca se lo bloquea, no que no se le avise.
 */
export const SIN_NOMBRE = 'Sin el nombre, el presupuesto queda sin cliente. Podés volver después.'

/**
 * El aviso del CUIT incompleto.
 *
 * Avisa y no bloquea, igual que todo lo demas de esta pantalla: puede estar
 * copiando el numero de una factura y que le falte un digito, y eso no puede
 * frenar el presupuesto.
 */
export function avisoDeCuit(cuit: string): string | null {
  const cuantos = soloDigitos(cuit).length
  if (cuantos === 0 || cuantos === DIGITOS_CUIT) return null
  return `El CUIT tiene ${contar(cuantos, 'dígito', 'dígitos')} y tiene que tener ${DIGITOS_CUIT}.`
}

/**
 * El aviso del telefono con una cantidad de digitos que no cierra.
 *
 * Dice los dos largos posibles, y no solo el que falta, porque el numero de un
 * celular guardado con el 9 adelante tambien esta bien y avisarle que le sobra
 * uno seria mandarlo a romper un numero que servia.
 *
 * Avisa y no bloquea. Es el campo del que depende mandar el PDF por WhatsApp
 * (ESPECIFICACION 4.2), asi que vale decirlo cuando se escribe y no cuando hay
 * que mandarlo, con el cliente al lado.
 */
export function avisoDeTelefono(telefono: string): string | null {
  const cuantos = soloDigitos(telefono).length
  if (cuantos === 0 || telefonoRazonable(telefono)) return null
  return `El teléfono tiene ${contar(cuantos, 'dígito', 'dígitos')}. Los de acá tienen ${DIGITOS_TELEFONO}, u 11 con el 9 del celular adelante.`
}

/** El encabezado de la lista de sugerencias. */
export function tituloDeSugerencias(cuantos: number): string {
  return `${contar(cuantos, 'cliente ya cargado', 'clientes ya cargados')} con ese nombre`
}

/**
 * Lo que se dice cuando el presupuesto ya quedo con este cliente.
 *
 * Hace dos trabajos. Uno: es la unica confirmacion de que el guardado
 * automatico corrio, porque no hay boton de guardar y sin esto Fernando no
 * tendria como saber que lo que escribio quedo. Dos: dice que lo que cambie de
 * aca en mas le cambia la ficha al cliente, no a este presupuesto. Si le
 * corrige el telefono, le quedo corregido en todos lados.
 */
export function avisoDeVinculado(nombre: string): string {
  return `Se guarda en la ficha de ${nombre}.`
}
