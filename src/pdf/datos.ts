import type { Cliente } from '../datos/tipos.ts'

// Los tipos de datos del PDF, sueltos de @react-pdf/renderer a proposito: asi
// resumen/logica.ts puede importarlos con `import type` sin arrastrar la
// biblioteca -pdfkit, fontkit- a ningun chunk que no sea el del boton de PDF.
// Mismo patron que "el store importa tipos de la capa de datos, nunca
// valores" de DECISIONES-TECNICAS §6.

/** Lo que el PDF necesita de cada mueble. Se arma en resumen/logica.ts a
 *  partir del `MuebleGuardado` y el catalogo de acabados. */
export interface MueblePdf {
  identificador: string
  descripcion: string
  acabadoInterior: string
  acabadoExterior: string
}

/** Los datos que necesita la variacion Particular: sin discriminar el IVA,
 *  con la escalera completa de formas de pago (ESPECIFICACION 8). */
export interface DatosPdfParticular {
  cliente: Cliente | null
  fecha: string
  diasEntrega: number
  diasValidez: number
  muebles: MueblePdf[]
  montoElegido: number
  bancarizado: number
  tarjeta: number
}
