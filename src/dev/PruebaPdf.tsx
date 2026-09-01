import { useState } from 'react'
import { Document, Image, Page, pdf, StyleSheet, Text, View } from '@react-pdf/renderer'
import logoUrl from '../../recursos/originales/logo-bover-maderas-transparente.png'
import { formatearPesos } from '../formato.ts'
import {
  cotizarMueble,
  cuerpoVacio,
  descripcionMueble,
  LISTA_CUADERNO,
  type Mueble,
} from '../motor/motor.ts'

/**
 * SPIKE de la tarea 4.1. Descartable: prueba si @react-pdf/renderer funciona
 * en Safari de iOS instalado desde el ícono, ANTES de construir la pantalla 8
 * y la plantilla final (tarea 4.3). No es la pantalla de resumen ni el PDF
 * real, y esta ruta no está enganchada a ningún lugar del flujo de Fernando:
 * solo se llega escribiendo /dev/pdf a mano.
 *
 * Se borra entera cuando la 4.3 la reemplace por el flujo de verdad.
 * ─────────────────────────────────────────────────────────────────────────
 *
 * El mueble de prueba junta los dos fragmentos de QTH que ya están
 * verificados en motor.test.ts, en vez de inventar números nuevos:
 *
 * - El brazo de la esquina, 128 = esquinero (56, la profundidad) + una
 *   sección de puertas de 72. Es el mismo fixture de "el mueble en L lleva
 *   cuatro numeros" en motor.test.ts.
 * - El brazo recto, con las tres secciones que anota el cuaderno —Foto 2,
 *   ANALISIS-CUADERNO §3: "Bajo mesada de 270 = 120 + 60 + 90, más 128 en
 *   L"— así que junto son los cuatro números del prompt: 128, 60, 90, 120.
 *   `descripcionMueble` no imprime el ancho de cada sección —solo los dos
 *   brazos, alto y profundidad— así que el texto no va a decir "60, 90, 120"
 *   literal, pero las tres secciones sí entran al despiece y al texto de
 *   contenido ("con tantos cajones y tantas puertas").
 *
 * Blanco y cierre simple, como anota el cuaderno de esa foto.
 */
const MUEBLE_DE_PRUEBA: Mueble = {
  nombre: 'Bajo mesada',
  alto: 74,
  profundidad: 56,
  exteriorRevestido: false,
  cierreSuavePuertas: false,
  cierreSuaveCajones: false,
  llevaManijas: true,
  tramos: [
    {
      cuerpos: [
        { ...cuerpoVacio('esquinero', 'esquinero', 56), anchoPuertaEsquinero: 45 },
        { ...cuerpoVacio('rincon-puertas', 'puertas', 72), puertas: 1, estantes: 1 },
      ],
      uniones: ['doble'],
      extremoIzq: 'oculto',
      extremoDer: 'visible',
    },
    {
      cuerpos: [
        { ...cuerpoVacio('recta-a', 'puertas', 120), puertas: 2, estantes: 1 },
        { ...cuerpoVacio('recta-b', 'cajones', 60), cajones: 3 },
        { ...cuerpoVacio('recta-c', 'puertas', 90), puertas: 2, estantes: 1 },
      ],
      uniones: ['doble', 'doble'],
      extremoIzq: 'oculto',
      extremoDer: 'visible',
    },
  ],
}

const DESCRIPCION = descripcionMueble(MUEBLE_DE_PRUEBA)
const COTIZACION = cotizarMueble(MUEBLE_DE_PRUEBA, LISTA_CUADERNO)

// La paleta de marca, CLAUDE.md / DECISIONES-TECNICAS §4. @react-pdf/renderer
// no lee variables CSS: los hex van a mano acá, y es la misma razón por la
// que la pantalla 8 va a necesitar su propia hoja de estilos y no puede
// heredar la de Tailwind.
const VERDE = '#0C6C3C'
const MARRON = '#3C1808'
const TINTA_2 = '#6B6862'
const LINEA = '#E0DDD6'

const estilos = StyleSheet.create({
  pagina: { padding: 32, fontSize: 11, fontFamily: 'Helvetica', color: '#1A1917' },
  logo: { width: 200, marginBottom: 20, objectFit: 'contain' },
  titulo: { fontSize: 20, color: VERDE, fontFamily: 'Helvetica-Bold', marginBottom: 4 },
  subtitulo: { fontSize: 12, color: MARRON, fontFamily: 'Helvetica-Bold', marginBottom: 16 },
  parrafo: { marginBottom: 16, lineHeight: 1.5 },
  fila: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 6,
    borderBottomWidth: 1,
    borderBottomColor: LINEA,
  },
  etiqueta: { color: TINTA_2 },
  valor: { fontFamily: 'Helvetica-Bold' },
  pie: { marginTop: 24, fontSize: 8, color: TINTA_2 },
})

/**
 * El documento mínimo del spike: logo con transparencia real, los dos colores
 * de marca en un título cada uno, la descripción generada por el motor, y un
 * total de verdad para confirmar que el layout no se rompe con contenido
 * real. Nada de esto es la plantilla final — esa es la tarea 4.3.
 */
function DocumentoDePrueba() {
  return (
    <Document title="Spike 4.1 — prueba de PDF">
      <Page size="A4" style={estilos.pagina}>
        <Image src={logoUrl} style={estilos.logo} />
        <Text style={estilos.titulo}>Bover Maderas</Text>
        <Text style={estilos.subtitulo}>Presupuesto — spike de PDF, tarea 4.1</Text>

        <Text style={estilos.parrafo}>{DESCRIPCION}</Text>

        <View style={estilos.fila}>
          <Text style={estilos.etiqueta}>Alto</Text>
          <Text style={estilos.valor}>{MUEBLE_DE_PRUEBA.alto} cm</Text>
        </View>
        <View style={estilos.fila}>
          <Text style={estilos.etiqueta}>Profundidad</Text>
          <Text style={estilos.valor}>{MUEBLE_DE_PRUEBA.profundidad} cm</Text>
        </View>
        <View style={estilos.fila}>
          <Text style={estilos.etiqueta}>Total en efectivo (datos de prueba)</Text>
          <Text style={estilos.valor}>${formatearPesos(COTIZACION.efectivo)}</Text>
        </View>

        <Text style={estilos.pie}>
          Documento de prueba de la tarea 4.1. No es un presupuesto real ni la plantilla final.
        </Text>
      </Page>
    </Document>
  )
}

type Estado = 'ocioso' | 'generando' | 'error'

/**
 * La pantalla del spike. Un botón, un resultado, nada más — no hereda el
 * estilo de la app a propósito: se ve distinta de cualquier pantalla real
 * para que quede claro con un vistazo que esto no es parte del producto.
 */
export function PruebaPdf() {
  const [estado, setEstado] = useState<Estado>('ocioso')
  const [mensaje, setMensaje] = useState('')

  async function generarYCompartir() {
    setEstado('generando')
    setMensaje('')
    try {
      const blob = await pdf(<DocumentoDePrueba />).toBlob()
      const archivo = new File([blob], 'prueba-bover-maderas.pdf', { type: 'application/pdf' })

      // ESPECIFICACION 7.4: navigator.share con un archivo abre la hoja
      // nativa de iOS, de donde se elige WhatsApp. Sin soporte —cualquier
      // navegador de escritorio, por ejemplo— se abre el blob en una pestaña
      // para poder revisar el PDF de todos modos.
      if (navigator.canShare?.({ files: [archivo] })) {
        await navigator.share({ files: [archivo], title: 'Presupuesto de prueba' })
      } else {
        window.open(URL.createObjectURL(blob), '_blank')
        setMensaje('Este navegador no puede compartir archivos: se abrió el PDF en una pestaña.')
      }
    } catch (error) {
      // AbortError: el usuario cerró la hoja de compartir sin elegir nada.
      // No es una falla del spike.
      if (error instanceof DOMException && error.name === 'AbortError') {
        setMensaje('Se cerró la hoja de compartir sin elegir nada.')
      } else {
        setEstado('error')
        setMensaje(error instanceof Error ? error.message : String(error))
        return
      }
    }
    setEstado('ocioso')
  }

  return (
    <div style={{ padding: 24, fontFamily: 'monospace', maxWidth: 480 }}>
      <h1 style={{ fontSize: 18 }}>Spike 4.1 · @react-pdf/renderer</h1>
      <p>
        Ruta de desarrollo, descartable. No está enganchada a ningún botón real de la app: se llega
        solo escribiendo la URL a mano. Se borra en la tarea 4.3.
      </p>
      <button
        type="button"
        onClick={() => void generarYCompartir()}
        disabled={estado === 'generando'}
        style={{ padding: '12px 20px', fontSize: 16 }}
      >
        {estado === 'generando' ? 'Generando…' : 'Generar PDF y compartir'}
      </button>
      {mensaje && <p style={{ color: estado === 'error' ? '#A4161A' : undefined }}>{mensaje}</p>}
    </div>
  )
}
