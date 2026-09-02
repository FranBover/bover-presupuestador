import { Document, Image, Page, StyleSheet, Text, View } from '@react-pdf/renderer'
import logoUrl from '../../recursos/originales/logo-bover-maderas-transparente.png'
import { contar, formatearPesos } from '../formato.ts'
import type { DatosPdfParticular } from './datos.ts'

/**
 * El documento visual de la variacion Particular (ESPECIFICACION 8): sin
 * discriminar el IVA, con la escalera completa de formas de pago.
 *
 * Separado de `generarPdf.ts` para que ese archivo, que es al que Resumen.tsx
 * llega con `import()`, no defina ningun componente: `react-refresh/only-
 * export-components` exige que un archivo con un componente no exporte
 * ademas una funcion de valor, y `generarBlobPdfParticular` es justo eso.
 *
 * Variacion de cliente Empresa (tabla de items, IVA discriminado, CUIT): fuera
 * de alcance de esta tarea.
 */

// La paleta de marca, CLAUDE.md / DECISIONES-TECNICAS §4. @react-pdf/renderer
// no lee variables CSS: los hex van a mano, igual que en el spike de la 4.1.
const VERDE = '#0C6C3C'
const MARRON = '#3C1808'
const TINTA = '#1A1917'
const TINTA_2 = '#6B6862'
const LINEA = '#E0DDD6'

const estilos = StyleSheet.create({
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
  bloqueTotales: { marginTop: 16 },
  filaTotalPrincipal: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 8,
  },
  etiquetaTotalPrincipal: { fontSize: 12, color: TINTA_2 },
  valorTotalPrincipal: { fontSize: 16, fontFamily: 'Helvetica-Bold', color: VERDE },
  pie: { marginTop: 24, fontSize: 8, color: TINTA_2 },
})

export function DocumentoParticular({ datos }: { datos: DatosPdfParticular }) {
  return (
    <Document title="Presupuesto — Bover Maderas">
      <Page size="A4" style={estilos.pagina}>
        <View style={estilos.encabezado}>
          <Image src={logoUrl} style={estilos.logo} />
          <Text style={estilos.titulo}>Bover Maderas</Text>
        </View>

        {datos.cliente && (
          <View style={estilos.bloqueCliente}>
            <Text style={estilos.nombreCliente}>{datos.cliente.nombre}</Text>
            {datos.cliente.direccion && (
              <Text style={estilos.lineaCliente}>{datos.cliente.direccion}</Text>
            )}
            {datos.cliente.telefono && (
              <Text style={estilos.lineaCliente}>{datos.cliente.telefono}</Text>
            )}
          </View>
        )}

        <View style={estilos.fila}>
          <Text style={estilos.etiqueta}>Fecha</Text>
          <Text style={estilos.valor}>{datos.fecha}</Text>
        </View>
        <View style={estilos.fila}>
          <Text style={estilos.etiqueta}>Validez</Text>
          <Text style={estilos.valor}>{contar(datos.diasValidez, 'día', 'días')}</Text>
        </View>
        <View style={estilos.fila}>
          <Text style={estilos.etiqueta}>Plazo de entrega</Text>
          <Text style={estilos.valor}>{contar(datos.diasEntrega, 'día', 'días')}</Text>
        </View>

        {datos.muebles.map((mueble, indice) => (
          <View key={indice} style={estilos.bloqueMueble} wrap={false}>
            <Text style={estilos.nombreMueble}>{mueble.identificador}</Text>
            <Text style={estilos.parrafo}>{mueble.descripcion}</Text>
            <Text style={estilos.acabados}>
              Interior: {mueble.acabadoInterior} · Exterior: {mueble.acabadoExterior}
            </Text>
          </View>
        ))}

        <View style={estilos.bloqueTotales}>
          <View style={estilos.filaTotalPrincipal}>
            <Text style={estilos.etiquetaTotalPrincipal}>Efectivo</Text>
            <Text style={estilos.valorTotalPrincipal}>${formatearPesos(datos.montoElegido)}</Text>
          </View>
          <View style={estilos.fila}>
            <Text style={estilos.etiqueta}>Bancarizado</Text>
            <Text style={estilos.valor}>${formatearPesos(datos.bancarizado)}</Text>
          </View>
          <View style={estilos.fila}>
            <Text style={estilos.etiqueta}>Tarjeta en cuotas</Text>
            <Text style={estilos.valor}>${formatearPesos(datos.tarjeta)}</Text>
          </View>
        </View>

        <Text style={estilos.pie}>
          Presupuesto sin validar precios de junio 2025. Documento provisorio, tarea 4.3.
        </Text>
      </Page>
    </Document>
  )
}
