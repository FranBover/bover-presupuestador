import { useParams } from 'react-router-dom'
import { Marco } from '../componentes/Marco'

export function Cliente() {
  const { idPresupuesto } = useParams()
  return (
    <Marco titulo="Cliente">
      <p className="mt-1 text-sm text-tinta-2">presupuesto: {idPresupuesto}</p>
    </Marco>
  )
}
