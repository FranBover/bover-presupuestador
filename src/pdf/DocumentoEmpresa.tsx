import { Document, Image, Page, StyleSheet, Text, View } from '@react-pdf/renderer'
import logoUrl from '../../recursos/originales/logo-bover-maderas-transparente.png'
import { contar, formatearPesos } from '../formato.ts'
import { estilosComunes, LINEA, TINTA_2, VERDE } from './estilos.ts'
import type { DatosPdfEmpresa } from './datos.ts'

/**
 * El documento visual de la variacion Empresa (ESPECIFICACION 8): razon
 * social y CUIT en vez de los datos del particular, una tabla de cantidad /
 * precio unitario / total, el IVA discriminado como linea aparte -no
 * embebido como en Particular-, una sola condicion de pago -sin la escalera
 * de tarjeta ni el 50 y 50- y la validez con fecha concreta en vez de dias.
 *
 * Separado de `DocumentoPresupuesto.tsx` por la misma razon que
 * `DocumentoParticular.tsx`: ese archivo es al que Resumen.tsx llega con
 * `import()` y no puede definir ademas un componente, o `react-refresh/only-
 * export-components` se queja.
 */

// Los once digitos del CUIT, formateados XX-XXXXXXXX-X. Version propia y no
// una importacion de pantallas/cliente/logica.ts: ese archivo es de la
// pantalla 2, y el PDF no depende de ninguna pantalla. Son las mismas cuatro
// lineas en los dos lados, y CLAUDE.md prefiere eso a una dependencia cruzada
// por una funcion tan chica.
function formatearCuit(cuit: string): string {
  const digitos = cuit.replace(/\D/g, '')
  if (digitos.length !== 11) return digitos
  return `${digitos.slice(0, 2)}-${digitos.slice(2, 10)}-${digitos.slice(10)}`
}

const estilos = StyleSheet.create({
  filaTabla: {
    flexDirection: 'row',
    paddingVertical: 6,
    borderBottomWidth: 1,
    borderBottomColor: LINEA,
  },
  encabezadoTabla: {
    flexDirection: 'row',
    paddingBottom: 4,
    borderBottomWidth: 1,
    borderBottomColor: TINTA_2,
  },
  celdaItem: { flex: 3, color: '#1A1917' },
  celdaEtiqueta: { flex: 3, fontSize: 9, color: TINTA_2 },
  celdaNumero: { flex: 1.3, fontSize: 9, color: TINTA_2, textAlign: 'right' },
  celdaValor: { flex: 1.3, textAlign: 'right' },
  bloqueTotales: { marginTop: 16 },
  filaTotalPrincipal: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 8,
  },
  etiquetaTotalPrincipal: { fontSize: 12, color: TINTA_2 },
  valorTotalPrincipal: { fontSize: 16, fontFamily: 'Helvetica-Bold', color: VERDE },
})

export function DocumentoEmpresa({ datos }: { datos: DatosPdfEmpresa }) {
  return (
    <Document title="Presupuesto — Bover Maderas">
      <Page size="A4" style={estilosComunes.pagina}>
        <View style={estilosComunes.encabezado}>
          <Image src={logoUrl} style={estilosComunes.logo} />
          <Text style={estilosComunes.titulo}>Bover Maderas</Text>
        </View>

        <View style={estilosComunes.bloqueCliente}>
          <Text style={estilosComunes.nombreCliente}>
            {datos.cliente.razonSocial || datos.cliente.nombre}
          </Text>
          {datos.cliente.cuit && (
            <Text style={estilosComunes.lineaCliente}>
              CUIT {formatearCuit(datos.cliente.cuit)}
            </Text>
          )}
          {datos.cliente.direccion && (
            <Text style={estilosComunes.lineaCliente}>{datos.cliente.direccion}</Text>
          )}
          {datos.cliente.telefono && (
            <Text style={estilosComunes.lineaCliente}>{datos.cliente.telefono}</Text>
          )}
        </View>

        <View style={estilosComunes.fila}>
          <Text style={estilosComunes.etiqueta}>Fecha</Text>
          <Text style={estilosComunes.valor}>{datos.fecha}</Text>
        </View>
        <View style={estilosComunes.fila}>
          <Text style={estilosComunes.etiqueta}>Validez</Text>
          <Text style={estilosComunes.valor}>{datos.validezHasta}</Text>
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

        <View style={estilos.encabezadoTabla}>
          <Text style={estilos.celdaEtiqueta}>Ítem</Text>
          <Text style={estilos.celdaNumero}>Cant.</Text>
          <Text style={estilos.celdaNumero}>Precio unit.</Text>
          <Text style={estilos.celdaNumero}>Total</Text>
        </View>
        {datos.lineas.map((linea, indice) => (
          <View key={indice} style={estilos.filaTabla}>
            <Text style={estilos.celdaItem}>{linea.identificador}</Text>
            <Text style={estilos.celdaValor}>{linea.cantidad}</Text>
            <Text style={estilos.celdaValor}>${formatearPesos(linea.precioUnitario)}</Text>
            <Text style={estilos.celdaValor}>${formatearPesos(linea.total)}</Text>
          </View>
        ))}

        <View style={estilos.bloqueTotales}>
          <View style={estilosComunes.fila}>
            <Text style={estilosComunes.etiqueta}>Subtotal</Text>
            <Text style={estilosComunes.valor}>${formatearPesos(datos.subtotal)}</Text>
          </View>
          <View style={estilosComunes.fila}>
            <Text style={estilosComunes.etiqueta}>IVA (21 %)</Text>
            <Text style={estilosComunes.valor}>${formatearPesos(datos.iva)}</Text>
          </View>
          <View style={estilos.filaTotalPrincipal}>
            <Text style={estilos.etiquetaTotalPrincipal}>Total</Text>
            <Text style={estilos.valorTotalPrincipal}>${formatearPesos(datos.total)}</Text>
          </View>
        </View>

        <Text style={estilosComunes.pie}>
          Presupuesto sin validar precios de junio 2025. Documento provisorio, tarea 4.4.
        </Text>
      </Page>
    </Document>
  )
}
