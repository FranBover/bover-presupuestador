import { useSearchParams } from 'react-router-dom'
import { PARAM_CUERPO } from '../rutas/rutas'
import { Hoja } from './Hoja'

/**
 * 6.5 Contenido del cuerpo. Todavia vacia: se implementa en el hito 3. Lo que
 * ya usa es la Hoja comun, que salio de la tarea 2.4.
 */
export function Contenido() {
  const [parametros] = useSearchParams()
  const idCuerpo = parametros.get(PARAM_CUERPO)
  if (!idCuerpo) return null

  return (
    <Hoja parametro={PARAM_CUERPO} valor={idCuerpo} titulo="Contenido">
      <p className="text-sm text-tinta-2">cuerpo: {idCuerpo}</p>
    </Hoja>
  )
}
