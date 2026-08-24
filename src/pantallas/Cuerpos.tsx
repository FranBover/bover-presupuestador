import { useParams } from 'react-router-dom'
import { Marco } from '../componentes/Marco'

export function Cuerpos() {
  const { idPresupuesto, idMueble } = useParams()
  return (
    <Marco titulo="Cuerpos">
      <p className="mt-1 text-sm text-tinta-2">
        presupuesto: {idPresupuesto} · mueble: {idMueble}
      </p>
    </Marco>
  )
}
