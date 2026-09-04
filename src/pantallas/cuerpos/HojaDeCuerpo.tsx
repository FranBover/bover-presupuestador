import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Campo } from '../../componentes/Campo'
import type { Acabado, MuebleGuardado } from '../../datos/tipos.ts'
import { puertasDe, type Cuerpo, type TipoCuerpo } from '../../motor/motor.ts'
import { textoDeMedida } from '../../formato.ts'
import { PARAM_CUERPO } from '../../rutas/rutas'
import { Hoja } from '../../superpuestas/Hoja'
import { DosOpciones } from '../../componentes/DosOpciones.tsx'
import { Cantidad } from './campos.tsx'
import {
  avisosDelCuerpo,
  AVISOS_DE_LA_PUERTA,
  bisagrasCorregidas,
  bisagrasPuestas,
  BISAGRAS_POSIBLES,
  camposDeContenido,
  esEsquinero,
  excesoDelRincon,
  medidasDelRinconDe,
  muestraTodosLosCampos,
  PERSONALIZADO,
  PICTOGRAMAS,
  ubicarCuerpo,
  type CampoDeContenido,
  type CampoDeMedida,
  type EleccionDeContenido,
  type MedidaEscrita,
} from './logica.ts'
import { DibujoPersonalizado, Pictograma } from './pictogramas.tsx'
import {
  avisoDelAncho,
  avisoDelCuerpo,
  avisoDelRinconQueSePasa,
  BISAGRAS_DEL_RINCON,
  BORRAR,
  CON_FONDO,
  ETIQUETA_BISAGRAS,
  etiquetaDePictograma,
  ETIQUETA_ANCHO,
  ETIQUETA_DE_CAMPO,
  ETIQUETA_FONDO,
  ETIQUETA_PUERTA_RINCON_1,
  ETIQUETA_PUERTA_RINCON_2,
  ES_EL_RINCON,
  HUECO_VA_VACIO,
  loQueOcupaElRincon,
  NOMBRE_DE_TIPO,
  notaDeBisagras,
  PERSONALIZADO_NOMBRE,
  PERSONALIZADO_QUE,
  POR_QUE_LA_PUERTA_DEL_RINCON,
  PREGUNTA_DE_CAMPO,
  RINCON_NO_SE_BORRA,
  SIN_FONDO,
  TITULO_DE_LA_GRILLA,
  TITULO_DE_LO_DEMAS,
  tituloDeLaHoja,
  UNO_MAS,
  UNO_MENOS,
  volverALaSugerencia,
} from './textos.ts'

/**
 * La hoja de un cuerpo, sobre la pantalla 4. Es la pantalla de contenido de
 * ESPECIFICACION 6.5, y vive adentro de la 4 a proposito.
 *
 * Viaja en `?cuerpo=<id>`, el mecanismo del hito 0: el gesto de volver de iOS la
 * cierra en vez de sacar a Fernando de la pantalla en la que estaba.
 *
 * **No es una pantalla aparte, y esa es la decision de la tarea 3.6.** Fernando
 * esta mirando la barra, toca una seccion, elige que lleva, contesta una
 * pregunta y cierra. El mueble nunca se le va de la vista y el total sigue abajo
 * moviendose. Con una pantalla aparte, cada seccion lo sacaria del dibujo.
 *
 * Adentro, el orden es el de ESPECIFICACION 6.5 y no el del modelo de datos: un
 * pictograma, una pregunta, y todo lo demas abajo, ya resuelto.
 */
export function HojaDeCuerpo({
  mueble,
  acabados,
  escrito,
  alEscribirMedida,
  alElegirContenido,
  alCambiarCantidad,
  alCambiarFondo,
  alCambiarBisagras,
  alBorrar,
}: {
  mueble: MuebleGuardado
  /** El catalogo, para preguntarle al motor que problemas tiene esta seccion. */
  acabados: Acabado[]
  /** Lo que hay TIPEADO en uno de los dos campos, que no siempre es una medida. */
  escrito: MedidaEscrita | null
  alEscribirMedida: (cuerpoId: string, campo: CampoDeMedida, texto: string) => void
  alElegirContenido: (cuerpoId: string, eleccion: EleccionDeContenido) => void
  alCambiarCantidad: (cuerpoId: string, campo: CampoDeContenido, cantidad: number) => void
  alCambiarFondo: (cuerpoId: string, lleva: boolean) => void
  /** `undefined` devuelve el cuerpo a la sugerencia del motor. */
  alCambiarBisagras: (cuerpoId: string, porPuerta: number | undefined) => void
  alBorrar: (cuerpoId: string) => void
}) {
  const [parametros] = useSearchParams()

  // Que seccion pidio cargar a mano. Es estado de la HOJA y no del mueble: un
  // cuerpo con todo en cero sigue siendo de puertas, asi que no hay donde
  // guardarlo en el dato ni hace falta. Lleva el id adentro porque este
  // componente no se desmonta al cerrarse —devuelve null— y sin el id la
  // siguiente seccion que se abriera heredaria el modo de la anterior.
  const [personalizadoDe, personalizar] = useState<string | null>(null)

  const cuerpoId = parametros.get(PARAM_CUERPO)
  if (!cuerpoId) return null

  const ubicado = ubicarCuerpo(mueble, cuerpoId)
  if (!ubicado) return null

  const { cuerpo, indiceTramo } = ubicado
  const esRincon = esEsquinero(cuerpo)
  const avisos = avisosDelCuerpo(mueble, acabados, cuerpo.id)

  /** Lo tipeado en ese campo, o lo guardado cuando no se esta tipeando ahi. */
  const escritoEn = (campo: CampoDeMedida, guardado: number | undefined) =>
    escrito?.cuerpoId === cuerpo.id && escrito.campo === campo
      ? escrito.texto
      : textoDeMedida(guardado ?? null)

  const { pregunta, secundarios } = camposDeContenido(
    cuerpo.tipo,
    muestraTodosLosCampos(cuerpo, personalizadoDe === cuerpo.id),
  )

  return (
    <Hoja
      parametro={PARAM_CUERPO}
      valor={cuerpoId}
      titulo={tituloDeLaHoja(cuerpo.tipo, indiceTramo, mueble.tramos.length)}
      // El total en vivo vive en la barra y no se puede ir: esta es la hoja
      // donde mas cosas mueven el numero, porque cambian las piezas.
      sobreLaBarra
    >
      {(cerrar) => (
        <div className="flex flex-col gap-4 pb-2">
          {esRincon ? (
            <>
              {/* Muestra que es el rincon y no ofrece cambiarlo: convertir una
                  seccion en esquinero es una decision del mueble, no de la
                  seccion, y se toma en la pantalla 3. */}
              <p className="text-sm text-tinta-2">{ES_EL_RINCON}</p>
              <p className="text-sm text-tinta-2">
                {loQueOcupaElRincon(medidasDelRinconDe(mueble, cuerpo, indiceTramo))}
              </p>

              <PuertasDelRincon
                valor1={escritoEn('puertaEsquinero', cuerpo.anchoPuertaEsquinero)}
                valor2={escritoEn('puertaEsquinero2', cuerpo.anchoPuertaEsquinero2)}
                aviso={
                  avisos
                    .filter((codigo) => AVISOS_DE_LA_PUERTA.includes(codigo))
                    .map((codigo) => avisoDelCuerpo(codigo))
                    .find((texto): texto is string => texto !== null) ??
                  avisoDelRinconQueSePasa(excesoDelRincon(mueble))
                }
                alCambiar1={(texto) => alEscribirMedida(cuerpo.id, 'puertaEsquinero', texto)}
                alCambiar2={(texto) => alEscribirMedida(cuerpo.id, 'puertaEsquinero2', texto)}
              />
            </>
          ) : (
            <GrillaDeContenido
              tipo={cuerpo.tipo}
              alElegir={(eleccion) => {
                // Personalizado abre los tres campos; cualquier pictograma los
                // vuelve a cerrar, porque acaba de dejar la seccion completa.
                personalizar(eleccion === PERSONALIZADO ? cuerpo.id : null)
                alElegirContenido(cuerpo.id, eleccion)
              }}
            />
          )}

          {/* La unica pregunta. Grande, arriba, y con la respuesta ya puesta. */}
          {pregunta ? (
            <Cantidad
              destacada
              etiqueta={PREGUNTA_DE_CAMPO[pregunta]}
              mas={UNO_MAS[pregunta]}
              menos={UNO_MENOS[pregunta]}
              valor={cuerpo[pregunta]}
              alCambiar={(cantidad) => alCambiarCantidad(cuerpo.id, pregunta, cantidad)}
            />
          ) : (
            <p className="text-sm text-tinta-2">{HUECO_VA_VACIO}</p>
          )}

          {/* Lo que el motor tiene para decir de esta seccion. Avisa y no
              bloquea, que es la regla de CLAUDE.md: el motor informa y la
              interfaz decide como decirlo. */}
          <Avisos codigos={avisos.filter((codigo) => !AVISOS_DE_LA_PUERTA.includes(codigo))} />

          <LoDemas
            cuerpo={cuerpo}
            esRincon={esRincon}
            altoPuerta={mueble.alto}
            secundarios={secundarios}
            ancho={escritoEn('ancho', cuerpo.ancho)}
            escribiendo={escrito?.cuerpoId === cuerpo.id && escrito.campo === 'ancho'}
            alCambiarAncho={(texto) => alEscribirMedida(cuerpo.id, 'ancho', texto)}
            alCambiarCantidad={(campo, cantidad) => alCambiarCantidad(cuerpo.id, campo, cantidad)}
            alCambiarFondo={(lleva) => alCambiarFondo(cuerpo.id, lleva)}
            alCambiarBisagras={(porPuerta) => alCambiarBisagras(cuerpo.id, porPuerta)}
          />

          <Borrar
            esRincon={esRincon}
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
 * Lo que existe pero no reclama atencion.
 *
 * Nace completo con lo que corresponde al pictograma, y esa es toda la apuesta:
 * si los valores por defecto estan bien elegidos, Fernando no baja nunca hasta
 * aca. Va debajo de una linea y con la letra mas chica para que se lea como lo
 * que es —lo ya resuelto— y no como tres campos mas para llenar.
 */
function LoDemas({
  cuerpo,
  esRincon,
  altoPuerta,
  secundarios,
  ancho,
  escribiendo,
  alCambiarAncho,
  alCambiarCantidad,
  alCambiarFondo,
  alCambiarBisagras,
}: {
  cuerpo: Cuerpo
  esRincon: boolean
  /** El alto del mueble: la puerta va de arriba abajo, asi que es el mismo. */
  altoPuerta: number
  secundarios: CampoDeContenido[]
  ancho: string
  /** Si lo que se ve en el campo es lo tipeado y no el ancho guardado. */
  escribiendo: boolean
  alCambiarAncho: (texto: string) => void
  alCambiarCantidad: (campo: CampoDeContenido, cantidad: number) => void
  alCambiarFondo: (lleva: boolean) => void
  alCambiarBisagras: (porPuerta: number | undefined) => void
}) {
  // El aviso ya no espera a que Fernando escriba. Un ancho guardado que no deja
  // interior es igual de invalido leido que tipeado, y hasta la 3.6 la hoja se
  // abria muda sobre el: avisaba recien a partir de la primera tecla.
  const aviso = escribiendo || cuerpo.ancho > 0 ? avisoDelAncho(ancho) : null

  return (
    <div className="border-t border-linea pt-3">
      <h3 className="text-xs text-tinta-3">{TITULO_DE_LO_DEMAS}</h3>

      <div className="mt-3 flex flex-col gap-3">
        {secundarios.map((campo) => (
          <Cantidad
            key={campo}
            etiqueta={ETIQUETA_DE_CAMPO[campo]}
            mas={UNO_MAS[campo]}
            menos={UNO_MENOS[campo]}
            valor={cuerpo[campo]}
            alCambiar={(cantidad) => alCambiarCantidad(campo, cantidad)}
          />
        ))}

        {/* El rincon no lleva fondo: se amura directo a las dos paredes de la
            esquina, no hay pieza que lo cierre por atras (motor.ts lo ignora
            para este tipo aunque el dato diga otra cosa). Ofrecer el
            selector estaria preguntando algo que no cambia nada. */}
        {!esRincon && (
          <DosOpciones
            etiqueta={ETIQUETA_FONDO}
            opciones={[
              { valor: true, nombre: CON_FONDO },
              { valor: false, nombre: SIN_FONDO },
            ]}
            valor={cuerpo.llevaFondo}
            alElegir={alCambiarFondo}
          />
        )}

        {/* Sin puertas no hay bisagras que contar. `puertasDe` y no
            `cuerpo.puertas` porque el rincon lleva una puerta en cuanto tiene
            ancho de puerta, y esa tambien va con bisagras. El rincon no
            sugiere ni corrige -bisagrasDe fija 4 en total, el herraje de
            plegado- asi que en vez del selector va un texto fijo. */}
        {puertasDe(cuerpo) > 0 &&
          (esRincon ? (
            <p className="text-xs text-tinta-3">{BISAGRAS_DEL_RINCON}</p>
          ) : (
            <Bisagras cuerpo={cuerpo} altoPuerta={altoPuerta} alCambiar={alCambiarBisagras} />
          ))}

        {/* El rincon no tiene ancho editable: lo que ocupa sale del rincon
            ciego y de sus dos puertas, y ya esta dicho arriba de la hoja. */}
        {!esRincon && (
          <Campo
            etiqueta={ETIQUETA_ANCHO}
            valor={ancho}
            alCambiar={alCambiarAncho}
            inputMode="numeric"
            ayuda={aviso ?? undefined}
            ayudaEsAviso
          />
        )}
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

/**
 * Las bisagras por puerta: dos o tres, sugeridas y corregibles.
 *
 * ESPECIFICACION 5.5 en su forma mas literal — "la app SUGIERE y el corrige con
 * un toque"— y el unico lugar del proyecto donde el principio de CLAUDE.md cabe
 * entero en dos botones.
 *
 * La nota no es un adorno: **un numero que se presenta como calculado no se
 * corrige, se acepta.** El umbral de los 100 cm es una suposicion nuestra desde
 * el hito 1, asi que decir que es una sugerencia es lo unico honesto y ademas es
 * lo que le da permiso a Fernando de tocarlo.
 *
 * Volver a la sugerencia no es lo mismo que escribir el numero que la sugerencia
 * da hoy: sin correccion, cambiar el alto del mueble vuelve a mover las bisagras
 * solo.
 */
function Bisagras({
  cuerpo,
  altoPuerta,
  alCambiar,
}: {
  cuerpo: Cuerpo
  altoPuerta: number
  alCambiar: (porPuerta: number | undefined) => void
}) {
  const corregidas = bisagrasCorregidas(cuerpo)

  return (
    <div>
      <DosOpciones
        etiqueta={ETIQUETA_BISAGRAS}
        opciones={BISAGRAS_POSIBLES.map((cantidad) => ({
          valor: cantidad,
          nombre: String(cantidad),
        }))}
        valor={bisagrasPuestas(cuerpo, altoPuerta)}
        alElegir={alCambiar}
      />

      <p className="mt-1 text-xs text-tinta-3">{notaDeBisagras(altoPuerta)}</p>

      {corregidas && (
        <button
          type="button"
          onClick={() => alCambiar(undefined)}
          className="tocable mt-1 text-xs text-tinta-2 underline"
        >
          {volverALaSugerencia(altoPuerta)}
        </button>
      )}
    </div>
  )
}

/**
 * Los anchos de las dos puertas del rincon, y por que se los estamos
 * preguntando.
 *
 * **Son de los números del mueble que la app no puede calcular.** Todo lo
 * demas sale de otra medida: el ancho de un estante sale del ancho del
 * cuerpo, el alto de una puerta sale del alto del mueble. Estos no salen de
 * ninguna, porque parte del frente del rincon queda tapado por el retorno
 * del cuerpo vecino y cuanto queda tapado depende de como se arma la esquina
 * (ESPECIFICACION 5.2). Mision L: son DOS numeros y no uno repartido a la
 * mitad, porque cada hoja tapa el frente de un brazo y los dos brazos pueden
 * no medir lo mismo.
 *
 * La explicacion va ARRIBA de los campos y no abajo: sin ella, un campo vacio
 * se lee como un campo que falta llenar por olvido, y Fernando lo saltearia
 * esperando que la app lo complete sola como completa todo lo demas. Cuando
 * lo saltea la primera, la puerta se cotiza en cero y el mueble sale por
 * menos de lo que cuesta — que es exactamente lo que venia pasando desde la
 * 3.3, sin que nadie lo dijera. La segunda, en cambio, puede quedar vacia sin
 * problema: cae en el ancho de la primera.
 */
function PuertasDelRincon({
  valor1,
  valor2,
  aviso,
  alCambiar1,
  alCambiar2,
}: {
  valor1: string
  valor2: string
  /** Lo que levanta `validarMueble` sobre la primera puerta, ya traducido.
   *  La segunda no tiene aviso propio: sin numero cae en el ancho de la
   *  primera, que es un estado valido y no algo para avisar. */
  aviso: string | null
  alCambiar1: (texto: string) => void
  alCambiar2: (texto: string) => void
}) {
  return (
    <div>
      <p className="mb-2 text-sm text-tinta-2">{POR_QUE_LA_PUERTA_DEL_RINCON}</p>
      <div className="flex flex-col gap-3">
        <Campo
          etiqueta={ETIQUETA_PUERTA_RINCON_1}
          valor={valor1}
          alCambiar={alCambiar1}
          inputMode="numeric"
          ayuda={aviso ?? undefined}
          ayudaEsAviso
        />
        <Campo
          etiqueta={ETIQUETA_PUERTA_RINCON_2}
          valor={valor2}
          alCambiar={alCambiar2}
          inputMode="numeric"
        />
      </div>
    </div>
  )
}

/**
 * Lo que el motor tiene para decir de esta seccion, dicho para Fernando.
 *
 * El caso que importa es la regla que no se negocia: **si un cuerpo tiene
 * cajones, no tiene puertas** (ESPECIFICACION 5.2). Los pictogramas la respetan
 * solos —elegir cajones deja las puertas en cero— asi que el unico camino para
 * romperla es personalizado, cargando las dos cosas a mano.
 *
 * `validarMueble` lo detecta desde el hito 1 con el codigo `cajones_y_puertas`
 * y hasta hoy no lo mostraba nadie. **Avisa y no bloquea**: el motor informa y
 * quien decide que hacer es la interfaz, que es lo que dice `Problema` en
 * dominio.ts y lo que pide el principio de diseno de CLAUDE.md. Fernando puede
 * tener un motivo que nosotros no vemos; lo que no puede es no enterarse.
 *
 * Los tres campos quedan abiertos solos en ese estado —lo decide
 * `muestraTodosLosCampos`— asi que los dos numeros que lo causan estan siempre
 * a la vista debajo del aviso, y no escondidos detras de otro toque.
 */
function Avisos({ codigos }: { codigos: string[] }) {
  const textos = codigos
    .map((codigo) => avisoDelCuerpo(codigo))
    .filter((texto): texto is string => texto !== null)

  if (textos.length === 0) return null

  return (
    <ul className="flex flex-col gap-2">
      {textos.map((texto) => (
        <li
          key={texto}
          className="rounded-xl border border-alerta bg-alerta/5 px-3 py-2 text-sm text-alerta"
        >
          {texto}
        </li>
      ))}
    </ul>
  )
}
