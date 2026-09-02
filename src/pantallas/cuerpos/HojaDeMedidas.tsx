import { useState } from 'react'
import { nuevoId } from '../../datos/db.ts'
import type { MuebleGuardado } from '../../datos/tipos.ts'
import { FormularioDeMedidas } from '../mueble/FormularioDeMedidas.tsx'
import {
  aplicarPreset,
  cuerposQueSePierdenAlSalirDeEsquina,
  formularioDe,
  muebleDelFormulario,
  type FormularioMueble,
} from '../mueble/logica.ts'
import { HOJA_MEDIDAS, PARAM_HOJA } from '../../rutas/rutas'
import { Hoja } from '../../superpuestas/Hoja'
import { TITULO_HOJA_MEDIDAS } from './textos.ts'

/**
 * La hoja de medidas y ubicación, sobre la pantalla 4. Misión 3: el mismo
 * formulario de la pantalla 3 —`FormularioDeMedidas`, compartido con
 * `Mueble.tsx`— reabierto acá para no mandar a Fernando a otra pantalla a
 * corregir un alto.
 *
 * **No hay un segundo autoguardado.** La pantalla 3 tiene el suyo porque
 * puede estar creando un mueble que todavía no existe en la base; acá el
 * mueble ya existe y Cuerpos.tsx ya lo guarda solo en cuanto `estado.mueble`
 * cambia (mismo `store` que mueve el total y el 3D). Un segundo guardado
 * independiente, escribiendo el mismo mueble por su cuenta, es la forma más
 * corta de perder una escritura de la otra punta.
 *
 * Por eso el estado tipeado —`FormularioMueble`, con "8" a mitad de camino a
 * "80"— vive ACÁ y no en `Cuerpos.tsx`: nada de afuera necesita tocarlo, a
 * diferencia de `medidaEscrita`, que otros manejadores de esa pantalla sí
 * necesitan limpiar (por ejemplo al borrar un cuerpo). Y sobrevive a cerrar y
 * volver a abrir la hoja porque este componente no se desmonta nunca: lo
 * monta `Cuerpos.tsx` sin condición, igual que `HojaDeCuerpo`, y es la propia
 * `Hoja` la que decide si se ve o no según la URL.
 */
export function HojaDeMedidas({
  mueble,
  alCambiarMueble,
}: {
  mueble: MuebleGuardado
  alCambiarMueble: (mueble: MuebleGuardado) => void
}) {
  const [estado, setEstado] = useState<FormularioMueble>(() => formularioDe(mueble))

  function alCambiar(parcial: Partial<FormularioMueble>) {
    const siguiente = { ...estado, ...parcial }
    setEstado(siguiente)
    alCambiarMueble(muebleDelFormulario(mueble, siguiente, nuevoId))
  }

  return (
    <Hoja parametro={PARAM_HOJA} valor={HOJA_MEDIDAS} titulo={TITULO_HOJA_MEDIDAS} sobreLaBarra>
      <FormularioDeMedidas
        estado={estado}
        alCambiar={alCambiar}
        alElegirArquetipo={(arquetipo) => alCambiar(aplicarPreset(estado, arquetipo))}
        cuerposEnRiesgo={cuerposQueSePierdenAlSalirDeEsquina(mueble)}
      />
    </Hoja>
  )
}
