import { useMemo, useState } from 'react'
import { useBlocker, useLoaderData, useRevalidator } from 'react-router-dom'
import { Marco } from '../../componentes/Marco'
import type { ItemPrecio } from '../../motor/motor.ts'
import { db } from '../../datos/db.ts'
import { ajustarPorcentaje, guardarVersion } from '../../datos/listasPrecios.ts'
import type { DatosDePrecios } from './cargador.ts'
import { Acabados } from './Acabados.tsx'
import { AjusteGeneral } from './AjusteGeneral.tsx'
import { Historial } from './Historial.tsx'
import { ItemDePrecio } from './ItemDePrecio.tsx'
import { Respaldo } from './Respaldo.tsx'
import { agruparPorCategoria, cambiosEntre, diasEntre, formatearPesos, hoyISO } from './logica.ts'
import { Boton, Confirmacion, Seccion, Tarjeta } from './piezas.tsx'

/**
 * Pantalla 9 · Precios.
 *
 * Existe para que Fernando actualice los precios en dos minutos. Si le lleva
 * mas, deja de hacerlo, y una app que cotiza con precios de hace seis meses es
 * peor que el cuaderno. Todo lo demas se subordina a eso: por eso el ajuste
 * general esta arriba de todo y la edicion item por item viene despues.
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

  const [descartando, setDescartando] = useState(false)
  const hoy = useMemo(() => hoyISO(), [])

  const cambios = useMemo(() => cambiosEntre(vigente.items, borrador), [vigente, borrador])
  const hayCambios = cambios.length > 0

  // Salir con cambios sin guardar tiene que preguntar.
  const bloqueo = useBlocker(hayCambios)

  const ponerPrecio = (codigo: string, precio: number) => {
    setBorrador((antes) => ({
      ...antes,
      [codigo]: { ...antes[codigo], precio, actualizadoEn: hoy },
    }))
  }

  async function guardar() {
    if (!hayCambios) return
    const cuantos = cambios.length
    await guardarVersion(
      db,
      borrador,
      `Edición a mano · ${cuantos} ${cuantos === 1 ? 'precio' : 'precios'}`,
    )
    revalidador.revalidate()
  }

  async function ajustar(porcentaje: number) {
    await ajustarPorcentaje(db, porcentaje)
    revalidador.revalidate()
  }

  const diasDeLaLista = diasEntre(vigente.vigenteDesde, hoy)
  const sinCargar = Object.values(borrador).filter((i) => i.precio === 0)

  return (
    <Marco titulo="Precios">
      <p className="mt-1 text-sm text-tinta-2">
        Versión {vigente.version} · {vigente.vigenteDesde}
        {diasDeLaLista > 30 && (
          <span className="font-semibold text-alerta"> · hace {diasDeLaLista} días</span>
        )}
      </p>

      {sinCargar.length > 0 && (
        <p className="mt-2 rounded-lg border border-alerta bg-alerta/5 px-3 py-2 text-sm text-alerta">
          <strong>{sinCargar.length} ítems sin precio cargado.</strong> No es que estén
          desactualizados: nunca tuvieron precio. Un mueble que los use se va a cotizar de menos sin
          que nadie avise.
        </p>
      )}

      <AjusteGeneral
        items={vigente.items}
        hayCambiosSinGuardar={hayCambios}
        alAjustar={(p) => void ajustar(p)}
      />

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

      <Historial versiones={versiones} />
      <Acabados acabados={acabados} items={borrador} />
      <Respaldo alRestaurar={() => revalidador.revalidate()} />

      {/* Espacio para que la barra fija no tape el final. */}
      {hayCambios && <div className="h-24" />}

      {hayCambios && (
        <div
          className="fixed inset-x-0 bottom-0 border-t border-linea bg-white px-4 py-3
                     pb-[calc(0.75rem+env(safe-area-inset-bottom))]"
        >
          <div className="flex items-center gap-3">
            <p className="flex-1 text-sm text-tinta">
              <strong>
                {cambios.length} {cambios.length === 1 ? 'precio cambiado' : 'precios cambiados'}
              </strong>
              <span className="block text-xs text-tinta-2">Todavía no se guardaron</span>
            </p>
            <Boton onClick={() => setDescartando(true)}>Descartar</Boton>
            <Boton tono="principal" onClick={() => void guardar()}>
              Guardar
            </Boton>
          </div>

          {descartando && (
            <Confirmacion
              pregunta={`¿Descartar ${cambios.length} ${cambios.length === 1 ? 'cambio' : 'cambios'}?`}
              tono="peligro"
              textoConfirmar="Descartar"
              alConfirmar={() => {
                setBorrador(structuredClone(vigente.items))
                setDescartando(false)
              }}
              alCancelar={() => setDescartando(false)}
              detalle={
                <ul>
                  {cambios.map((c) => (
                    <li key={c.codigo} className="text-xs">
                      {c.descripcion}: vuelve a{' '}
                      <span className="tabular-nums">${formatearPesos(c.antes ?? 0)}</span>
                    </li>
                  ))}
                </ul>
              }
            />
          )}
        </div>
      )}

      {bloqueo.state === 'blocked' && (
        <div className="fixed inset-x-0 bottom-0 bg-white px-4 pb-[env(safe-area-inset-bottom)]">
          <Confirmacion
            pregunta="Tenés precios sin guardar"
            tono="peligro"
            textoConfirmar="Salir sin guardar"
            alConfirmar={() => bloqueo.proceed()}
            alCancelar={() => bloqueo.reset()}
            detalle={
              <p>
                Si salís ahora se {cambios.length === 1 ? 'pierde' : 'pierden'} {cambios.length}{' '}
                {cambios.length === 1 ? 'cambio' : 'cambios'}.
              </p>
            }
          />
        </div>
      )}
    </Marco>
  )
}
