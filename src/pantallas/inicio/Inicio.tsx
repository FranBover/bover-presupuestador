import { useMemo, useState, type ReactNode } from 'react'
import { Link, useLoaderData, useNavigate } from 'react-router-dom'
import { Marco } from '../../componentes/Marco'
import { db } from '../../datos/db.ts'
import { crearPresupuesto, type ResumenPresupuesto } from '../../datos/repositorios.ts'
import { contiene } from '../../datos/texto.ts'
import { avisoDeFalla } from '../../formato.ts'
import { dondeQuedo, rutas } from '../../rutas/rutas'
import type { DatosDeInicio } from './cargador.ts'
import {
  avisoDeListaVieja,
  avisoDeSinClienteEnLaBusqueda,
  CONFIGURACION_DE_PRECIOS,
  NOMBRE_DE_ESTADO,
  nombreEnLaFila,
  NUEVO_PRESUPUESTO,
  PANTALLA_VACIA,
  preciosMovidos,
  resultadoVacio,
  totalEnLaFila,
  VERSION_DEL_BUILD,
} from './textos.ts'

/**
 * Pantalla 1 · Inicio.
 *
 * La puerta de entrada: lo primero que Fernando ve cada vez que abre la app.
 */
export function Inicio() {
  const { presupuestos, diasDeLosPrecios } = useLoaderData() as DatosDeInicio
  const navegar = useNavigate()
  const [busqueda, setBusqueda] = useState('')
  const [creando, setCreando] = useState(false)

  const aviso = avisoDeListaVieja(diasDeLosPrecios)
  const hayPresupuestos = presupuestos.length > 0

  // El filtrado en memoria y normalizado de la tarea 2.3, reusado. Con
  // doscientos clientes recorrerlos es medio milisegundo.
  const filtrados = useMemo(() => {
    const texto = busqueda.trim()
    if (!texto) return presupuestos
    return presupuestos.filter((p) => p.clienteNombre && contiene(p.clienteNombre, texto))
  }, [presupuestos, busqueda])

  // Los que no tienen con que matchear quedan afuera, pero se dice cuántos.
  const sinClienteAfuera = busqueda.trim() ? presupuestos.filter((p) => !p.clienteNombre).length : 0
  const avisoSinCliente = avisoDeSinClienteEnLaBusqueda(sinClienteAfuera)

  async function nuevo() {
    if (creando) return
    setCreando(true)
    // Se crea de verdad: borrador, sin cliente, con la lista vigente. Al volver
    // de la pantalla de cliente ya aparece en la lista.
    const presupuesto = await crearPresupuesto(db)
    void navegar(rutas.cliente(presupuesto.id))
  }

  const botonNuevo = (
    <button
      type="button"
      onClick={() => void nuevo()}
      disabled={creando}
      className="tocable w-full rounded-xl bg-verde text-base font-semibold text-white disabled:opacity-60"
    >
      {NUEVO_PRESUPUESTO}
    </button>
  )

  return (
    <Marco
      titulo="Presupuestos"
      // Con la lista cargada, el botón va a la barra: siempre visible, al
      // alcance del pulgar. Es el patrón de la tarea 2.4 aplicado donde encaja.
      // Sin presupuestos no hay barra: el botón ocupa la pantalla.
      barra={hayPresupuestos ? botonNuevo : undefined}
    >
      {aviso && (
        <Link
          to={rutas.precios()}
          className="mt-2 flex items-center gap-2 rounded-lg border border-alerta bg-alerta/5 px-3 py-2 text-sm text-alerta"
        >
          <span className="min-w-0 flex-1">
            <strong>{aviso.titulo}</strong> {aviso.accion}
          </span>
          <span aria-hidden>›</span>
        </Link>
      )}

      {!hayPresupuestos ? (
        <PantallaVacia boton={botonNuevo} />
      ) : (
        <>
          <input
            type="search"
            aria-label="Buscar por nombre de cliente"
            placeholder="Buscar por cliente"
            value={busqueda}
            onChange={(e) => setBusqueda(e.target.value)}
            className="mt-4 h-11 w-full rounded-lg border border-linea bg-white px-3 text-base"
          />

          {avisoSinCliente && <p className="mt-2 text-xs text-tinta-3">{avisoSinCliente}</p>}

          {filtrados.length === 0 ? (
            <p className="mt-6 text-sm text-tinta-2">{resultadoVacio(busqueda.trim())}</p>
          ) : (
            <ul
              aria-label="Presupuestos"
              className="mt-3 overflow-hidden rounded-xl border border-linea bg-white"
            >
              {filtrados.map((p) => (
                <Fila key={p.id} presupuesto={p} />
              ))}
            </ul>
          )}
        </>
      )}

      {/* Permanente, no depende del aviso de precios vencidos: sin esto, con
          la lista al dia, no hay ningun camino a /precios (DECISIONES-TECNICAS
          §7). Chico y gris a proposito -es configuracion, no el flujo
          principal- pero siempre ahi. */}
      <Link
        to={rutas.precios()}
        className="tocable mt-6 block w-full rounded-lg border border-linea bg-white text-center
                   text-sm text-tinta-2"
      >
        {CONFIGURACION_DE_PRECIOS}
      </Link>

      {/* Al pie, chico y gris. No es para Fernando: es para poder preguntarle
          por telefono que version esta mirando. Ver textos.ts. */}
      <p className="mt-8 text-center text-xs text-tinta-3">{VERSION_DEL_BUILD}</p>
    </Marco>
  )
}

/**
 * La pantalla vacía. ESPECIFICACION 6.1 pide que el botón ocupe media pantalla,
 * y acá es donde eso es cierto: no hay lista que empujar.
 *
 * Es la primera pantalla que Fernando va a ver en su vida y no puede haber
 * ninguna duda de qué tocar.
 */
function PantallaVacia({ boton }: { boton: ReactNode }) {
  return (
    <div className="flex min-h-[60dvh] flex-col justify-center gap-6 py-8">
      <div>
        <h2 className="text-2xl font-semibold text-tinta">{PANTALLA_VACIA.titulo}</h2>
        <p className="mt-3 text-base text-tinta-2">{PANTALLA_VACIA.cuerpo}</p>
      </div>
      <div className="min-h-24 [&>button]:h-24">{boton}</div>
    </div>
  )
}

function Fila({ presupuesto }: { presupuesto: ResumenPresupuesto }) {
  const sinCliente = presupuesto.clienteNombre === null
  const falla = avisoDeFalla(presupuesto.fallaDeCalculo)
  // La falla tapa al movimiento de precios. Los dos hablan del total, y el que
  // dice que el número no sirve gana sobre el que dice que cambió.
  const movimiento = falla
    ? null
    : preciosMovidos(presupuesto.totalAnterior, presupuesto.totalEfectivo)

  return (
    <li className="border-b border-linea last:border-b-0">
      {/* Tocarla lleva a donde quedó, no al resumen. La regla vive en rutas.ts
          y sale de lo que faltaParaEmitir devuelve. */}
      <Link to={dondeQuedo(presupuesto)} className="flex items-center gap-3 px-3 py-3 text-left">
        <span className="min-w-0 flex-1">
          <span
            className={`block truncate text-base ${sinCliente ? 'text-alerta italic' : 'text-tinta'}`}
          >
            {nombreEnLaFila(presupuesto.clienteNombre)}
          </span>
          <span className="block text-xs text-tinta-3">{presupuesto.fecha}</span>
          {movimiento && (
            <span className="mt-0.5 block text-xs font-semibold text-alerta">{movimiento}</span>
          )}
          {falla && (
            // Con más peso que el aviso de precios: recuadro y fondo, no una
            // línea más de texto. El total que se ve al lado no corresponde a
            // ningún precio real y eso no puede pasar desapercibido.
            <span className="mt-1 block rounded border border-alerta bg-alerta/10 px-1.5 py-0.5 text-xs text-alerta">
              <strong>{falla.titulo}</strong> {falla.accion}
            </span>
          )}
        </span>

        <span className="text-right">
          {/* Apagado cuando no se pudo calcular: es el total de antes. */}
          <span className={`block text-base tabular-nums ${falla ? 'text-tinta-3' : 'text-tinta'}`}>
            {totalEnLaFila(presupuesto.totalEfectivo)}
          </span>
          <SelloEstado estado={presupuesto.estado} />
        </span>
      </Link>
    </li>
  )
}

/** El color solo no alcanza: siempre va con la palabra. */
function SelloEstado({ estado }: { estado: ResumenPresupuesto['estado'] }) {
  const estilo: Record<ResumenPresupuesto['estado'], string> = {
    borrador: 'border-linea bg-papel text-tinta-2',
    enviado: 'border-verde/30 bg-verde/10 text-verde',
    aceptado: 'border-verde bg-verde text-white',
    rechazado: 'border-alerta/30 bg-alerta/10 text-alerta',
  }
  return (
    <span className={`mt-0.5 inline-block rounded border px-1.5 text-[11px] ${estilo[estado]}`}>
      {NOMBRE_DE_ESTADO[estado]}
    </span>
  )
}
