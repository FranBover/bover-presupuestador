import { useState } from 'react'
import { SelloConfianza } from '../../componentes/SelloConfianza'
import { Campo } from '../../componentes/Campo'
import type { Arquetipo, OrientacionEsquina } from '../../datos/tipos.ts'
import {
  ARQUETIPOS,
  esquinaDelFormulario,
  extremosDe,
  laEsquinaEntra,
  presetDe,
  type FormularioMueble,
  type LadoPared,
  type Ubicacion,
} from './logica.ts'
import {
  ANCHO_DESDE_LOS_BRAZOS,
  AYUDA_ANCHO_ESPACIO,
  AYUDA_BRAZOS,
  AYUDA_NOMBRE,
  AYUDA_ORIENTACION_ESQUINA,
  AYUDA_PROFUNDIDAD_BRAZO2,
  avisoDeEsquina,
  avisoDeSalirDeEsquina,
  DESHACER_ESQUINA,
  NO_DESHACER,
  ESQUINERO_CREADO,
  ETIQUETAS,
  explicacionDePreset,
  FALTA_EL_LADO,
  ORIENTACION_ESQUINA,
  resumenDeEsquina,
  resumenDeExtremos,
  selloDePreset,
  UBICACIONES,
} from './textos.ts'

/**
 * El cuerpo del formulario de la pantalla 3 —arquetipo, medidas y ubicación—,
 * separado de `Mueble.tsx` en la Misión 2: `Cuerpos.tsx` lo reabre en una hoja
 * sobre el 3D (`HojaDeMedidas.tsx`) y no puede duplicar esta lógica sin que
 * las dos copias se desincronicen la primera vez que alguien toque una.
 *
 * Queda puramente controlado: recibe el formulario tal como está tipeado y
 * devuelve los cambios por `alCambiar`, sin tocar autoguardado ni base — eso
 * es de cada pantalla que lo usa, porque una lo hace con `useAutoguardado` y
 * la otra con el `store` de Cuerpos.tsx (ver el comentario de `HojaDeMedidas`
 * sobre por qué no comparten una única fuente de guardado).
 *
 * Lo único que sigue siendo dueño de sí mismo es la confirmación para
 * deshacer la esquina: no cambia ningún dato hasta que Fernando confirma, así
 * que no hace falta que la pantalla que lo usa sepa que existe.
 */
export function FormularioDeMedidas({
  estado,
  alCambiar,
  alElegirArquetipo,
  cuerposEnRiesgo,
}: {
  estado: FormularioMueble
  alCambiar: (parcial: Partial<FormularioMueble>) => void
  alElegirArquetipo: (arquetipo: Arquetipo) => void
  /** Cuántos cuerpos del segundo tramo se perderían si se sale de esquina.
   *  Sale del mueble guardado, no del formulario: ver
   *  `cuerposQueSePierdenAlSalirDeEsquina`. */
  cuerposEnRiesgo: number
}) {
  // Que ubicacion esta esperando confirmacion porque deshacer la esquina se
  // llevaria secciones que Fernando cargo. Null cuando no hay nada que
  // preguntar. Es la única parte de este formulario con estado propio: no
  // cambia ningún dato hasta que se confirma, así que no hace falta que la
  // pantalla que lo usa sepa que existe.
  const [ubicacionPendiente, setUbicacionPendiente] = useState<Ubicacion | null>(null)

  /**
   * Elegir donde va el mueble.
   *
   * Salir de esquina DESHACE la esquina: se van el segundo tramo y el cuerpo
   * del rincon. Si en ese segundo tramo Fernando ya cargo secciones, primero
   * se pregunta: la app puede sacar lo que puso ella sola, pero no lo que
   * puso el.
   */
  function elegirUbicacion(ubicacion: Ubicacion) {
    if (ubicacion !== 'esquina' && cuerposEnRiesgo > 0) {
      setUbicacionPendiente(ubicacion)
      return
    }
    confirmarUbicacion(ubicacion)
  }

  function confirmarUbicacion(ubicacion: Ubicacion) {
    setUbicacionPendiente(null)
    // Cambiar de ubicacion olvida el lado: el de la alacena anterior no dice
    // nada de esta.
    alCambiar({ ubicacion, ladoPared: null })
  }

  const preset = estado.arquetipo ? presetDe(estado.arquetipo) : null
  const extremos = extremosDe(estado.ubicacion, estado.ladoPared)

  const enEsquina = estado.ubicacion === 'esquina'
  const esquina = enEsquina ? esquinaDelFormulario(estado) : null
  const avisoEsquina = avisoDeEsquina(esquina)
  const esquinaLista = esquina !== null && laEsquinaEntra(esquina)

  return (
    <div className="flex flex-col gap-4">
      <div>
        <p className="text-sm text-tinta-2">{ETIQUETAS.arquetipo}</p>
        <div
          role="radiogroup"
          aria-label={ETIQUETAS.arquetipo}
          className="mt-2 grid grid-cols-2 gap-2"
        >
          {ARQUETIPOS.map((p) => (
            <TarjetaDeArquetipo
              key={p.arquetipo}
              arquetipo={p.arquetipo}
              nombre={p.nombre}
              medidas={medidasDelPreset(p.alto, p.profundidad)}
              elegido={estado.arquetipo === p.arquetipo}
              alElegir={alElegirArquetipo}
            />
          ))}
        </div>
      </div>

      {/* Todo lo de abajo solo tiene sentido con un mueble elegido. Antes de
          eso el formulario es la grilla y nada mas. */}
      {preset && (
        <>
          {/* El origen de las medidas, a un toque. Dos de los seis presets
              salen de un presupuesto real y los otros de una lectura del
              cuaderno que nadie confirmo. */}
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
            <SelloConfianza
              confianza={preset.confianza}
              texto={selloDePreset(preset.confianza)}
              explicacion={explicacionDePreset(preset.confianza)}
              detalle={preset.origen}
            />
          </div>

          <Campo
            etiqueta={ETIQUETAS.nombre}
            valor={estado.nombre}
            alCambiar={(valor) => alCambiar({ nombre: valor })}
            autoCapitalize="words"
            ayuda={AYUDA_NOMBRE}
          />

          <div className="flex gap-3">
            <div className="flex-1">
              <Campo
                etiqueta={ETIQUETAS.alto}
                valor={estado.alto}
                alCambiar={(valor) => alCambiar({ alto: valor })}
                inputMode="numeric"
              />
            </div>
            <div className="flex-1">
              <Campo
                etiqueta={ETIQUETAS.profundidad}
                valor={estado.profundidad}
                alCambiar={(valor) => alCambiar({ profundidad: valor })}
                inputMode="numeric"
              />
            </div>
          </div>

          {enEsquina ? (
            <p className="text-xs text-tinta-3">{ANCHO_DESDE_LOS_BRAZOS}</p>
          ) : (
            <Campo
              etiqueta={ETIQUETAS.anchoEspacio}
              valor={estado.anchoEspacio}
              alCambiar={(valor) => alCambiar({ anchoEspacio: valor })}
              inputMode="numeric"
              ayuda={AYUDA_ANCHO_ESPACIO}
            />
          )}

          {/* La ubicacion va ULTIMA, como los campos de empresa en la
              pantalla 2: lo que aparece y desaparece —el lado de la pared,
              los dos brazos— tiene que crecer hacia abajo y no empujar lo
              que Fernando esta tocando. */}
          <div>
            <p className="text-sm text-tinta-2">{ETIQUETAS.ubicacion}</p>
            <div
              role="radiogroup"
              aria-label={ETIQUETAS.ubicacion}
              className="mt-1 grid grid-cols-2 gap-2"
            >
              {(Object.keys(UBICACIONES) as Ubicacion[]).map((u) => (
                <BotonDeOpcion
                  key={u}
                  etiqueta={UBICACIONES[u]}
                  elegido={estado.ubicacion === u}
                  alElegir={() => elegirUbicacion(u)}
                />
              ))}
            </div>

            {estado.ubicacion === 'contra_pared' && (
              <div className="mt-3">
                <p className="text-sm text-tinta-2">{ETIQUETAS.ladoPared}</p>
                <div role="radiogroup" aria-label={ETIQUETAS.ladoPared} className="mt-1 flex gap-2">
                  {(['izquierda', 'derecha'] as LadoPared[]).map((lado) => (
                    <BotonDeOpcion
                      key={lado}
                      etiqueta={ETIQUETAS[lado]}
                      elegido={estado.ladoPared === lado}
                      alElegir={() => alCambiar({ ladoPared: lado })}
                    />
                  ))}
                </div>
                {estado.ladoPared === null && (
                  <p className="mt-1 text-xs text-tinta-3">{FALTA_EL_LADO}</p>
                )}
              </div>
            )}

            {/* Los dos brazos, desde el vertice. Van al final de todo: es lo
                que aparece y desaparece, y abajo no hay nada que empujar. */}
            {enEsquina && (
              <div className="mt-3">
                <div className="flex gap-3">
                  <div className="flex-1">
                    <Campo
                      etiqueta={ETIQUETAS.brazoA}
                      valor={estado.brazoA}
                      alCambiar={(valor) => alCambiar({ brazoA: valor })}
                      inputMode="numeric"
                    />
                  </div>
                  <div className="flex-1">
                    <Campo
                      etiqueta={ETIQUETAS.brazoB}
                      valor={estado.brazoB}
                      alCambiar={(valor) => alCambiar({ brazoB: valor })}
                      inputMode="numeric"
                    />
                  </div>
                </div>
                <p className="mt-1 text-xs text-tinta-3">{AYUDA_BRAZOS}</p>

                {/* La profundidad de la pared 2, si es distinta. Un rincon
                    real puede tener un brazo de 60 y otro de 57, y con una
                    sola profundidad por mueble eso no se podia decir. Casi
                    siempre queda vacia. */}
                <div className="mt-3">
                  <Campo
                    etiqueta={ETIQUETAS.profundidadBrazo2}
                    valor={estado.profundidadBrazo2}
                    alCambiar={(valor) => alCambiar({ profundidadBrazo2: valor })}
                    inputMode="numeric"
                    ayuda={AYUDA_PROFUNDIDAD_BRAZO2}
                  />
                </div>

                {/* Hacia donde dobla el rincon, para la vista 3D (hito 5).
                    No mueve ningun numero de aca abajo, asi que va suelta y
                    sin bloquear nada: siempre tiene un valor puesto. */}
                <div className="mt-3">
                  <p className="text-sm text-tinta-2">{ETIQUETAS.orientacionEsquina}</p>
                  <div
                    role="radiogroup"
                    aria-label={ETIQUETAS.orientacionEsquina}
                    className="mt-1 flex gap-2"
                  >
                    {(['izquierda', 'derecha'] as OrientacionEsquina[]).map((orientacion) => (
                      <BotonDeOpcion
                        key={orientacion}
                        etiqueta={ORIENTACION_ESQUINA[orientacion]}
                        elegido={estado.orientacionEsquina === orientacion}
                        alElegir={() => alCambiar({ orientacionEsquina: orientacion })}
                      />
                    ))}
                  </div>
                  <p className="mt-1 text-xs text-tinta-3">{AYUDA_ORIENTACION_ESQUINA}</p>
                </div>

                {avisoEsquina && <p className="mt-2 text-xs text-alerta">{avisoEsquina}</p>}

                {/* Que quedo armado, con los numeros hechos. La app creo dos
                    tramos y un cuerpo que Fernando no puso, asi que se lo
                    muestra: es la unica forma de que vea que se equivoco de
                    brazo. */}
                {esquinaLista && esquina && (
                  <div className="mt-2 space-y-0.5">
                    {resumenDeEsquina(esquina).map((linea) => (
                      <p key={linea} className="text-xs text-tinta-2">
                        {linea}
                      </p>
                    ))}
                    {/* Y que el rincon ya esta puesto, con lo unico que le va
                        a faltar: el ancho de su puerta, que se lo pide la
                        hoja del rincon en la pantalla siguiente. */}
                    <p className="text-xs text-tinta-2">{ESQUINERO_CREADO}</p>
                  </div>
                )}
              </div>
            )}

            {/* Deshacer la esquina se lleva secciones que Fernando cargo, asi
                que se pregunta antes. La app puede sacar lo que puso ella
                sola —el rincon— pero no lo que puso el. */}
            {ubicacionPendiente && (
              <div className="mt-3 rounded-lg border border-alerta bg-alerta/5 p-3">
                <p className="text-sm text-alerta">
                  {avisoDeSalirDeEsquina(cuerposEnRiesgo, ubicacionPendiente)}
                </p>
                <div className="mt-2 flex gap-2">
                  <button
                    type="button"
                    onClick={() => setUbicacionPendiente(null)}
                    className="tocable flex-1 rounded-lg border border-linea bg-white text-base
                               text-tinta"
                  >
                    {NO_DESHACER}
                  </button>
                  <button
                    type="button"
                    onClick={() => confirmarUbicacion(ubicacionPendiente)}
                    className="tocable flex-1 rounded-lg bg-alerta text-base font-medium
                               text-white"
                  >
                    {DESHACER_ESQUINA}
                  </button>
                </div>
              </div>
            )}

            {estado.ubicacion !== null && (
              <p className="mt-2 text-xs text-tinta-2">
                {resumenDeExtremos(extremos.izq, extremos.der)}
              </p>
            )}
          </div>
        </>
      )}
    </div>
  )
}

/** "74 × 56" abajo del nombre, o nada cuando el arquetipo no trae preset. */
function medidasDelPreset(alto: number | null, profundidad: number | null): string | null {
  if (alto === null || profundidad === null) return null
  return `${alto} × ${profundidad}`
}

/** Un boton de un grupo de opciones, con el alto tocable. */
function BotonDeOpcion({
  etiqueta,
  elegido,
  alElegir,
}: {
  etiqueta: string
  elegido: boolean
  alElegir: () => void
}) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={elegido}
      onClick={alElegir}
      className={`tocable h-11 flex-1 rounded-lg border px-2 text-base ${
        elegido ? 'border-verde bg-verde text-white' : 'border-linea bg-white text-tinta'
      }`}
    >
      {etiqueta}
    </button>
  )
}

function TarjetaDeArquetipo({
  arquetipo,
  nombre,
  medidas,
  elegido,
  alElegir,
}: {
  arquetipo: Arquetipo
  nombre: string
  medidas: string | null
  elegido: boolean
  alElegir: (arquetipo: Arquetipo) => void
}) {
  return (
    <button
      type="button"
      role="radio"
      aria-checked={elegido}
      onClick={() => alElegir(arquetipo)}
      className={`tocable min-h-16 flex-col items-start justify-center rounded-xl border px-3 py-2
                  text-left ${
                    elegido
                      ? 'border-verde bg-verde text-white'
                      : 'border-linea bg-white text-tinta'
                  }`}
    >
      <span className="text-base font-medium">{nombre}</span>
      <span className={`text-xs ${elegido ? 'text-white/80' : 'text-tinta-3'}`}>
        {medidas ?? 'Sin medidas'}
      </span>
    </button>
  )
}
