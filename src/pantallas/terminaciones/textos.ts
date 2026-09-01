// Los textos de la pantalla 6. Regla de DECISIONES-TECNICAS 0: si un texto
// lleva una cantidad adentro, se arma en una funcion pura y se testea entero.

export const TITULO = 'Terminaciones'

export const ETIQUETAS = {
  acabadoInterior: 'Acabado interior',
  acabadoExterior: 'Acabado exterior',
  cierreSuavePuertas: 'Cierre suave en las puertas',
  cierreSuaveCajones: 'Cierre suave en los cajones',
  manijas: 'Manijas',
  tipoManija: 'Tipo de manija',
  zocalo: 'Zócalo',
  alturaZocalo: 'Altura del zócalo (cm)',
} as const

/** Las dos ramas de cada sí/no de esta pantalla. Un solo par para las cuatro. */
export const SI = 'Sí'
export const NO = 'No'

/**
 * El tipo de manija es texto libre y no un selector: la lista de precios tiene
 * un solo ítem `manija` y no distingue tipos, así que ningún selector movería
 * el precio. Conviene decirlo donde se escribe, para que no parezca que elegir
 * "barral" cuesta distinto que elegir "pomo".
 */
export const AYUDA_TIPO_MANIJA =
  'No cambia el precio: la lista tiene un solo ítem de manija. Esto solo alimenta el presupuesto en PDF.'

/**
 * Un acabado cuyo código de precio no está en la lista vigente.
 *
 * Se muestra igual, marcado, para que la pantalla no cree la falla en
 * silencio: si se pudiera elegir, el mueble quedaría apuntando a un ítem que
 * el cálculo no encuentra recién más adelante.
 */
export const SIN_PRECIO_EN_LISTA = 'Sin precio en la lista'

/**
 * La altura del zócalo, marcada como provisional en el sello de confianza.
 *
 * Diez centímetros no sale de ningún papel del cuaderno: es una suposición
 * nuestra para que el mueble tenga una pieza de zócalo y no cotice de menos.
 * CLAUDE.md y dominio.ts lo dicen con las mismas palabras.
 */
export const SELLO_ALTURA_ZOCALO = 'Altura sin confirmar'
export const EXPLICACION_ALTURA_ZOCALO =
  'Diez centímetros es lo habitual en un bajo mesada, pero nadie te lo confirmó. Cambiala si la tuya es otra.'

export const AGREGAR_OTRO_MUEBLE = 'Agregar otro mueble'
export const IR_AL_RESUMEN = 'Ir al resumen'

export const ETIQUETA_TOTAL = 'Total en efectivo'
