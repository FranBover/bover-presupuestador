import { StyleSheet } from '@react-pdf/renderer'

// La paleta y los estilos comunes a las dos variantes del PDF (Particular y
// Empresa). Se separan aca desde que la variante Empresa entro y paso a haber
// una segunda copia de las mismas quince reglas -mismo criterio que
// formato.ts: la primera copia se banca, la segunda se saca.
//
// @react-pdf/renderer no lee variables CSS: los hex van a mano, igual que en
// el spike de la 4.1 (CLAUDE.md / DECISIONES-TECNICAS §4).

export const VERDE = '#0C6C3C'
export const MARRON = '#3C1808'
export const TINTA = '#1A1917'
export const TINTA_2 = '#6B6862'
export const LINEA = '#E0DDD6'

export const estilosComunes = StyleSheet.create({
  pagina: { padding: 32, fontSize: 11, fontFamily: 'Helvetica', color: TINTA },
  encabezado: { flexDirection: 'row', alignItems: 'center', marginBottom: 20 },
  logo: { width: 140, objectFit: 'contain' },
  titulo: { fontSize: 20, color: VERDE, fontFamily: 'Helvetica-Bold', marginLeft: 16 },
  bloqueCliente: { marginBottom: 16 },
  nombreCliente: { fontSize: 13, fontFamily: 'Helvetica-Bold', color: MARRON, marginBottom: 2 },
  lineaCliente: { fontSize: 10, color: TINTA_2 },
  fila: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 6,
    borderBottomWidth: 1,
    borderBottomColor: LINEA,
  },
  etiqueta: { color: TINTA_2 },
  valor: { fontFamily: 'Helvetica-Bold' },
  bloqueMueble: { marginBottom: 12 },
  nombreMueble: { fontSize: 12, fontFamily: 'Helvetica-Bold', marginBottom: 4 },
  parrafo: { lineHeight: 1.5, marginBottom: 4 },
  acabados: { fontSize: 10, color: TINTA_2 },
  // La vista 3D capturada (hito 5). `objectFit: 'contain'` no recorta ni
  // deforma: si la ventana del visor no era 4:3 exacto, mejor un margen
  // parejo alrededor que una imagen estirada.
  imagenMueble: { marginTop: 8, width: '100%', height: 160, objectFit: 'contain' },
  pie: { marginTop: 24, fontSize: 8, color: TINTA_2 },
})
