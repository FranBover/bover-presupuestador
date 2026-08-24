import { useSearchParams } from 'react-router-dom'
import { PARAM_CUERPO } from '../rutas/rutas'

/**
 * 6.5 Contenido del cuerpo. Hoja sobre la pantalla actual, montada cuando
 * aparece ?cuerpo=<idCuerpo>. Se cierra quitando el parametro, que es lo
 * mismo que hace el gesto de volver de iOS.
 */
export function Contenido() {
  const [parametros, ponerParametros] = useSearchParams()
  const idCuerpo = parametros.get(PARAM_CUERPO)
  if (!idCuerpo) return null

  const cerrar = () => {
    const siguiente = new URLSearchParams(parametros)
    siguiente.delete(PARAM_CUERPO)
    ponerParametros(siguiente)
  }

  return (
    <div className="fixed inset-0 z-40 flex items-end bg-tinta/40">
      <section
        className="w-full rounded-t-2xl border-t border-linea bg-papel px-4 pt-4
                   pb-[calc(1rem+env(safe-area-inset-bottom))]"
      >
        <h2 className="text-lg font-semibold text-tinta">Contenido</h2>
        <p className="mt-1 text-sm text-tinta-2">cuerpo: {idCuerpo}</p>
        <button
          type="button"
          onClick={cerrar}
          className="tocable mt-4 w-full rounded-lg bg-verde px-4 text-white"
        >
          Cerrar
        </button>
      </section>
    </div>
  )
}
