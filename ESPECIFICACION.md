# Presupuestador de muebles a medida — Especificación

Bover Maderas · Fernando · versión 1.0 · agosto 2026

---

## 1. Problema

Fernando fabrica muebles de MDF a medida. Cuando un cliente pide un presupuesto, él viaja a la casa, mide el espacio, dibuja el mueble a mano en un cuaderno, vuelve al local y calcula todo manualmente: cantidad de placas, herrajes, precios. Después arma un PDF y lo manda por WhatsApp.

Presupuestar es gratis y le lleva horas. Hace más de tres por semana.

El cuello de botella real no es la cuenta en sí, sino **el hueco entre la visita y el envío**. Si el presupuesto sale en la casa del cliente, no solo ahorra tiempo: cierra la venta en el momento, mientras el cliente todavía está entusiasmado.

## 2. Objetivo

Una aplicación web instalable en el celular que le permita cargar el mueble mientras está en la casa del cliente, sin señal, y salir de ahí con el PDF ya enviado.

### Entra en el alcance

- Motor de cálculo (despiece, plan de corte, herrajes, precios)
- Carga guiada del mueble desde el celular
- Vista previa 3D del mueble
- Generación del PDF y envío por WhatsApp
- Administración de la lista de precios
- Funcionamiento sin conexión

### Queda fuera por ahora

- Agenda de citas y automatización de turnos
- Bot de WhatsApp
- Seguimiento de clientes o CRM
- Backend con sincronización (fase 2)
- Items que no sean muebles (mosquiteras, persianas, reparaciones)

## 3. Glosario

Estos términos tienen significado preciso y se usan igual en el código, en la interfaz y en este documento.

| Término | Definición |
|---|---|
| **Presupuesto** | Documento entregable. Pertenece a un cliente y contiene uno o más muebles. |
| **Mueble** | Unidad que se fabrica e instala. Tiene un alto y una profundidad únicos. |
| **Tramo** | Recorrido continuo de cuerpos con la misma profundidad. Un mueble en L tiene dos. |
| **Cuerpo** | Unidad de cálculo. Contenido homogéneo: o cajones, o puertas con estantes, nunca ambos. |
| **Unión** | Encuentro entre dos cuerpos contiguos. Resuelve con uno o dos paneles. |
| **Extremo** | Punta izquierda o derecha de un tramo. Tres estados posibles. |
| **Pieza** | Rectángulo de placa a cortar. Tiene posición 3D y medidas de corte derivadas. |

Nota sobre vocabulario: Fernando llama "módulo" a lo que acá es un mueble o un grupo de cuerpos. Sus PDF dicen *"mueble bajomesada en dos módulos"*. La interfaz no le pide que piense en esta taxonomía — él agrega cuerpos a lo largo de una pared y marca dónde hay un corte.

## 4. Modelo de datos

### 4.1 Jerarquía

```
Cliente
  └── Presupuesto  (guarda id de lista de precios + snapshot del cálculo)
        └── Mueble  (alto, profundidad, terminaciones)
              └── Tramo  (uniones[], extremoIzq, extremoDer)
                    └── Cuerpo  (ancho, tipo, contenido)
                          └── Pieza  (generada, no se persiste)
```

### 4.2 Entidades

```ts
interface Cliente {
  id: string
  nombre: string              // único campo obligatorio
  telefono?: string           // clave para enviar por WhatsApp
  direccion?: string
  tipo: 'particular' | 'empresa'
  razonSocial?: string        // solo empresa
  cuit?: string               // solo empresa
  creadoEn: string
}

interface Presupuesto {
  id: string
  clienteId: string
  fecha: string
  estado: 'borrador' | 'enviado' | 'aceptado' | 'rechazado'
  listaPreciosId: string      // congelado al emitir
  muebles: Mueble[]
  diasEntrega: number
  diasValidez: number
  notas?: string
  snapshot?: SnapshotCalculo  // congelado al generar el PDF
  version: number
}

interface Mueble {
  id: string
  nombre: string
  arquetipo: 'placard' | 'bajo_mesada' | 'alacena' | 'comoda' | 'cajonera' | 'estanteria'
  alto: number                // cm
  profundidad: number         // cm
  tramos: Tramo[]
  // terminaciones
  acabadoInterior: string     // código de acabado
  acabadoExterior: string
  cierreSuavePuertas: boolean
  cierreSuaveCajones: boolean
  llevaManijas: boolean
  tipoManija?: string
  llevaZocalo: boolean
  alturaZocalo?: number
  multiplicadorManoObra: number   // por defecto 2.5, editable
}

interface Tramo {
  anchoEspacio: number        // ancho de la pared disponible para ESTE tramo
  cuerpos: Cuerpo[]
  uniones: ('doble' | 'compartida')[]   // largo = cuerpos.length - 1
  extremoIzq: 'visible' | 'oculto' | 'sin_lateral'
  extremoDer: 'visible' | 'oculto' | 'sin_lateral'
}

interface Cuerpo {
  id: string
  tipo: 'puertas' | 'cajones' | 'estanteria' | 'bajo_pileta' | 'hueco' | 'esquinero'
  ancho: number               // exterior, incluye un panel de cada lado
  estantes: number
  cajones: number
  puertas: number
  llevaFondo: boolean
  llevaPiso: boolean
  llevaTecho: boolean
  anchoPuertaEsquinero?: number   // solo esquinero, lo escribe Fernando
  bisagrasPorPuerta?: number      // override de la sugerencia
}

interface Pieza {
  tipo: 'lateral' | 'piso' | 'techo' | 'estante' | 'frente_puerta' | 'frente_cajon' | 'fondo'
  cuerpoId: string
  material: 'blanca' | 'revestida' | 'fondo'
  visible: boolean
  caja: { x, y, z, w, h, d }  // cm, sistema del mueble
  espesorEje: 'x' | 'y' | 'z'
  vetaVertical: boolean
}
```

**`anchoEspacio` es del tramo y no del mueble.** Estaba en `Mueble` y estaba
mal: un mueble en esquina tiene dos paredes, con dos anchos distintos, y la
pantalla 4 muestra cuánto se ocupó del ancho disponible y cuánto falta, que es
una cuenta por tramo. Con un solo ancho por mueble, el contador de la pantalla 4
no se puede escribir para la cocina en L, que es el caso más común del cuaderno.
Se corrigió en la tarea 3.3.

En el código el campo vive en `TramoGuardado` (`src/datos/tipos.ts`) y no en el
`Tramo` del motor: el motor nunca lee el ancho de la pared —calcula el ocupado y
nada más— y meterle un dato que no usa sería empezar a mezclar la aplicación
adentro del motor. Es el mismo puente que separa `Mueble` de `MuebleGuardado`,
descripto en `DECISIONES-TECNICAS.md` §5.

### 4.3 Sistema de coordenadas

- `x` — ancho, crece hacia la derecha, 0 en el extremo izquierdo del tramo
- `y` — alto, crece hacia arriba, 0 en el piso
- `z` — profundidad, 0 al fondo, `profundidad` al frente

Las puertas y frentes de cajón van **superpuestos**: se ubican en `z = profundidad`, tapando el canto de los laterales.

### 4.4 Lista de precios

```ts
interface ListaPrecios {
  id: string
  vigenteDesde: string
  items: Record<string, ItemPrecio>
}

interface ItemPrecio {
  codigo: string
  descripcion: string
  unidad: string
  precio: number
  actualizadoEn: string
  confianza: 'confirmado' | 'inferido' | 'pendiente'
  origen: string              // de dónde salió el número
}
```

Cada edición crea una **versión nueva**. Los presupuestos guardan qué versión usaron, para poder reproducirlos meses después.

### 4.5 Catálogo de acabados

```ts
interface Acabado {
  id: string
  nombre: string              // 'Roble dakar'
  colorHex: string            // para el render 3D
  texturaUrl?: string
  codigoPrecio: string        // apunta a un item de la lista
  esBlanco: boolean           // si es true, la veta no importa
}
```

---

## 5. Reglas de negocio

### 5.1 Constantes

| Constante | Valor | Nota |
|---|---|---|
| Espesor de placa | 1,8 cm | |
| Espesor de fondo | 0,4 cm | placa de 3mm más tolerancia |
| Placa | 183 × 275 cm | veta a lo largo de los 275 |
| Kerf de sierra | 0,4 cm | se suma a cada pieza al planificar el corte |

### 5.2 Geometría

**Estantes, pisos y techos van entre los laterales.** Miden `ancho − 2 × espesor`, o sea `ancho − 3,6`.

**Los laterales pertenecen a la unión, no al cuerpo.** Fernando arma cajas independientes, así que el valor por defecto es dos paneles por unión, con la opción de compartir uno.

```
laterales = extremos_con_panel + Σ(unión: 1 si compartida, 2 si doble)
```

Cuando una unión es compartida, el tramo ocupa 1,8 cm menos de pared:

```
anchoOcupado = Σ ancho_útil_cuerpo − 1,8 × uniones_compartidas
```

El **ancho útil** es el ancho cargado, salvo en el esquinero, donde es la
profundidad. Sumar el ancho cargado hacía que el contador de la pantalla 4
no coincidiera con lo que ocupan las piezas en cuanto había un esquinero.

**Los extremos tienen tres estados.** Visible usa placa revestida, oculto usa placa blanca, y sin lateral no genera pieza (el mueble va contra la pared y resuelve con el fondo).

**La profundidad es constante dentro de un tramo.** Si cambia, es otro tramo o directamente otro mueble. Por eso un bajo mesada de 56 y una alacena de 35 en la misma pared son dos muebles.

**Cuerpo esquinero.** Es **un solo módulo en L**, como el que Fernando arma en el taller: el **rincón ciego** del vértice más un **brazo sobre cada pared**, del ancho de la hoja de la puerta de esa pared. El rincón ciego no es un cuadrado de `profundidad × profundidad`: mide la profundidad de la **otra** pared sobre cada una —es lo que los muebles de enfrente tapan—, así que con dos paredes de distinta profundidad es un rectángulo. Lo que el rincón ocupa sobre cada pared, medido desde el vértice, es

```
pared1 = profundidadPared2 + puerta1
pared2 = profundidadPared1 + puerta2
```

y sale de un solo lugar, `medidasDelRincon` en `motor.ts`. De ahí leen el despiece, el contador de la pantalla 4 y la vista 3D.

Las piezas: **dos laterales**, uno en la punta de cada brazo y ninguno en el vértice, donde la L sigue. **Piso, techo y estantes en dos rectángulos** que forman la L, entre los laterales como cualquier otro cuerpo, con el retranqueo de 2 cm en los dos frentes para los estantes. En un bajo mesada, **cuatro fajas** de canto bordeando la L, dos contra las paredes y dos por el frente encontrándose en el vértice de adentro. **Sin fondo**: se amura a las dos paredes. Y el frente es una **puerta plegable de dos hojas** que se encuentran en el vértice de adentro a 90°: la hoja 1 va en el plano del frente de la pared 1, desde el vértice de adentro hasta la punta de su brazo, tapando el lateral; la hoja 2 igual sobre la pared 2, arrancando detrás del canto de la primera, así que se corta un espesor más angosta que el ancho cargado. Lleva 4 bisagras fijas.

Los anchos de las dos hojas son los únicos números del rincón que la app **sugiere en vez de calcular**: nacen en `ANCHO_PUERTA_RINCON_SUGERIDO` (45 cm, provisional), acotados en la pantalla 3 a lo que entra en cada pared, y Fernando los corrige en la hoja del rincón. Sin hoja no hay brazo: queda el rincón ciego cerrado por sus dos laterales, que es un rincón muerto de verdad.

Los dos brazos de la L se miden **desde el vértice**, y se solapan en la esquina. En el PDF, el brazo de la pared sin esquinero es su ancho ocupado más lo que el rincón ocupa sobre esa pared, `pared2`. El largo de punta a punta por las paredes, con la esquina contada una sola vez, sigue siendo `brazoA + brazoB − profundidad`.

**Regla de contenido.** Si un cuerpo tiene cajones, no tiene puertas. Si tiene estantes, puede tener puertas.

### 5.3 Visibilidad y material

```
visible && exterior revestido  →  placa revestida
en cualquier otro caso         →  placa blanca
```

Visible significa que se ve **con las puertas cerradas**. Un divisor interno o un estante detrás de una puerta cuenta como oculto y va en blanco, que es más barato. Esto es lo que le permite al cliente abaratar el mueble sin perder el aspecto.

### 5.4 Plan de corte

Esta es la parte que reemplaza al cálculo por área, que subestimaba entre 50% y 130%.

Al cortar una placa no se reparte área: se hacen cortes rectos de lado a lado, las piezas se acomodan en franjas y el sobrante queda como una tira del ancho completo. **Lo que se consume es largo de placa, no área.**

Algoritmo: acomodo por franjas (first-fit decreasing height) sobre placas de 183 × 275.

1. A cada pieza se le suma el kerf en ambas dimensiones
2. Se ordenan por largo descendente
3. Se ubican en la primera franja donde entren; si no entran, se abre una franja nueva; si no hay largo, se abre una placa nueva
4. **La veta solo restringe a las placas revestidas.** La melamina blanca lisa no tiene dirección, así que esas piezas pueden rotar libremente y rinden bastante más

Cobro:

```
placasCobradas = (placasEnteras − 1) + redondearMediaPlaca(largoUltima / 275)
redondearMediaPlaca(x) = Math.ceil(x * 2) / 2
```

Las placas completamente usadas se cobran enteras. La última se redondea a la media placa, porque el sobrante vuelve al taller y se reutiliza. De ahí salen los "2½ placa" que Fernando escribe en el cuaderno.

**Una pieza que no sale de ninguna placa no se descarta: el mueble no se puede fabricar así.** El acomodo por franjas puede no encontrarle lugar a una pieza por dos motivos distintos, y no son lo mismo. Si no entra en las placas ya abiertas, se abre una placa nueva. Pero si no entra **en una placa virgen**, en ninguna de sus orientaciones permitidas, entonces la pieza no existe: un estante de 276 cm no se corta de una placa de 275, y no hay plan de corte que lo arregle.

En ese caso el cálculo **falla**, no devuelve un número. Es la única salida honesta: descartar la pieza y seguir hace que el mueble salga *más barato* cuanto más grande es, que es lo que pasaba hasta la tarea M1. El aviso llega por dos caminos, con el mismo límite:

- `validarMueble` lo levanta como error, sin correr el plan de corte, para poder avisar mientras se escribe el ancho
- el plan de corte lo levanta igual, como red de atrás, para que ningún camino devuelva un total de menos

El límite práctico es el lado largo de la placa, 275 cm, menos el kerf. En la práctica el primero que deja de entrar es el **fondo**, que mide el ancho útil entero, a partir de un ancho de sección de 274,6 cm; el piso, el techo y los estantes aguantan hasta 278,6, porque miden `ancho − 3,6`. Lo que se hace es partir la sección en dos, que es lo que ya se hace en el cuaderno: un mueble de tres metros son dos secciones, no una.

**El zócalo es la excepción, y por un motivo físico.** Una tira de zócalo de tres metros se hace con dos tramos de tira y nadie discute el resultado; partir un estante, en cambio, cambia el mueble. Así que el zócalo se emite en la menor cantidad de tiras que entren en la placa y el resto de las piezas no se parte solo.

El aprovechamiento típico queda entre 43% y 68%. **Ese rango es solo para la placa revestida**, que es la que tiene la veta obligada. La melamina blanca lisa rota libre y rinde bastante más — pasar del 68% en la blanca es lo esperable, no una señal de que el planificador esté mal. Ya se levantó una vez como si fuera una discrepancia.

**Ese rango se midió sin el zócalo, y con el zócalo ya no vale.** Medido en la tarea M1 sobre cinco muebles: cuando la tira entra en el sobrante que ya había, el aprovechamiento de la revestida sube un par de puntos; cuando obliga a comprar media placa más, se desploma —de 52% a 28% en un bajo mesada de 120—. No es que el planificador acomode mal: es que media placa son 25.162 cm² y una tira de 180 × 10 son 1.800. El rango observado de la revestida con zócalo va de **28% a 58%**, y el piso lo pone el redondeo a media placa, no el acomodo. **El rango se vuelve a medir en el hito 6**, con los muebles reales del cuaderno.

### 5.5 Herrajes

| Herraje | Cantidad | Nota |
|---|---|---|
| Bisagras | 2 por puerta | 3 si la puerta supera el umbral de alto (**pendiente de confirmar**) |
| Correderas | 1 por cajón | la unidad de compra es el juego completo |
| Manijas | 1 por puerta y 1 por cajón | solo si el mueble lleva manijas |

El cierre suave es independiente para puertas y para cajones. Cambia el código de precio del herraje, no la cantidad.

La regla de las bisagras es difusa: Fernando dice que "generalmente" pone tres cuando es grande, y que suelen ser placares. La app **sugiere** y él corrige con un toque.

### 5.6 Precios

Cadena verificada contra cuatro bloques del cuaderno y contra los dos PDF existentes:

```
subtotal materiales  = Σ (cantidad × precio unitario)
varios               = subtotal × 10%          ← editable
total materiales     = subtotal + varios
efectivo             = total materiales × 2,5  ← multiplicador editable por mueble
50% y 50%            = efectivo × 1,05         ← a confirmar
bancarizado          = efectivo × 1,21
tarjeta en cuotas    = bancarizado × 1,20
```

El escalón de +21% es el IVA. En el PDF de empresa se discrimina como línea; en el de particular queda embebido en la escalera de formas de pago. Es el mismo cálculo con dos presentaciones.

**El redondeo final no es automático.** Fernando resigna dinero según el caso: sobre 1.477.500 escribió 1.400.000, y sobre 1.047.500 escribió 1.000.000. Eso es criterio comercial, no redondeo. La app muestra el número exacto, sugiere tres redondeos hacia abajo, y deja el campo editable.

### 5.7 Casos del cuaderno (banco de pruebas)

| Materiales | Varios | Total | × 2,5 | Escribió |
|---|---|---|---|---|
| 208.300 | 20.000 | 228.300 | 570.750 | 570.000 |
| 379.000 | 40.000 | 419.000 | 1.047.500 | 1.000.000 |
| 541.000 | 50.000 | 591.000 | 1.477.500 | 1.400.000 |
| 702.600 | 55.000 | 757.600 | 1.894.000 | 1.894.000 |

Y del PDF de Daniela Jerez: 2.000.000 → 2.420.000 (×1,21) → 2.904.000 ≈ 2.900.000 (×1,20).

---

## 6. Pantallas

Flujo general:

```
Inicio → Cliente → [Mueble → Cuerpos → Contenido → Terminaciones] × N → Resumen → PDF
```

El bloque del medio se repite por cada mueble. Al terminar uno, la opción es agregar otro o ir al resumen.

### 6.1 Inicio

Lista de presupuestos recientes con nombre, fecha, total y estado. Buscador por nombre de cliente. Botón de nuevo presupuesto que ocupe media pantalla.

Aviso arriba si la lista de precios tiene más de 30 días. Es el único recordatorio que va a tener para actualizarla.

### 6.2 Cliente

Nombre, teléfono, dirección, particular o empresa. Los campos de empresa aparecen solo si corresponde. Autocompletado desde clientes ya cargados.

Solo el nombre es obligatorio. Puede no tener la dirección en ese momento y eso no debe frenarlo.

### 6.3 Mueble

Seis arquetipos como tarjetas. Al elegir uno quedan puestos alto y profundidad por defecto:

| Arquetipo | Alto | Profundidad | Origen |
|---|---|---|---|
| Bajo mesada | 74 | 56 | PDF de QTH |
| Placard | 236 | 60 | PDF de Daniela Jerez |
| Alacena | 72 | 35 | cuaderno, a confirmar |
| Cómoda | 78 | 50 | cuaderno, a confirmar |
| Cajonera | 74 | 56 | |
| Estantería | — | — | sin preset |

Después el ancho del espacio, que es el ancho de la pared y no necesariamente el
del mueble. **Se guarda en el tramo, no en el mueble** (§4.2): un mueble en
esquina tiene dos paredes y dos anchos, y el contador de la pantalla 4 es una
cuenta por tramo.

Ubicación: entre paredes, contra una pared, suelto, o en esquina. Define los
extremos por defecto del tramo:

| Ubicación | Extremo izquierdo | Extremo derecho |
|---|---|---|
| Entre paredes | oculto | oculto |
| Contra una pared | según de qué lado esté la pared | el otro, visible |
| Suelto | visible | visible |
| En esquina | oculto, que es el vértice | visible, en los dos tramos |

`sin_lateral` no es el valor por defecto de ninguna ubicación. Es una decisión de
Fernando para ahorrarse un panel resolviendo con el fondo, y se elige tocando el
extremo en la pantalla 4. La ubicación dice si el extremo **se ve**, no si
existe.

Si elige esquina, pide los dos brazos desde el vértice y crea el cuerpo esquinero
automáticamente. Se crean **dos tramos**, y el cuerpo esquinero vive en el
primero ocupando la profundidad a lo largo de él:

```
tramo 1 · anchoEspacio = brazoA
          empieza con el cuerpo esquinero, que ocupa profundidad
          quedan brazoA − profundidad para el resto

tramo 2 · anchoEspacio = brazoB − profundidad
          arranca vacío
```

Los brazos se miden desde el vértice y se solapan en la esquina, así que el
frente útil real es `brazoA + brazoB − profundidad` (§5.2). Con los números del
mueble en L de QTH —brazoA 128, brazoB 84, profundidad 56— los dos tramos quedan
en 128 y 28, y el frente útil en 156.

Si algún brazo es menor o igual a la profundidad, el cuerpo esquinero no entra y
la pantalla lo dice con los dos números.

La pared 2 puede tener **otra profundidad** —un brazo de 60 y otro de 57—, y se
pide en un campo opcional al lado de los brazos: vacío es la misma del mueble.
Se guarda en `MuebleGuardado.profundidadBrazo2` y en `Tramo.profundidad` de
cada tramo; `profundidadDelTramo` (conversion.ts) es la única regla para
leerla. El rincón ciego mide, sobre cada pared, la profundidad de la otra, así
que el brazo A tiene que superar la profundidad de la pared 2 y el brazo B la
de la pared 1.

El esquinero nace con sus dos puertas sugeridas (§5.2), acotadas a lo que entra
en cada pared: una hoja de 45 en un brazo que solo tiene 28 después del rincón
ciego se pasaría de la pared antes de que Fernando toque nada.

### 6.4 Cuerpos

La pantalla central del proyecto.

Una barra horizontal donde cada cuerpo ocupa proporcionalmente su ancho. Debajo, el contador: cuánto se ocupó del ancho disponible y cuánto falta.

**Las líneas verticales entre cuerpos son los paneles, literalmente.** Una línea fina es un panel compartido; una gruesa doble son dos cajas separadas. Tocando una línea se abre una hoja con las dos opciones. Los extremos funcionan igual, con tres opciones.

Botón para agregar cuerpo. Tocando un bloque se abre la pantalla de contenido.

El total en efectivo, visible y actualizándose con cada toque. Ese es el motivo de toda la pantalla: convierte el presupuesto de una entrega en una negociación asistida.

### 6.5 Contenido del cuerpo

Grilla de pictogramas: puertas, cajones, bajo pileta, hueco de horno o anafe, estantería abierta, esquinero.

Y una opción más, que no es un pictograma de contenido: **empezar sin valores por defecto**. No es una clase de cuerpo — el cuerpo sigue siendo de puertas, de cajones o de estantería — es entrar con todo en cero y cargarlo a mano. Por eso `TipoCuerpo` tiene seis valores y no siete: "personalizado" no existe en el dominio.

Una sola pregunta de seguimiento según el tipo. Los defaults tienen que estar bien elegidos o la pantalla no sirve:

- Puertas → 2 puertas, 1 estante
- Cajonera → 3 cajones
- Bajo pileta → sin fondo, sin estante
- Hueco → sin piso, sin estante

También: fondo sí o no, y bisagras por puerta (sugeridas, editables).

### 6.6 Terminaciones

Acabado interior, acabado exterior, cierre suave de puertas, cierre suave de cajones, manijas y tipo, zócalo.

Si el presupuesto ya tiene otro mueble, esta pantalla arranca con los valores del anterior. Nadie hace una cocina con el bajo mesada en roble y la alacena en nogal.

### 6.7 Vista previa 3D

No es un paso del flujo: es un botón disponible desde la pantalla de cuerpos en adelante. Pantalla completa.

Controles: girar, acercar, slider de despiece, selector de cuerpo para aislar, abrir y cerrar puertas.

La geometría se genera desde la misma lista de piezas que devuelve el motor. Si en la pantalla falta un estante, es porque el motor no lo generó. El render es una verificación visual del despiece.

### 6.8 Resumen

Materiales desglosados, los tres totales, multiplicador de mano de obra editable, campo de redondeo con sugerencias.

**Modo cliente**: un interruptor que oculta materiales, multiplicador y todo lo interno, y deja solo los tres precios. Fernando gira el teléfono y se lo muestra al cliente sin que vea el costo de materiales ni el margen.

Botones de generar PDF y compartir.

### 6.9 Precios

Fuera del flujo, en configuración. Agrupado por categoría. Cada ítem con su fecha de actualización, marcada en rojo si pasó de 30 días.

Tres cosas que esta pantalla necesita:

- **Ajustar toda la lista +X%.** Así se mantiene una lista de precios en Argentina: llega el aumento del proveedor y sube todo de una. Sin esto va a editar doce campos a mano cada dos meses y va a dejar de hacerlo.
- **Versionado**, con historial navegable.
- **Catálogo de acabados** en la misma pantalla: nombre, color, textura y precio de placa juntos. Si un acabado existe, tiene precio y tiene cómo dibujarse.

### 6.10 Transversal

- **Guardado automático** en cada cambio. El cliente lo va a interrumpir.
- **Total en vivo** desde la pantalla de cuerpos en adelante.
- **Todo funciona sin señal.** Es el requisito no funcional más importante: en una casa de barrio puede no haber datos, y si la app depende de conexión no la usa nunca más.

---

## 7. Arquitectura

### 7.1 Stack

| Capa | Elección | Por qué |
|---|---|---|
| Framework | React + TypeScript + Vite | Sin SSR: no hay servidor y complicaría el offline |
| PWA | vite-plugin-pwa | Instalable desde Safari, service worker, cache |
| Estilos | Tailwind | |
| Estado | Zustand | Suficiente para el tamaño del proyecto |
| Datos locales | Dexie sobre IndexedDB | Maduro, buen soporte de TypeScript, offline nativo |
| PDF | @react-pdf/renderer | Se compone en JSX, iteración de diseño rápida |
| 3D | Three.js | |
| Hosting | Vercel o Netlify, plan gratis | Estático, HTTPS para PWA |

### 7.2 Datos locales primero

Son dos usuarios haciendo unos quince presupuestos por mes. Un backend es infraestructura para mantener, autenticar y pagar, para un volumen que entra en el teléfono. Y como la app tiene que funcionar sin señal, los datos van a estar en el dispositivo igual. Si van a estar ahí, se empieza por ahí.

Lo que sí hace falta desde el día uno: **exportar todo a JSON**, porque iOS puede purgar el almacenamiento de sitios poco usados. Instalada en pantalla de inicio el riesgo baja bastante, y `navigator.storage.persist()` ayuda, pero el respaldo manual es barato.

Supabase entra en fase 2, cuando haga falta ver los presupuestos desde la PC. Si el modelo local está bien hecho, no hay que rediseñar nada.

### 7.3 Riesgos de iOS

- La instalación solo funciona desde Safari, no desde Chrome. Conviene instalársela una vez y listo.
- El almacenamiento puede purgarse si la app queda semanas sin usarse. Mitigación: instalación en pantalla de inicio, `storage.persist()`, y exportación manual.
- `@react-pdf/renderer` es la única elección que conviene revisar después de probarla en el iPhone real. Si Safari da problemas, se cambia a pdfmake sin tocar el resto.
- El render 3D debe correr **bajo demanda**, no en un loop permanente. Un loop a 60 fps le funde la batería mientras está en la casa del cliente sin cargador.

### 7.4 Envío por WhatsApp

`navigator.share({ files: [pdf] })` abre la hoja de compartir nativa de iOS, desde donde elige WhatsApp. No hace falta integración con la API de WhatsApp.

---

## 8. El PDF

Un solo modelo, con variaciones según el tipo de cliente. No son dos documentos distintos: tienen la misma información con distinta presentación.

### Común a los dos

Logo, datos de Bover Hnos., datos del cliente, fecha, validez, plazo de entrega, y por cada mueble: descripción generada automáticamente pero **editable**, medidas, terminaciones, y el render 3D.

### Particular

Escalera completa de formas de pago. IVA embebido, no discriminado. Validez en días.

### Empresa

Razón social y CUIT. Tabla con cantidad, precio unitario y total. IVA discriminado como línea aparte. Una sola condición de pago. Validez con fecha concreta.

### Diseño

Paleta tomada del logo: verde `#0C6C3C` y marrón `#3C1808`.

Los documentos actuales son precarios. La mejora tiene que venir de la tipografía, la grilla y el render — no de adornos.

---

## 9. Datos pendientes de Fernando

Ordenados por cuánto bloquean.

| # | Dato | Bloquea | Estado |
|---|---|---|---|
| 1 | Lista de precios actualizada | Todo el cálculo real | 10 de 12 ítems son inferidos del cuaderno de junio 2025 |
| 2 | Diez presupuestos viejos del cuaderno | Validación del plan de corte | Sin recolectar |
| 3 | Umbral de alto de puerta para 3 bisagras | Conteo de bisagras | Regla difusa, sin número |
| 4 | ¿El 50% y 50% lleva +5%? | Escalera de pagos | Los dos números del PDF son redondos, así que el 5% no puede ser redondeo |
| 5 | ~~Precio de zócalo~~ | — | **Resuelto en M1: no existe.** No se compra, se corta de la misma placa. El ítem se retiró de la lista y el zócalo entra por el plan de corte |
| 5b | Altura del zócalo y dirección de la veta | Medida y acomodo de la pieza | Provisionales: 10 cm y veta a lo largo de la tira, las dos suposiciones nuestras |
| 6 | Días de entrega y validez: ¿fijos o a mano? | Campos del PDF | Pendiente |
| 7 | ¿La lista de tarjetas cambia? | Configuración vs. hardcodeado | Pendiente |
| 8 | Altos y profundidades reales por arquetipo | Presets de la pantalla de mueble | Dos confirmados, cuatro por confirmar |

El punto 2 es el más importante después del 1, y es el que menos parece. El conteo de placas está implementado con un algoritmo real, pero **nunca se comparó contra lo que Fernando escribe**. Si la app le dice 3 placas y él sabe que son 2½, deja de confiar. Es una sola vez.

Método: cargar diez presupuestos viejos, correr el motor, comparar contra el cuaderno, ajustar.

---

## 10. Decisiones tomadas

Registro de por qué las cosas son como son, para no rediscutirlas.

**No se construye una herramienta de dibujo.** El boceto de Fernando cumple tres funciones: recordarle qué acordaron, mostrarle al cliente, y codificar medidas. Si el cálculo pasa a hacerse en la casa, la primera desaparece. La segunda la cubre el render 3D. La tercera, el formulario. Dibujar con el dedo en una pantalla nunca le va a ganar al lápiz en velocidad; se le gana en que el papel no calcula.

**Donde Fernando tiene criterio, la app sugiere y él decide.** Nunca decide por él, nunca lo bloquea. Aplica al redondeo final, a las bisagras, al ancho de la puerta del esquinero y al multiplicador de mano de obra. Además de ser más correcto, le baja la resistencia a adoptarlo: no siente que la app lo reemplaza.

**El alto y la profundidad son del mueble, no del cuerpo.** Reduce el input de tres números por cuerpo a uno. Es la diferencia entre una app usable y una planilla disfrazada.

**Los laterales pertenecen a la unión.** Una fórmula fija de `cuerpos + 1` no contempla que algunas uniones se compartan y otras no.

**El desperdicio sale del plan de corte, no de un factor inventado.** Un multiplicador de desperdicio es un número puesto a dedo. El acomodo por franjas modela lo que realmente pasa al cortar.

**Datos locales antes que backend.** Se puede agregar sincronización después sin rediseñar. Al revés no.

**Estrategia de adopción: que siga usando el cuaderno.** Los primeros dos o tres meses, que dibuje como siempre *y además* cargue en la app, que le permita adjuntar una foto del boceto. Cero riesgo para él. Va a abandonar el papel solo, el día que se dé cuenta de que ya no lo abre. Si se le dice "desde hoy nada de papel", a la segunda vez que se traba delante de un cliente no la usa más.
