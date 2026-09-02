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
  /** El PNG de la vista 3D, en base64. Ausente si Fernando nunca tocó
   *  "Adjuntar al PDF" en ese mueble. */
  capturaVista3D?: string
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

/** Una fila de la tabla de la variacion Empresa: un mueble, cantidad 1. */
export interface LineaPdfEmpresa {
  identificador: string
  cantidad: number
  precioUnitario: number
  total: number
}

/** Los datos que necesita la variacion Empresa: razon social y CUIT, tabla
 *  de cantidad/precio/total, IVA discriminado aparte, una sola condicion de
 *  pago y la validez con fecha concreta en vez de dias (ESPECIFICACION 8). */
export interface DatosPdfEmpresa {
  cliente: Cliente
  fecha: string
  validezHasta: string
  diasEntrega: number
  muebles: MueblePdf[]
  lineas: LineaPdfEmpresa[]
  subtotal: number
  iva: number
  total: number
}
