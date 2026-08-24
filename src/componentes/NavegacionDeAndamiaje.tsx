// ANDAMIAJE DEL HITO 0 — SE BORRA EN EL HITO 3.
//
// Este archivo existe para poder recorrer las siete rutas y abrir las dos
// superpuestas con el dedo, en el telefono, sin ninguna pantalla implementada.
// Cuando llegue el flujo de carga real, se borra este archivo entero y se
// saca la linea que lo renderiza en Marco.tsx. Nada mas depende de el.

import { Link, useSearchParams } from 'react-router-dom'
import { PARAM_CUERPO, PARAM_VISTA, VISTA_3D, rutas } from '../rutas/rutas'
import { usarPresupuestoEnCurso } from '../estado/presupuestoEnCurso'

const P = 'demo'
const M = 'm1'
const C = 'c1'

const destinos = [
  { texto: 'Inicio', a: rutas.inicio() },
  { texto: 'Cliente', a: rutas.cliente(P) },
  { texto: 'Mueble', a: rutas.mueble(P, M) },
  { texto: 'Cuerpos', a: rutas.cuerpos(P, M) },
  { texto: 'Terminaciones', a: rutas.terminaciones(P, M) },
  { texto: 'Resumen', a: rutas.resumen(P) },
  { texto: 'Precios', a: rutas.precios() },
]

export function NavegacionDeAndamiaje() {
  const [parametros, ponerParametros] = useSearchParams()
  const modoCliente = usarPresupuestoEnCurso((e) => e.modoCliente)
  const alternarModoCliente = usarPresupuestoEnCurso((e) => e.alternarModoCliente)

  const abrir = (clave: string, valor: string) => {
    const siguiente = new URLSearchParams(parametros)
    siguiente.set(clave, valor)
    ponerParametros(siguiente)
  }

  return (
    <nav className="mt-8 border-t border-linea pt-4">
      <p className="mb-2 text-xs text-tinta-3">Andamiaje del hito 0 · se borra en el hito 3</p>

      <ul className="flex flex-wrap gap-2">
        {destinos.map((destino) => (
          <li key={destino.a}>
            <Link
              to={destino.a}
              className="tocable rounded-lg border border-linea bg-white px-3 text-sm text-tinta"
            >
              {destino.texto}
            </Link>
          </li>
        ))}
      </ul>

      <div className="mt-2 flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => abrir(PARAM_CUERPO, C)}
          className="tocable rounded-lg bg-verde px-3 text-sm text-white"
        >
          Abrir contenido
        </button>
        <button
          type="button"
          onClick={() => abrir(PARAM_VISTA, VISTA_3D)}
          className="tocable rounded-lg bg-verde px-3 text-sm text-white"
        >
          Abrir vista 3D
        </button>
        <button
          type="button"
          onClick={alternarModoCliente}
          className="tocable rounded-lg border border-linea px-3 text-sm text-tinta-2"
        >
          Modo cliente: {modoCliente ? 'si' : 'no'}
        </button>
      </div>
    </nav>
  )
}
