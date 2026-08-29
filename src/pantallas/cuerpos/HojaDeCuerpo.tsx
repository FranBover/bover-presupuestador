import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Campo } from '../../componentes/Campo'
import type { MuebleGuardado } from '../../datos/tipos.ts'
import type { TipoCuerpo } from '../../motor/motor.ts'
import { textoDeMedida } from '../../formato.ts'
import { PARAM_CUERPO } from '../../rutas/rutas'
import { Hoja } from '../../superpuestas/Hoja'
import {
  esEsquinero,
  PERSONALIZADO,
  PICTOGRAMAS,
  ubicarCuerpo,
  type AnchoEscrito,
  type EleccionDeContenido,
} from './logica.ts'
import { DibujoPersonalizado, Pictograma } from './pictogramas.tsx'
import {
  anchoDelRincon,
  avisoDelAncho,
  BORRAR,
  etiquetaDePictograma,
  ETIQUETA_ANCHO,
  NOMBRE_DE_TIPO,
  PERSONALIZADO_NOMBRE,
  PERSONALIZADO_QUE,
  RINCON_NO_SE_BORRA,
  TITULO_DE_LA_GRILLA,
  tituloDeLaHoja,
} from './textos.ts'

/**
 * La hoja de un cuerpo, sobre la pantalla 4.
 *
 * Viaja en `?cuerpo=<id>`, que existe desde el hito 0 y hasta hoy nunca se habia
 * usado para lo que fue creado: el gesto de volver de iOS la cierra en vez de
 * sacar a Fernando de la pantalla en la que estaba.
 *
 * Por ahora tiene dos cosas —el ancho, editable, y borrar— y en la 3.6 crece
 * hasta ser la pantalla de contenido de ESPECIFICACION 6.5.
 *
 * Vive adentro de la pantalla 4 y no arriba en `App`, que es donde estaba el
 * andamiaje del hito 0: lo que edita es el mueble que la pantalla tiene en la
 * mano.
 */
export function HojaDeCuerpo({
  mueble,
  escrito,
  alCambiarAncho,
  alElegirContenido,
  alBorrar,
}: {
  mueble: MuebleGuardado
  /** Lo que hay TIPEADO en el campo, que no siempre es un ancho valido. */
  escrito: AnchoEscrito | null
  alCambiarAncho: (cuerpoId: string, texto: string) => void
  alElegirContenido: (cuerpoId: string, eleccion: EleccionDeContenido) => void
  alBorrar: (cuerpoId: string) => void
}) {
  const [parametros] = useSearchParams()
  const cuerpoId = parametros.get(PARAM_CUERPO)
  if (!cuerpoId) return null

  const ubicado = ubicarCuerpo(mueble, cuerpoId)
  if (!ubicado) return null

  const { cuerpo, indiceTramo } = ubicado

  // El campo muestra lo TIPEADO mientras haya algo tipeado, y el ancho guardado
  // cuando no. Sin esa distincion, borrar el ultimo digito seria imposible: el
  // ancho guardado no cambia con un campo vacio —esa es la regla que salio del
  // defecto de la 3.3— y el campo volveria a llenarse solo en cada tecla.
  const valor = escrito?.cuerpoId === cuerpo.id ? escrito.texto : textoDeMedida(cuerpo.ancho)
  const aviso = escrito?.cuerpoId === cuerpo.id ? avisoDelAncho(escrito.texto) : null

  return (
    <Hoja
      parametro={PARAM_CUERPO}
      valor={cuerpoId}
      titulo={tituloDeLaHoja(cuerpo.tipo, indiceTramo, mueble.tramos.length)}
      // El total en vivo vive en la barra y no se puede ir: esta hoja es donde
      // se escribe el ancho que lo mueve.
      sobreLaBarra
    >
      {(cerrar) => (
        <div className="flex flex-col gap-4 pb-2">
          {esEsquinero(cuerpo) ? (
            <p className="text-sm text-tinta-2">{anchoDelRincon(mueble.profundidad)}</p>
          ) : (
            <>
              <GrillaDeContenido
                tipo={cuerpo.tipo}
                alElegir={(eleccion) => alElegirContenido(cuerpo.id, eleccion)}
              />

              <Campo
                etiqueta={ETIQUETA_ANCHO}
                valor={valor}
                alCambiar={(texto) => alCambiarAncho(cuerpo.id, texto)}
                inputMode="numeric"
                ayuda={aviso ?? undefined}
                ayudaEsAviso
              />
            </>
          )}

          <Borrar
            esRincon={esEsquinero(cuerpo)}
            alBorrar={() => {
              alBorrar(cuerpo.id)
              cerrar()
            }}
          />
        </div>
      )}
    </Hoja>
  )
}

/**
 * La grilla de contenido, ESPECIFICACION 6.5.
 *
 * Elegir un pictograma llena la seccion entera con los valores por defecto del
 * motor y el total se mueve solo. Es el gesto mas rapido de la pantalla y por
 * eso va arriba de todo: un toque deja la seccion cargada.
 *
 * **Lo que la grilla marca es siempre el TIPO del cuerpo**, incluso justo
 * despues de tocar "Personalizado". No es un descuido: personalizado no es un
 * tipo —ESPECIFICACION 6.5 es explicita, `TipoCuerpo` tiene seis valores y no
 * siete— es la accion de poner todo en cero. Un cuerpo con todo en cero sigue
 * siendo de puertas, y marcar otra cosa seria decir algo que el dato no dice.
 * Por eso ademas ese boton se ve distinto de los cinco: punteado, sin estado
 * elegido, como el dibujo de una seccion que todavia no tiene nada.
 */
function GrillaDeContenido({
  tipo,
  alElegir,
}: {
  tipo: TipoCuerpo
  alElegir: (eleccion: EleccionDeContenido) => void
}) {
  return (
    <div>
      <h3 className="text-sm text-tinta-2">{TITULO_DE_LA_GRILLA}</h3>

      <div className="mt-2 grid grid-cols-3 gap-2">
        {PICTOGRAMAS.map((candidato) => {
          const elegido = candidato === tipo
          return (
            <button
              key={candidato}
              type="button"
              aria-pressed={elegido}
              aria-label={etiquetaDePictograma(candidato)}
              onClick={() => alElegir(candidato)}
              className={`flex min-h-24 flex-col items-center justify-center gap-1 rounded-xl
                          border p-2 ${
                            elegido
                              ? 'border-verde bg-verde/5 text-verde'
                              : 'border-linea bg-white text-tinta-2'
                          }`}
            >
              <Pictograma tipo={candidato} />
              <span className="text-center text-xs font-medium text-tinta">
                {NOMBRE_DE_TIPO[candidato]}
              </span>
            </button>
          )
        })}

        <button
          type="button"
          aria-label={`${PERSONALIZADO_NOMBRE}: ${PERSONALIZADO_QUE}`}
          onClick={() => alElegir(PERSONALIZADO)}
          className="flex min-h-24 flex-col items-center justify-center gap-1 rounded-xl
                     border border-dashed border-linea bg-white p-2 text-tinta-3"
        >
          <DibujoPersonalizado />
          <span className="text-center text-xs font-medium text-tinta-2">
            {PERSONALIZADO_NOMBRE}
          </span>
        </button>
      </div>
    </div>
  )
}

/**
 * Borrar, y lo que pasa cuando el cuerpo es el del rincon.
 *
 * El boton esta igual: se le dice que no se puede cuando lo intenta, no se le
 * esconde la opcion. Un boton que no esta no explica nada, y Fernando se
 * quedaria buscandolo.
 */
function Borrar({ esRincon, alBorrar }: { esRincon: boolean; alBorrar: () => void }) {
  const [avisado, avisar] = useState(false)

  return (
    <div>
      <button
        type="button"
        onClick={() => (esRincon ? avisar(true) : alBorrar())}
        className="tocable w-full rounded-xl border border-alerta bg-white text-base
                   font-medium text-alerta"
      >
        {BORRAR}
      </button>
      {esRincon && avisado && <p className="mt-2 text-xs text-alerta">{RINCON_NO_SE_BORRA}</p>}
    </div>
  )
}
