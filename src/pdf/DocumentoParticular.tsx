import { Document, Image, Page, StyleSheet, Text, View } from '@react-pdf/renderer'
import logoUrl from '../../recursos/originales/logo-bover-maderas-transparente.png'
import { contar, formatearPesos } from '../formato.ts'
import { estilosComunes, TINTA_2, VERDE } from './estilos.ts'
import type { DatosPdfParticular } from './datos.ts'

/**
 * El documento visual de la variacion Particular (ESPECIFICACION 8): sin
 * discriminar el IVA, con la escalera completa de formas de pago.
 *
 * Separado de `generarPdf.ts` para que ese archivo, que es al que Resumen.tsx
 * llega con `import()`, no defina ningun componente: `react-refresh/only-
 * export-components` exige que un archivo con un componente no exporte
 * ademas una funcion de valor, y `generarBlobPdfParticular` es justo eso.
 */

const estilos = StyleSheet.create({
  bloqueTotales: { marginTop: 16 },
  filaTotalPrincipal: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 8,
  },
  etiquetaTotalPrincipal: { fontSize: 12, color: TINTA_2 },
  valorTotalPrincipal: { fontSize: 16, fontFamily: 'Helvetica-Bold', color: VERDE },
})

export function DocumentoParticular({ datos }: { datos: DatosPdfParticular }) {
  return (
    <Document title="Presupuesto — Bover Maderas">
      <Page size="A4" style={estilosComunes.pagina}>
        <View style={estilosComunes.encabezado}>
          <Image src={logoUrl} style={estilosComunes.logo} />
          <Text style={estilosComunes.titulo}>Bover Maderas</Text>
        </View>

        {datos.cliente && (
          <View style={estilosComunes.bloqueCliente}>
            <Text style={estilosComunes.nombreCliente}>{datos.cliente.nombre}</Text>
            {datos.cliente.direccion && (
              <Text style={estilosComunes.lineaCliente}>{datos.cliente.direccion}</Text>
            )}
            {datos.cliente.telefono && (
              <Text style={estilosComunes.lineaCliente}>{datos.cliente.telefono}</Text>
            )}
          </View>
        )}

        <View style={estilosComunes.fila}>
          <Text style={estilosComunes.etiqueta}>Fecha</Text>
          <Text style={estilosComunes.valor}>{datos.fecha}</Text>
        </View>
        <View style={estilosComunes.fila}>
          <Text style={estilosComunes.etiqueta}>Validez</Text>
          <Text style={estilosComunes.valor}>{contar(datos.diasValidez, 'día', 'días')}</Text>
        </View>
        <View style={estilosComunes.fila}>
          <Text style={estilosComunes.etiqueta}>Plazo de entrega</Text>
          <Text style={estilosComunes.valor}>{contar(datos.diasEntrega, 'día', 'días')}</Text>
        </View>

        {datos.muebles.map((mueble, indice) => (
          <View key={indice} style={estilosComunes.bloqueMueble} wrap={false}>
            <Text style={estilosComunes.nombreMueble}>{mueble.identificador}</Text>
            <Text style={estilosComunes.parrafo}>{mueble.descripcion}</Text>
            <Text style={estilosComunes.acabados}>
              Interior: {mueble.acabadoInterior} · Exterior: {mueble.acabadoExterior}
            </Text>
            {mueble.capturaVista3D && (
              <Image src={mueble.capturaVista3D} style={estilosComunes.imagenMueble} />
            )}
          </View>
        ))}

        <View style={estilos.bloqueTotales}>
          <View style={estilos.filaTotalPrincipal}>
            <Text style={estilos.etiquetaTotalPrincipal}>Efectivo</Text>
            <Text style={estilos.valorTotalPrincipal}>${formatearPesos(datos.montoElegido)}</Text>
          </View>
          <View style={estilosComunes.fila}>
            <Text style={estilosComunes.etiqueta}>Bancarizado</Text>
            <Text style={estilosComunes.valor}>${formatearPesos(datos.bancarizado)}</Text>
          </View>
          <View style={estilosComunes.fila}>
            <Text style={estilosComunes.etiqueta}>Tarjeta en cuotas</Text>
            <Text style={estilosComunes.valor}>${formatearPesos(datos.tarjeta)}</Text>
          </View>
        </View>

        <Text style={estilosComunes.pie}>
          Presupuesto sin validar precios de junio 2025. Documento provisorio, tarea 4.3.
        </Text>
      </Page>
    </Document>
  )
}
