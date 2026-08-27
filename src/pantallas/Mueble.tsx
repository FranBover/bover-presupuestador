import { useParams } from 'react-router-dom'
import { Marco } from '../componentes/Marco'

export function Mueble() {
  const { idPresupuesto, idMueble } = useParams()
  return (
    <Marco titulo="Mueble">
      <p className="mt-1 text-sm text-tinta-2">
        presupuesto: {idPresupuesto} · mueble: {idMueble ?? 'nuevo'}
      </p>
    </Marco>
  )
}
