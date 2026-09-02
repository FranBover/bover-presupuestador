import { pdf } from '@react-pdf/renderer'
import { DocumentoParticular } from './DocumentoParticular.tsx'
import type { DatosPdfParticular } from './datos.ts'

/**
 * Punto de entrada del PDF (ESPECIFICACION 8, tarea 4.3): es el unico archivo
 * al que Resumen.tsx llega con `import()`, nunca de forma estatica. Vite
 * separa todo lo que se alcanza desde aca -este archivo, DocumentoParticular
 * y `@react-pdf/renderer` entero, pdfkit y fontkit incluidos, ~1,2 MB sin
 * comprimir (DECISIONES-TECNICAS §6, tarea 4.1)- en su propio chunk, que solo
 * se descarga cuando alguien toca "generar PDF". `index.js` no lo ve.
 */
export async function generarBlobPdfParticular(datos: DatosPdfParticular): Promise<Blob> {
  return pdf(<DocumentoParticular datos={datos} />).toBlob()
}

export type { DatosPdfParticular, MueblePdf } from './datos.ts'
