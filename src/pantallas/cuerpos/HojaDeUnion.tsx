import { useSearchParams } from 'react-router-dom'
import type { MuebleGuardado } from '../../datos/tipos.ts'
import type { Union } from '../../motor/motor.ts'
import { PARAM_UNION } from '../../rutas/rutas'
import { HojaDeOpciones } from './HojaDeOpciones.tsx'
import {
  claveDeUnion,
  conUnion,
  GASTO_DE_UNION,
  leerUnion,
  opcionesConPrecio,
  UNIONES,
} from './logica.ts'
import type { Cotizador } from './logica.ts'
import { encabezadoDeUnion, ESTADO_DE_UNION, pieDeLaUnion, TITULO_HOJA_UNION } from './textos.ts'

/**
 * La hoja del panel del medio.
 *
 * ESPECIFICACION 6.4: tocar la línea entre dos cuerpos abre una hoja con las dos
 * opciones. Lo que la 3.5 le agrega es **el precio de cada una**.
 *
 * Compartir un panel ahorra un panel entero y hace que el tramo ocupe 1,8 cm
 * menos de pared. Las dos son consecuencias reales y las dos le importan a
 * Fernando; la que no puede saber la app es si esas dos secciones tienen que ser
 * dos cajas independientes, porque eso es carpintería.
 */
export function HojaDeUnion({
  mueble,
  cotizar,
  alElegir,
}: {
  mueble: MuebleGuardado
  cotizar: Cotizador
  alElegir: (indiceTramo: number, indiceUnion: number, union: Union) => void
}) {
  const [parametros] = useSearchParams()
  const abierta = leerUnion(parametros.get(PARAM_UNION), mueble)
  if (!abierta) return null

  const { indiceTramo, indiceUnion } = abierta
  const actual = mueble.tramos[indiceTramo].uniones[indiceUnion]

  const opciones = opcionesConPrecio(
    UNIONES,
    actual,
    (union) => conUnion(mueble, indiceTramo, indiceUnion, union),
    cotizar,
    GASTO_DE_UNION,
  )

  return (
    <HojaDeOpciones
      parametro={PARAM_UNION}
      valor={claveDeUnion(indiceTramo, indiceUnion)}
      titulo={TITULO_HOJA_UNION}
      encabezado={encabezadoDeUnion(indiceUnion)}
      opciones={opciones}
      nombreDe={(union) => ESTADO_DE_UNION[union].nombre}
      explicacionDe={(union) => ESTADO_DE_UNION[union].que}
      pie={pieDeLaUnion(opciones)}
      alElegir={(union) => alElegir(indiceTramo, indiceUnion, union)}
    />
  )
}
