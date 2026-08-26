import { useRef, useState } from 'react'
import { db } from '../../datos/db.ts'
import {
  exportarRespaldo,
  exportarRespaldoComoTexto,
  leerRespaldo,
  nombreArchivoRespaldo,
  restaurarReemplazando,
  type Respaldo as ArchivoRespaldo,
} from '../../datos/respaldo.ts'
import { Boton, Seccion, Tarjeta } from './piezas.tsx'
import type { Confirmando } from './BarraDePrecios.tsx'
import { mensajeDeRestauracion } from './textos.ts'

/**
 * ESPECIFICACION 7.2 lo pide desde el dia uno: iOS puede purgar el
 * almacenamiento de sitios poco usados. Las funciones son de la tarea 2.1; aca
 * van los botones.
 */
export function Respaldo({
  alRestaurar,
  alPedirConfirmacion,
}: {
  alRestaurar: () => void
  alPedirConfirmacion: (c: Confirmando) => void
}) {
  const [mensaje, setMensaje] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const entrada = useRef<HTMLInputElement>(null)

  async function exportar() {
    setError(null)
    setMensaje(null)
    try {
      const respaldo = await exportarRespaldo(db)
      const texto = exportarRespaldoComoTexto(respaldo)
      const nombre = nombreArchivoRespaldo(respaldo)
      const archivo = new File([texto], nombre, { type: 'application/json' })

      // navigator.share es el camino que funciona en iOS, el mismo que va a
      // usar el PDF en el hito 4 (ESPECIFICACION 7.4). La descarga comun queda
      // de alternativa para escritorio.
      if (navigator.canShare?.({ files: [archivo] })) {
        await navigator.share({ files: [archivo], title: nombre })
        setMensaje('Respaldo compartido.')
        return
      }

      const url = URL.createObjectURL(archivo)
      const enlace = document.createElement('a')
      enlace.href = url
      enlace.download = nombre
      enlace.click()
      URL.revokeObjectURL(url)
      setMensaje(`Se descargó ${nombre}.`)
    } catch (e) {
      // Cancelar la hoja de compartir tira AbortError y no es un error real.
      if (e instanceof DOMException && e.name === 'AbortError') return
      setError(e instanceof Error ? e.message : 'No se pudo exportar.')
    }
  }

  async function elegirArchivo(archivo: File) {
    setError(null)
    setMensaje(null)
    try {
      const respaldo = leerRespaldo(await archivo.text())
      // La confirmacion se muestra en la barra, como todas las demas, en vez de
      // aparecer al pie de esta seccion.
      alPedirConfirmacion({
        mensaje: mensajeDeRestauracion(respaldo),
        tono: 'peligro',
        alConfirmar: () => void restaurar(respaldo),
      })
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudo leer el archivo.')
    }
  }

  async function restaurar(respaldo: ArchivoRespaldo) {
    try {
      await restaurarReemplazando(db, respaldo)
      setMensaje('Se restauró el respaldo.')
      alRestaurar()
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudo restaurar.')
    }
  }

  return (
    <Seccion titulo="Respaldo">
      <Tarjeta>
        <div className="p-3">
          <p className="text-sm text-tinta-2">
            El teléfono puede borrar los datos de una app que no se usa por semanas. Guardá un
            respaldo cada tanto.
          </p>

          <div className="mt-3 flex flex-wrap gap-2">
            <Boton tono="principal" onClick={() => void exportar()}>
              Exportar todo
            </Boton>
            <Boton onClick={() => entrada.current?.click()}>Restaurar…</Boton>
            <input
              ref={entrada}
              type="file"
              accept="application/json,.json"
              className="hidden"
              onChange={(e) => {
                const archivo = e.target.files?.[0]
                if (archivo) void elegirArchivo(archivo)
                e.target.value = ''
              }}
            />
          </div>

          {mensaje && <p className="mt-2 text-sm text-verde">{mensaje}</p>}
          {error && <p className="mt-2 text-sm text-alerta">{error}</p>}
        </div>
      </Tarjeta>
    </Seccion>
  )
}
