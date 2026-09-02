import { pdf } from '@react-pdf/renderer'
import { DocumentoParticular } from './DocumentoParticular.tsx'
import { DocumentoEmpresa } from './DocumentoEmpresa.tsx'
import type { DatosPdfEmpresa, DatosPdfParticular } from './datos.ts'

/**
 * Punto de entrada del PDF (ESPECIFICACION 8, tareas 4.3 y 4.4): es el unico
 * archivo al que Resumen.tsx llega con `import()`, nunca de forma estatica.
 * Vite separa todo lo que se alcanza desde aca -este archivo, los dos
 * documentos y `@react-pdf/renderer` entero, pdfkit y fontkit incluidos,
 * ~1,2 MB sin comprimir (DECISIONES-TECNICAS §6, tarea 4.1)- en su propio
 * chunk, que solo se descarga cuando alguien toca "Compartir". `index.js` no
 * lo ve, sea cual sea el tipo de cliente.
 */
export async function generarBlobPdfParticular(datos: DatosPdfParticular): Promise<Blob> {
  return pdf(<DocumentoParticular datos={datos} />).toBlob()
}

export async function generarBlobPdfEmpresa(datos: DatosPdfEmpresa): Promise<Blob> {
  return pdf(<DocumentoEmpresa datos={datos} />).toBlob()
}

export type { DatosPdfEmpresa, DatosPdfParticular, LineaPdfEmpresa, MueblePdf } from './datos.ts'
