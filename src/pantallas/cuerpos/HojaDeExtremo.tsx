import { useSearchParams } from 'react-router-dom'
import type { MuebleGuardado } from '../../datos/tipos.ts'
import type { Extremo } from '../../motor/motor.ts'
import { PARAM_EXTREMO } from '../../rutas/rutas'
import { HojaDeOpciones } from './HojaDeOpciones.tsx'
import {
  claveDeExtremo,
  conExtremo,
  EXTREMOS,
  leerExtremo,
  opcionesConPrecio,
  type Cotizador,
  type LadoDelTramo,
} from './logica.ts'
import {
  encabezadoDeExtremo,
  ESTADO_DE_EXTREMO,
  EXTERIOR_BLANCO,
  notaDeIgualPrecio,
  TITULO_HOJA_EXTREMO,
} from './textos.ts'

/**
 * La hoja de la punta del mueble, con los tres estados y sus tres precios.
 *
 * ESPECIFICACION 5.3 dice que la distincion entre visible y oculto "es lo que le
 * permite al cliente abaratar el mueble sin perder el aspecto". Eso es imposible
 * de aprovechar si no se ve cuanto se ahorra, y hasta la 3.5 no se veia en
 * ningun lado.
 *
 * `sin_lateral` es el tercero y el mas barato de los tres: no genera pieza. No
 * es el valor por defecto de ninguna ubicacion —la pantalla 3 nunca lo pone— y
 * este es el unico lugar donde se elige.
 */
export function HojaDeExtremo({
  mueble,
  exteriorRevestido,
  cotizar,
  alElegir,
}: {
  mueble: MuebleGuardado
  /** Con el exterior blanco, a la vista y contra la pared son la misma placa. */
  exteriorRevestido: boolean
  cotizar: Cotizador
  alElegir: (indiceTramo: number, lado: LadoDelTramo, estado: Extremo) => void
}) {
  const [parametros] = useSearchParams()
  const abierto = leerExtremo(parametros.get(PARAM_EXTREMO), mueble)
  if (!abierto) return null

  const { indiceTramo, lado } = abierto
  const tramo = mueble.tramos[indiceTramo]
  const actual = lado === 'izq' ? tramo.extremoIzq : tramo.extremoDer

  const opciones = opcionesConPrecio(
    EXTREMOS,
    actual,
    (estado) => conExtremo(mueble, indiceTramo, lado, estado),
    cotizar,
  )

  return (
    <HojaDeOpciones
      parametro={PARAM_EXTREMO}
      valor={claveDeExtremo(indiceTramo, lado)}
      titulo={TITULO_HOJA_EXTREMO}
      encabezado={encabezadoDeExtremo(lado)}
      opciones={opciones}
      nombreDe={(estado) => ESTADO_DE_EXTREMO[estado].nombre}
      explicacionDe={(estado) => ESTADO_DE_EXTREMO[estado].que}
      nota={exteriorRevestido ? notaDeIgualPrecio(opciones) : EXTERIOR_BLANCO}
      alElegir={(estado) => alElegir(indiceTramo, lado, estado)}
    />
  )
}
