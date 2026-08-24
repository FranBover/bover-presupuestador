import { useSearchParams } from 'react-router-dom'
import { PARAM_VISTA, VISTA_3D } from '../rutas/rutas'

/**
 * 6.7 Vista previa 3D. Pantalla completa, montada cuando aparece ?vista=3d.
 * Three.js llega en el hito 5, con carga diferida y render bajo demanda.
 */
export function Vista3D() {
  const [parametros, ponerParametros] = useSearchParams()
  if (parametros.get(PARAM_VISTA) !== VISTA_3D) return null

  const cerrar = () => {
    const siguiente = new URLSearchParams(parametros)
    siguiente.delete(PARAM_VISTA)
    ponerParametros(siguiente)
  }

  return (
    <div
      className="fixed inset-0 z-50 bg-papel px-4 pt-[calc(1rem+env(safe-area-inset-top))]
                 pb-[calc(1rem+env(safe-area-inset-bottom))]"
    >
      <h2 className="text-lg font-semibold text-tinta">Vista 3D</h2>
      <p className="mt-1 text-sm text-tinta-2">Llega en el hito 5.</p>
      <button
        type="button"
        onClick={cerrar}
        className="tocable mt-4 rounded-lg bg-verde px-4 text-white"
      >
        Cerrar
      </button>
    </div>
  )
}
