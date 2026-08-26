import { useMemo, useState } from 'react'
import { useBlocker, useLoaderData, useRevalidator } from 'react-router-dom'
import { Marco } from '../../componentes/Marco'
import type { ItemPrecio } from '../../motor/motor.ts'
import { db } from '../../datos/db.ts'
import { ajustarPorcentaje, guardarVersion } from '../../datos/listasPrecios.ts'
import type { DatosDePrecios } from './cargador.ts'
import { Acabados } from './Acabados.tsx'
import { BarraDePrecios, type Confirmando } from './BarraDePrecios.tsx'
import { EnlaceAHistorial, HojaDeHistorial } from './Historial.tsx'
import { ItemDePrecio } from './ItemDePrecio.tsx'
import { Respaldo } from './Respaldo.tsx'
import { agruparPorCategoria, cambiosEntre, diasEntre, hoyISO } from './logica.ts'
import {
  antiguedadDeLaLista,
  avisoDeSinCargar,
  mensajeDeDescarte,
  mensajeDeSalida,
  notaDeEdicion,
  origenAMano,
} from './textos.ts'
import { Seccion, Tarjeta } from './piezas.tsx'

/**
 * El fondo de la barra según lo que esté llevando. La transición de color es lo
 * que hace que el cambio de estado se vea en vez de ser un cambio silencioso de
 * botones.
 */
function tonoDeBarra(hayCambios: boolean, confirmando: Confirmando | null): string {
  if (confirmando) return confirmando.tono === 'peligro' ? 'bg-alerta/5' : 'bg-verde/5'
  return hayCambios ? 'bg-verde/10' : 'bg-white'
}

/**
 * Pantalla 9 · Precios.
 *
 * Existe para que Fernando actualice los precios en dos minutos. Si le lleva
 * mas, deja de hacerlo, y una app que cotiza con precios de hace seis meses es
 * peor que el cuaderno. Por eso la barra lleva el ajuste general mientras no
 * haya nada que guardar: la accion principal esta siempre bajo el pulgar.
 *
 * Es la unica pantalla con guardado EXPLICITO. El guardado automatico de
 * ESPECIFICACION 6.10 es para los presupuestos; aca la decision ya tomada es
 * una version por sesion de edicion y no una por campo, asi que la pantalla
 * trabaja sobre una copia y al confirmar escribe una fila nueva.
 */
export function Precios() {
  const { vigente, versiones, acabados } = useLoaderData() as DatosDePrecios
  const revalidador = useRevalidator()

  // La copia sobre la que se edita. Solo se escribe al guardar.
  const [borrador, setBorrador] = useState<Record<string, ItemPrecio>>(() =>
    structuredClone(vigente.items),
  )
  // Cuando el loader trae una version nueva, el borrador arranca de cero. Es el
  // patron de React para ajustar estado cuando cambian las props, sin efecto:
  // se compara durante el render y se corrige ahi mismo.
  const [idBase, setIdBase] = useState(vigente.id)
  if (idBase !== vigente.id) {
    setIdBase(vigente.id)
    setBorrador(structuredClone(vigente.items))
  }

  // Una sola confirmacion a la vez, y siempre en la barra.
  const [confirmando, setConfirmando] = useState<Confirmando | null>(null)
  const hoy = useMemo(() => hoyISO(), [])

  const cambios = useMemo(() => cambiosEntre(vigente.items, borrador), [vigente, borrador])
  const hayCambios = cambios.length > 0

  // Salir con cambios sin guardar tiene que preguntar.
  const bloqueo = useBlocker(hayCambios)

  const ponerPrecio = (codigo: string, precio: number) => {
    setBorrador((antes) => ({
      ...antes,
      [codigo]: {
        ...antes[codigo],
        precio,
        actualizadoEn: hoy,
        // Un precio escrito a mano pasa a confirmado: no hay fuente mas
        // confiable que Fernando. Si no cambiara, despues de actualizar los
        // trece precios la pantalla le seguiria mostrando la mitad como dudosos
        // y los sellos se volverian ruido. Ver DECISIONES-TECNICAS 7.
        confianza: 'confirmado',
        // El origen del cuaderno dejaria de ser cierto: el numero ya no sale de
        // esa cuenta.
        origen: origenAMano(hoy),
      },
    }))
  }

  async function guardar() {
    if (!hayCambios) return
    await guardarVersion(db, borrador, notaDeEdicion(cambios.length))
    revalidador.revalidate()
  }

  async function ajustar(porcentaje: number) {
    setConfirmando(null)
    await ajustarPorcentaje(db, porcentaje)
    revalidador.revalidate()
  }

  // El bloqueo de navegacion se muestra por el mismo camino que las demas
  // confirmaciones: la barra. Gana sobre cualquier otra que hubiera abierta.
  const enLaBarra: Confirmando | null =
    bloqueo.state === 'blocked'
      ? { mensaje: mensajeDeSalida(cambios), tono: 'peligro', alConfirmar: () => bloqueo.proceed() }
      : confirmando

  const cancelar = () => {
    if (bloqueo.state === 'blocked') bloqueo.reset()
    else setConfirmando(null)
  }

  const antiguedad = antiguedadDeLaLista(diasEntre(vigente.vigenteDesde, hoy))
  const aviso = avisoDeSinCargar(Object.values(borrador).filter((i) => i.precio === 0).length)

  return (
    <Marco
      titulo="Precios"
      barra={
        <div
          className={`-mx-4 -mt-3 px-4 pt-3 transition-colors duration-200 ${tonoDeBarra(
            hayCambios,
            enLaBarra,
          )}`}
        >
          <BarraDePrecios
            items={vigente.items}
            cambios={cambios}
            confirmando={enLaBarra}
            alPedirConfirmacion={setConfirmando}
            alCancelarConfirmacion={cancelar}
            alGuardar={() => void guardar()}
            alDescartar={() =>
              setConfirmando({
                mensaje: mensajeDeDescarte(cambios),
                tono: 'peligro',
                alConfirmar: () => {
                  setBorrador(structuredClone(vigente.items))
                  setConfirmando(null)
                },
              })
            }
            alAjustar={(p) => void ajustar(p)}
          />
        </div>
      }
    >
      <p className="mt-1 text-sm text-tinta-2">
        Versión {vigente.version} · {vigente.vigenteDesde}
        {antiguedad && <span className="font-semibold text-alerta"> · {antiguedad}</span>}
      </p>

      {aviso && (
        <p className="mt-2 rounded-lg border border-alerta bg-alerta/5 px-3 py-2 text-sm text-alerta">
          <strong>{aviso.titulo}</strong> {aviso.explicacion}
        </p>
      )}

      {agruparPorCategoria(borrador).map((grupo) => (
        <Seccion key={grupo.clave} titulo={grupo.titulo}>
          <Tarjeta>
            <ul>
              {grupo.items.map((item) => (
                <ItemDePrecio
                  key={item.codigo}
                  item={item}
                  original={vigente.items[item.codigo] ?? item}
                  hoy={hoy}
                  alCambiar={(precio) => ponerPrecio(item.codigo, precio)}
                />
              ))}
            </ul>
          </Tarjeta>
        </Seccion>
      ))}

      <EnlaceAHistorial versiones={versiones.length} />
      <Acabados acabados={acabados} items={borrador} />
      <Respaldo alPedirConfirmacion={setConfirmando} alRestaurar={() => revalidador.revalidate()} />

      <HojaDeHistorial versiones={versiones} />
    </Marco>
  )
}
