import { useParams } from 'react-router-dom'
import { Marco } from '../componentes/Marco'

export function Resumen() {
  const { idPresupuesto } = useParams()
  return (
    <Marco titulo="Resumen">
      <p className="mt-1 text-sm text-tinta-2">presupuesto: {idPresupuesto}</p>
    </Marco>
  )
}
