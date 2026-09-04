# Deuda del motor

Hallazgos de la revisión de agosto de 2026, hechos corriendo el código, no
leyéndolo. Se resuelven en el **hito 1**, al portar el motor a `src/motor/`.
No se tocan antes.

Regla que sigue valiendo: el motor se porta, no se reescribe. Todo lo de acá
son correcciones puntuales con su justificación, no rediseño.

Estado al momento de la revisión: **14 de 14 tests en verde** con
`node --test`, y **4 errores** con `tsc --strict`.

Estado hoy, al cerrar la tarea 3.5: **§1 a §13, §15, §16 y §18 resueltos**.
Quedan abiertos **§14**, que es la causa de fondo de §15 y **tiene que cerrarse
antes de la calibración del hito 6**, **§17** (la dirección vive en el cliente),
**§19** (el zócalo y las puertas se pisan, que apareció haciendo §16) y **§20**
(el escalón de media placa domina las decisiones de un panel y a veces las da
vuelta, que apareció usando la pantalla 4). §14, §19 y §20 son todos del mismo
lado: cómo se cobra la placa. Los huecos de documentos del final se van cerrando
a medida que aparecen. `npm test` da 606 en verde.

Al cerrar la Misión L (septiembre de 2026): **§21 resuelto** —el rincón es un
solo módulo en L y §3 quedó superado por eso, ver la nota al pie de §3—.
`npm test` da 863 en verde.

---

## Bloquean el port

### 1 · `motor.test.ts` no compila en modo estricto

> **RESUELTO** en `84c9626` (tarea 1.1).

En el mueble de la prueba "el mueble dibujado" hay `cierreSuave: false`, que
no existe en `Mueble`, y faltan `cierreSuavePuertas` y `cierreSuaveCajones`,
que son obligatorios.

Pasa en verde porque Node hace *type stripping* sin chequear tipos. En Vitest
con TypeScript estricto se rompe. Corregir el literal al portar.

### 2 · Código muerto que hace fallar el lint

> **RESUELTO** en `84c9626` (tarea 1.1).

`tsc --strict` con `noUnusedLocals` marca tres:

- `PLACA_AREA` importado en `motor.ts` y nunca usado
- `areaCorte` importado en `motor.ts` y nunca usado (el `export` de abajo es
  una reexportación, no depende del import)
- la función `materialDe` en `motor.ts`, duplicada por la constante local
  `mat` dentro de `piezasDeTramo`

---

## Errores de cálculo

### 3 · El cuerpo esquinero se sale de sus laterales

> **RESUELTO** en `623e7d2` (tarea 1.2). Gana la regla general: el piso, el
> techo y los estantes del esquinero miden `profundidad − 3,6`. Se corrigió
> `ESPECIFICACION.md` §5.2, que era el documento perdedor. El ancho cargado de
> un esquinero se sigue descartando, pero ya no en silencio: `validarMueble`
> levanta el aviso `ancho_de_esquinero_ignorado`.

Verificado con profundidad 56: los laterales dejan un interior de **52,4 cm**,
pero el piso, el techo y el estante se generan con ancho **56**. Sobresalen
3,6 cm.

Choca de frente con la regla no negociable de `CLAUDE.md`: _estantes, pisos y
techos van entre los laterales, `ancho − 3,6`_.

**El origen del error está en la especificación, no en el código.** §5.2 dice
que en el esquinero son "cuadrados de `profundidad × profundidad`", y el
código obedece eso. Las dos reglas no pueden ser ciertas a la vez. Hay que
decidir cuál vale y corregir el documento perdedor.

Efecto secundario del mismo bloque: el `ancho` que se cargue para un cuerpo
esquinero se descarta en silencio, porque `anchoUtil` pasa a ser la
profundidad. Si eso es lo correcto, la interfaz no tiene que pedir ese ancho.

> **Superado en la Misión L.** El esquinero ya no es un cuadrado de
> `profundidad × profundidad`: es un módulo en L, y lo que ocupa sale de
> `medidasDelRincon`. Ver §21. El aviso `ancho_de_esquinero_ignorado` se fue
> con el cuadrado: el `ancho` cargado del esquinero no se usa para nada y ya
> nada lo compara contra la profundidad.

### 4 · Un esquinero con bisagras corregidas a mano se queda sin bisagras

> **RESUELTO** en `9a17791` (tarea 1.2). La cantidad de puertas sale de
> `puertasDe(cuerpo)`, que se calcula antes de bifurcar y la usan los dos
> caminos. Con override de 3 ahora da 3.

`bisagrasDe` toma un atajo cuando hay `bisagrasPorPuerta`:
`cuerpo.puertas * bisagrasPorPuerta`. Un esquinero tiene `puertas: 0` porque
su frente sale de `anchoPuertaEsquinero`, así que el resultado es **0**.

Verificado: sin override da 2 bisagras, con override de 3 da 0. El camino sin
override sí contempla el esquinero; el atajo no.

### 5 · Los frentes se solapan 1,8 cm en las uniones compartidas

> **RESUELTO** en `b6a6ff1` (tarea 1.2). En una unión compartida el límite del
> frente cae en el eje del panel compartido, así que cada vecino llega hasta la
> mitad. La holgura entró como `HOLGURA_FRENTE`, **en cero** hasta que Fernando
> dé la medida: está anotada en `PREGUNTAS-FERNANDO.md`, prioridad 2. La
> fórmula ya la aplica, así que es tocar una constante.

En el mueble de ejemplo, la segunda puerta va de 60 a 120 y el primer frente
de cajón de 118,2 a 178,2. Se pisan.

Además no hay holgura entre frentes: cada uno mide el ancho exterior completo
del cuerpo. En la realidad hay unos 3 mm de luz.

Es cosmético hasta el hito 5, pero la vista 3D está pensada como verificación
visual del despiece, así que conviene que no mienta. Falta también decidir y
documentar cuánta luz lleva.

---

### 11 · `anchoOcupado` suma el ancho cargado y no el ancho útil

> **RESUELTO** en `46afd6f` (tarea 1.3).

Apareció con el diferencial de la tarea 1.2, ya cerrada §3 y §4. El número 11
es el siguiente libre, no el orden en que se encontró.

`anchoOcupado` sumaba `cuerpo.ancho` mientras `piezasDeTramo` usa el ancho
útil, que en un esquinero es la profundidad. En el tramo de tres cuerpos del
mueble de prueba el contador daba **238,2** y las piezas ocupaban **204,2**.
El ancho del esquinero se descartaba en el despiece pero no en el contador.

Es la misma clase de error que §4: una regla escrita en dos lugares. Se
resolvió con `anchoUtilDe`, la función que había salido justamente de §4.

**Dónde importaba.** La pantalla 4 muestra cuánto de la pared se ocupó y cuánto
falta. La primera vez que se cargara una cocina en L, ese contador mentía 34 cm
delante del cliente.

La profundidad pasó a ser parámetro obligatorio de `anchoOcupado`, para que la
forma de llamarla que daba mal deje de compilar. **`vista-previa-3d.html` la
llama con un solo argumento**: hay que corregirlo cuando el prototipo se porte
en el hito 5.

---

### 12 · Los brazos de la L salían en la convención equivocada

> **RESUELTO** en la tarea 1.4.

`descripcionMueble` emitía como brazos los dos anchos ocupados, uno por tramo.
No es lo que dice `ESPECIFICACION.md` §5.2 ni lo que escribe el PDF de QTH: los
brazos **se miden desde el vértice** y **se solapan en la esquina**, tanto que
el frente útil real es `brazoA + brazoB − profundidad`.

Dos anchos ocupados no se solapan nunca, porque el cuerpo esquinero vive en un
solo tramo y su cuadrado está contado una sola vez. El ancho ocupado del otro
tramo arranca donde termina la esquina, así que le falta justo la profundidad
para llegar al vértice.

**El arreglo:** al tramo que *no* tiene el esquinero se le suma la profundidad.
En el mueble de prueba, `178,2 + 56 = 234,2`, y el texto pasa de decir
`178×204×74×56` a decir `234×204×74×56`.

Se verifica solo: `234,2 + 204,2 − 56 = 382,4`, que es exactamente
`178,2 + 204,2`, la suma de los dos anchos ocupados.

Si ningún tramo tiene esquinero, o si los dos tienen, no hay un vértice
compartido que descontar: no se convierte nada y no se dice "en L". Salen los
anchos ocupados tal cual. Hay un test para cada uno de los tres casos.

---

### 13 · "cierre suave en las puertas y manijas" tenía dos lecturas

> **RESUELTO** en la tarea 1.4.

El texto salía *"Lleva cierre suave en las puertas y manijas"*, que se puede
leer como cierre suave en las puertas **y en las manijas**. Esto lo lee el
cliente en el PDF, no Fernando: no puede tener dos lecturas.

**El arreglo es de orden, no de puntuación.** Las manijas van primero y la
frase del cierre suave queda al final: *"Lleva manijas y cierre suave en las
puertas"*. La frase del cierre arrastra su propio `en ...`, así que cerrándola
al final no queda nada que se le pueda pegar. Vale igual para el cierre suave
de los cajones y para los dos a la vez.

Cuando lleguen los acabados en el hito 2 van a la misma lista, y tienen que ir
**antes** del cierre suave por la misma razón. Está anotado en el código.

Hay un test que recorre las cuatro combinaciones de cierre suave con manijas y
exige que ninguna termine en `"y manijas"`.

---

### 14 · `Acabado.esBlanco` hace dos trabajos

> **SIN RESOLVER.** Conviene cerrarlo **antes de la calibración del hito 6**.

El nombre pregunta si es blanco. El comentario de `ESPECIFICACION.md` §4.5 dice
que sirve para saber si la veta importa. **Son dos preguntas distintas** y el
campo las contesta con un solo booleano.

Un grafito liso no es blanco, así que se cobra como placa revestida — y eso está
bien, es una placa revestida. Pero tampoco tiene veta, y como `esBlanco` es
`false`, el plan de corte le prohíbe rotar igual que a un roble.

**No es un error de precio: es rendimiento perdido.** Las piezas de ese acabado
podrían acomodarse en las dos orientaciones y no lo hacen, así que el
planificador abre más placa de la que haría falta.

Importa cerrarlo antes del hito 6 porque ahí se calibra el consumo de placas
contra los presupuestos reales de Fernando. Calibrar con esto adentro sería
ajustar el modelo contra un desperdicio que no existe.

La forma probable es separar en dos campos —"se cobra como blanca" y "tiene
veta"— pero eso toca el catálogo de acabados y conviene decidirlo con los
nombres comerciales reales en la mano, que están pedidos en
`PREGUNTAS-FERNANDO.md`.

---

### 15 · La pantalla 9 dice "con veta" de un acabado que no la tiene

> **RESUELTO** en la tarea 2.4, sacando la etiqueta. **§14 sigue abierto**: esto
> era el sintoma, no la causa.
>
> El modelo no puede responder si un acabado tiene veta —`esBlanco` contesta otra
> pregunta— así que la pantalla no puede afirmarlo. Borrar una etiqueta que
> miente cuesta cero y es honesto. Lo que el planificador de corte sigue haciendo
> mal está en §14, y tiene que estar arreglado **antes del hito 6**: ahí se
> calibra el consumo de placas contra el cuaderno, y una restricción de veta de
> más corrompe la calibración.

Al recorrer la pantalla de precios se ve, en la ficha del acabado **Grafito**:

```
Grafito
#3C3C3E · con veta · sin textura
```

Un grafito liso no tiene veta. La pantalla lo dice porque lee `esBlanco`, que es
el único campo que hay, y `esBlanco: false` significa a la vez "se cobra como
revestida" y "tiene veta".

Vale anotarlo aparte de §14 por dos razones. Una: confirma que el problema no es
teórico, ya se ve escrito en pantalla. Y dos: cuando se separe en dos campos hay
que acordarse de que **hay una interfaz mostrándolo**, no solo un planificador
usándolo.

---

### 16 · El zócalo se guarda, se va a imprimir y no se cobra nunca

> **RESUELTO** en `30ca10a` (tarea M1). El zócalo es una `Pieza` del despiece:
> una por tramo, de `anchoOcupado(tramo) × alturaZocalo`, visible, del material
> del exterior y con la veta a lo largo de la tira. Entra al plan de corte y
> cambia el conteo de placas: el mueble de QTH pasó de 1.121.175 a 1.289.200,
> con la revestida de 1 placa a 1,5.
>
> Con él se fue el aviso `zocalo_no_se_cobra`, que ahora mentiría, y el ítem
> `zocalo` de la lista de precios, que pasó de 13 ítems a 12.
>
> Dos cosas quedaron como suposición marcada, las dos en PREGUNTAS-FERNANDO:
> **`ALTURA_ZOCALO = 10`** —no aparece en ninguna hoja del cuaderno— y **la veta
> a lo largo de la tira**. Y una tercera apareció haciéndolo, anotada en §19.
>
> Una tira más larga que la placa sale en varias tiras, y es la única pieza que
> se parte sola: un zócalo de tres metros se hace con dos tramos de tira, pero
> partir un estante cambia el mueble. Sin eso, cualquier cocina de más de 2,75 m
> habría dejado de cotizar por culpa de §18.

`MuebleGuardado` tiene `llevaZocalo` y `alturaZocalo`, Fernando los va a poder
marcar en la pantalla de terminaciones, y **`cotizarMueble` no cotiza el zócalo
por ningún lado**: ni como línea de precio ni como pieza del plan de corte. El
dato se guarda, se va a imprimir en el PDF, y no está en la cuenta. Un mueble
con zócalo se cotiza por debajo del costo, en silencio.

Hay un test que fija eso: con zócalo y sin zócalo, el efectivo da idéntico. El
día que el total cambie, ese test se cae y avisa que el aviso ya no corresponde.

#### Lo que contestó Fernando, y qué implica

**Lo corta de la misma placa.** Así que no es una línea de precio: es una
`Pieza` que entra al plan de corte, se acomoda con las demás y **cambia el
conteo de placas**. Es la más cara de las dos implementaciones que estaban en
juego, y es la que vale.

**Corre solo por el frente.** Así que su largo es el `anchoOcupado` del tramo, no
el perímetro: no hay que sumarle los costados a la vista. Con eso la pieza queda
determinada sin ningún dato más:

```
zócalo = anchoOcupado(tramo) × alturaZocalo
```

Uno por tramo, del material del exterior, con la veta a lo largo. Falta decidir
un detalle del despiece —si en un mueble en L los dos brazos llevan una pieza
cada uno o si se resuelve con la misma convención del vértice de §12— y eso se
mira contra el cuaderno, no se pregunta.

**Tiene que estar antes de la calibración del hito 6.** Ahí el conteo de placas
se calibra contra los presupuestos reales, y calibrar sin el zócalo sería
calibrar contra un despiece incompleto: el modelo se ajustaría para compensar
una pieza que existe y no está, y después meterla lo rompería de nuevo.

**Y arrastra el ítem `zocalo` de la lista de precios.** Está en 0, con confianza
`pendiente` y el origen diciendo "no aparece desglosado en el cuaderno". Ahora
sabemos que **no aparece porque no se compra**: sale de la placa que ya está
cotizada. Hoy la pantalla 9 lo muestra en rojo pidiéndole a Fernando que cargue
un precio que nunca va a tener. El ítem se retira en la misma tarea de motor, no
antes: sacarlo cambia la lista de 13 a 12 ítems y eso toca las semillas, los
tests y lo que dice `CLAUDE.md`.

**Los otros ítems que no se cobran no son el mismo caso**, y conviene dejarlo
escrito para no "arreglar" lo que está bien:

- **`tapacantos` está en 0 a propósito.** Su propio origen lo dice: *va dentro
  del 10 % de varios, no se cotiza aparte*. Cobrarlo como línea sería cobrarlo
  dos veces.
- **`kit` y `perfil_aluminio` no es que no se cobren: no están modelados.** No
  hay ningún campo del mueble que los pida. `perfil_aluminio` aparece en el
  cuaderno con precio inferido y `kit` con precio pero sin que se sepa qué
  incluye, y ninguno de los dos tiene todavía una pregunta en el modelo que los
  haga entrar al cálculo. Cuando exista el campo, entran solos.

El zócalo es el único de los tres donde el dato **ya existe en el modelo** y el
cálculo lo ignora. Por eso es el único que lleva aviso.

---

### 17 · `direccion` vive en el cliente, y el trabajo puede estar en otro lado

> **SIN RESOLVER.** Anotado en la tarea 3.2, a propósito sin tocar.

`Cliente.direccion` es un campo del cliente, y `Presupuesto` no tiene dirección
propia. Para un carpintero la dirección que importa suele ser **la del trabajo**,
no la del cliente, y el mismo cliente puede tener dos trabajos en dos lugares
distintos: la casa y el departamento que alquila, o la cocina y el placard de la
casa de la madre.

Al cargar el segundo presupuesto de ese cliente, la pantalla 2 le llena la
dirección con la del primero y, si la corrige, **le pisa la del primero**. El
presupuesto viejo ya emitido no se mueve —su PDF salió— pero la ficha del
cliente queda con una sola dirección, que es la última.

**No se cambia ahora.** Mover un campo de tabla sin saber si esto pasa seguido es
adivinar, y es exactamente lo que se ve a la primera visita real: si Fernando
carga dos trabajos del mismo cliente en la misma tarde, se nota en el acto. La
salida probable es una `direccion` opcional en `Presupuesto` que, cuando está,
gana sobre la del cliente; la del cliente se queda como valor por defecto.

### 18 · Una pieza que no entra en la placa se descarta en silencio, y el mueble sale **más barato**

> **RESUELTO** en `a250024` (tarea M1), en dos capas y con el mismo límite:
> `validarMueble` levanta `pieza_no_entra_en_la_placa` como **error**, con las
> dos medidas y qué hacer, sin correr el plan de corte; y `consumoPlacas` deja
> de descartar `sinUbicar` y tira `PiezaQueNoEntra`, que `intentarTotalEfectivo`
> reporta como `fallaDeCalculo`. El límite vive una sola vez, en
> `entraEnLaPlaca`: con dos copias, el desfasaje serían los 4 mm del kerf.
>
> **El acantilado eran dos, y el primero no era el piso.** A partir de un ancho
> de sección de **274,6 cm** deja de entrar el **fondo**, que mide el ancho útil
> entero; recién a **278,6** dejan de entrar el piso, el techo y los estantes,
> que miden `ancho − 3,6`. Entre esos dos anchos había una franja de 4 cm donde
> el fondo desaparecía solo y nadie lo notaba. Por eso el chequeo mira **pieza
> por pieza** y no solo el interior del cuerpo.
>
> Lo que sigue debajo es el diagnóstico original, con los números de antes.

`planificarCorte` intenta ubicar cada pieza; si ni siquiera rotada entra en una
placa de 183 × 275, la manda a `sinUbicar` y sigue. **Nadie lee `sinUbicar`**: ni
`consumoPlacas`, ni `cotizarMueble`, ni `validarMueble`. La pieza desaparece del
presupuesto sin que nada lo diga.

El efecto no es que falte un poco: es que **el precio baja cuando el mueble
crece**. Medido con un cuerpo de puertas de 74 × 56, cambiando solo el ancho:

| Ancho | Placas blancas | Área de las piezas | Efectivo |
|---|---|---|---|
| 72 | 1 | 24.970 cm² | 353.375 |
| 200 | 1,5 | 55.690 cm² | 529.375 |
| 500 | 1,5 | 127.690 cm² | **433.125** |
| 99.999 | 0,5 | 24.007.450 cm² | **177.375** |

Con 500 cm de ancho el área pide dos placas y media y se cobran una y media. Con
99.999 se cobra media placa por 24 millones de cm². Un mueble absurdo sale más
barato que uno de 72 cm.

**El umbral real es 275 cm**, que es el lado largo de la placa: cualquier pieza
más larga que eso ya no entra ni rotada. Un piso, un techo o un estante de un
cuerpo de más de 275 cm de ancho cae ahí. No es un caso de laboratorio: es lo que
pasa si Fernando escribe 300 en el ancho de una sección porque quiso poner el
ancho de la pared, que es justo la confusión contra la que avisa la pantalla 3.

La pieza tampoco *debería* descartarse: una tapa de 300 cm se hace en dos partes,
que es una decisión de taller. Lo que no puede es desaparecer.

**Lo mínimo, y es barato:** que `validarMueble` levante un problema cuando una
pieza no entra en la placa. El motor ya tiene el dato —`sinUbicar` sale lleno— y
solo falta que alguien lo lea. Con eso la interfaz puede avisar, que es todo lo
que CLAUDE.md le pide al motor: informar, no bloquear.

**Va antes del hito 6**, con §14 y §16: si el plan de corte pierde piezas, la
calibración del consumo de placas contra el cuaderno se hace contra un número que
no es.

### 19 · El zócalo y las puertas se pisan, y el mueble se cobra de más

> **SIN RESOLVER.** Apareció haciendo §16, en la tarea M1. Anotado sin tocar: el
> arreglo cambia el precio de todo mueble con zócalo y hace falta que Fernando
> conteste una pregunta antes.

El zócalo se emite en `y: 0 … alturaZocalo`, en el plano del frente, y las
puertas se siguen emitiendo en `y: 0 … alto`. O sea que **la franja de abajo se
cuenta dos veces**: una como zócalo y otra como parte de la puerta.

Y no es solo un problema de área. Es geométricamente imposible: §5.3 define
visible como *"se ve con las puertas cerradas"*, y el zócalo se puso como visible
justamente por eso. Si la puerta lo tapara, no se vería; si no lo tapa, la puerta
tiene que arrancar **arriba** del zócalo y medir `alto − alturaZocalo`.

Lo que falta preguntarle a Fernando es de qué lado sale la diferencia:

- Si el `alto` del mueble **incluye** el zócalo, las puertas tienen que acortarse
  y el mueble hoy se está cobrando de más.
- Si el `alto` es el del cuerpo y el zócalo va **debajo**, el mueble mide
  `alto + alturaZocalo` de verdad, las puertas están bien, y lo que está mal es
  la altura total que sale en el PDF.

Las dos son plausibles y cambian el número en direcciones distintas, así que no
se elige por afuera. **No es urgente para el hito 6**: la diferencia es la franja
de 10 cm × ancho del frente, en revestida, y el redondeo a media placa se la come
en la mayoría de los casos —medido: entre 5 y 20 cm de zócalo el mueble de QTH no
cambia de precio—. Pero hay que preguntarlo antes de que el PDF salga con una
altura que no es.

### 20 · El escalón de media placa domina las decisiones de un panel, y a veces las da vuelta

> **SIN RESOLVER.** Encontrado en la tarea 3.5, usando la pantalla 4 despacio, y
> **ampliado en la 3.6** con la medición del contenido (al final de la sección).
> Anotado sin tocar: el arreglo es cómo se cobra el sobrante, y eso es
> exactamente lo que el hito 6 calibra contra el cuaderno.

Las placas se cobran de a media, **por material** (§5.4). Media placa son
25.162 cm²; un lateral de 56 × 74 son 4.144. O sea que **poner o sacar un panel
casi nunca mueve el precio**: seis de cada diez cambios medidos dan diferencia
cero.

Eso, solo, ya es un problema para la pantalla 4, cuya premisa es que Fernando
toca y el cliente ve el número moverse. Pero hay algo peor.

**Cambiar un panel de la placa cara a la barata puede hacer que el mueble salga
más caro — y al revés.** Medido sobre la cocina en L de QTH, moviendo la punta
izquierda del segundo tramo:

| Punta izquierda del tramo 2 | Blanca | Revestida | Efectivo |
|---|---|---|---|
| Contra la pared (blanca) | 43.509 cm² → **1,5 placas** | 15.688 cm² → 1 placa | **842.050** |
| A la vista (revestida) | 39.365 cm² → **1 placa** | 19.832 cm² → 1 placa | **714.175** |
| Sin panel | 39.365 cm² → 1 placa | 15.688 cm² → 1 placa | **714.175** |

El lateral pesa 4.144 cm². Sacándolo de la pila blanca, esa pila cae por debajo
del escalón de 1,5 y se cobra 1. Metiéndolo en la revestida, esa pila no cruza
ninguno, porque tenía lugar. Resultado: **la punta revestida sale 127.875 más
barata que la blanca**, que es justo al revés de lo que dice §5.3.

La pantalla 4 lo muestra tal cual, porque es lo que el modelo calcula, pero
**desde la 3.5 le pega la causa**: dice *"−$127.875 porque se compra media placa
blanca menos"* en vez del número pelado. Sin eso se leía como *"la revestida es
más barata"*, que es un consejo malo en la mano de Fernando delante de un
cliente. La explicación no arregla el modelo: lo hace legible mientras el modelo
esté así.

**No es un error de cuenta.** Él compra placas de a media de verdad, y el
sobrante vuelve al taller. Lo que está sin decidir es **quién se queda con el
sobrante**: hoy lo paga entero el mueble que cruzó el escalón, así que el precio
marginal de un panel es 0 o media placa, nunca lo que el panel realmente ocupa.

Tres salidas posibles, y ninguna se elige sin los diez presupuestos del hito 6:

1. **Dejarlo como está.** Es lo que Fernando factura hoy, si es que factura por
   placas compradas. El precio marginal seguirá siendo errático.
2. **Cobrar el sobrante a prorrata** entre los muebles del presupuesto. El precio
   marginal se vuelve proporcional al área, pero el total deja de coincidir con
   lo que se compra.
3. **Cobrar por placa comprada y mostrar el sobrante aparte**, como un dato del
   presupuesto. Es lo más parecido a lo que pasa en el taller.

**Va antes del hito 6, o mejor dicho: se decide EN el hito 6.** Es la primera
pregunta que hay que hacerle a los diez presupuestos, porque de la respuesta
depende si la pantalla 4 puede prometer lo que promete.

#### Lo que agregó la tarea 3.6: el contenido también lo sufre, pero menos

Con la hoja de contenido terminada se pudo medir lo mismo del otro lado: no ya
poner o sacar un panel, sino **cambiar lo que la sección lleva adentro**.
Sesenta combinaciones —uno a cuatro cuerpos, blanco y revestido, alto de bajo
mesada y de placard— tocando un contenido por vez:

| Cambio | Mueve el precio |
|---|---|
| **+1 puerta** | **siempre** |
| **puertas → cajones** | **siempre** |
| **bisagras 2 → 3** | siempre con puerta baja; **nunca** con puerta de placard |
| **sacar el fondo** | a veces |
| **+1 estante** | **casi nunca** |

**Cincuenta de sesenta mueven el número**, contra la minoría que movían las
uniones y las puntas. El motivo es bueno y vale la pena escribirlo: puertas,
cajones, bisagras, correderas y manijas **tienen precio por unidad** y no
dependen del escalón de la placa. Por eso la hoja de contenido es mucho más
"viva" que las de unión y extremo, sin que hubiera que hacer nada especial.

El **estante** es la excepción, y es puro §20: es placa sola, así que uno más
casi nunca cruza media placa. Medido: un cuerpo de 90 con 1 estante y con 2 sale
**exactamente lo mismo** —$353.375— aunque el segundo estante agrega 4.666 cm².
Por eso el test de componente de "el total sigue visible" prueba con una puerta y
no con un estante.

Y apareció **un caso nuevo de la inversión**, ahora por el lado del contenido:

| Dos secciones de 90, exterior revestido | Placas | Herrajes | Efectivo |
|---|---|---|---|
| Las dos con **2 puertas** | blanca 1 · revestida **1** | 8 bisagras, 4 manijas | **738.925** |
| Una con **3 cajones** | blanca 1 · revestida **0,5** | 4 bisagras, 3 correderas, 5 manijas | **727.650** |

**La cajonera sale $11.275 más barata** que el par de puertas, aunque lleva tres
juegos de correderas y una manija más. La causa es la misma de siempre: tres
frentes de cajón ocupan menos placa revestida que dos puertas enteras, la pila
revestida cae de 1 placa a 0,5, y ese medio escalón se come la diferencia de
herrajes.

No cambia ninguna de las tres salidas de arriba ni la pregunta de prioridad 1.
Lo agrego porque **amplía el alcance del defecto**: no es solo "los paneles", es
todo lo que se corta de placa, y ahora que la pantalla de contenido existe
Fernando lo va a ver más seguido.

### 21 · El rincón era un cuadrado, y el rincón real es una L

> **RESUELTO** en la Misión L (septiembre de 2026), en tres commits: motor y
> pantallas 3 y 4, y después la vista 3D.

El esquinero se modelaba como un cuadrado de `profundidad × profundidad` metido
en la pared 1, con las dos hojas de la puerta emitidas pegadas en el frente de
esa pared y giradas a mano en la vista 3D. El rincón que arma Fernando —la foto
del taller— es otra cosa: **el rincón ciego del vértice más un brazo sobre cada
pared, del ancho de la hoja de esa pared**, con el piso, el estante y las fajas
siguiendo esa L y las dos hojas encontrándose en el vértice de adentro. Y el
rincón ciego no es un cuadrado: mide, sobre cada pared, la profundidad de la
**otra**, que es lo que los muebles de enfrente tapan.

**Qué cambió en el motor.** `medidasDelRincon` es el único lugar que dice
cuánto ocupa el rincón sobre cada pared (`pared1 = prof2 + puerta1`, `pared2 =
prof1 + puerta2`); `anchoUtilDe` y `anchoOcupado` reciben la profundidad del
brazo vecino, no la propia. `piezasDelRincon` emite los dos laterales en las
puntas, el piso, el techo y cada estante en dos rectángulos, las cuatro fajas
bordeando la L sin pisarse —la de fondo de la pared 2 arranca un espesor
después del vértice, que era el "supuesto del inglete" que quedaba anotado—,
la hoja 1 en el frente de la pared 1 y la hoja 2 en el de la pared 2, detrás
del canto de la primera. El zócalo sigue el frente y no la pared: arranca en
el vértice de adentro y dobla con el rincón. Un test verifica que ninguna pieza
del rincón se pisa con otra. Se fueron `puerta_esquinero_muy_ancha` (la hoja es
el brazo, y cuánto entra lo dice la pared) y `ancho_de_esquinero_ignorado`.

**Lo que sigue provisional**, todo en `PREGUNTAS-FERNANDO.md`: el ancho con el
que nacen las hojas (`ANCHO_PUERTA_RINCON_SUGERIDO = 45`), qué hoja va
bisagrada al mueble (solo visual), que la segunda hoja se corta un espesor más
angosta, y el estante en L.

**Lo que no se tocó a propósito.** `frenteUtil` en mueble/logica.ts sigue
siendo `brazoA + brazoB − profundidad`, que ESPECIFICACION §5.2 define como el
largo por las paredes con la esquina contada una vez; con dos profundidades
distintas ese número usa la de la pared 1. Solo se muestra en el resumen de la
pantalla 3. Y §19 sigue abierto: el zócalo del rincón se pisa con sus hojas
igual que en cualquier otro cuerpo.

---

## Falta implementar lo que los documentos ya prometen

### 6 · No hay ninguna validación

> **RESUELTO** en `cbdfe9a` (tarea 1.2). `validarMueble(mueble): Problema[]`,
> pura, informa y no bloquea. Cubre los siete casos pedidos más cuatro que
> aparecieron trabajando: mueble sin tramos, identificadores de cuerpo
> duplicados, cantidades negativas y ancho de esquinero ignorado.

Probado: un cuerpo con puertas **y** cajones genera los cinco frentes sin
protestar, aunque *"si un cuerpo tiene cajones, no tiene puertas"* es regla no
negociable. Y `uniones` no se valida contra `cuerpos.length - 1`: con el
arreglo vacío, `anchoOcupado` devuelve un número mal calculado en silencio.

Hace falta una función de validación pura en el motor, que devuelva la lista
de problemas. La interfaz decide si avisa o bloquea; el motor solo informa.

### 7 · El multiplicador de mano de obra no es editable

> **RESUELTO** en `1cdf325` (tarea 1.3). `cotizarDesdeLineas` toma el
> multiplicador como tercer parámetro opcional, y `Mueble` suma
> `multiplicadorManoObra?`. El escalón del 50 % y 50 % entró como
> `RECARGO_50_50 = 0.05`, provisional, y `mitadYMitad` en `Cotizacion`.
> **No se acumula**: sale de `efectivo` y termina ahí.

`cotizarDesdeLineas` usa la constante 2,5 fija. La especificación §5.6 dice
"multiplicador editable por mueble" y la pantalla 8 lo pide editable. Falta el
parámetro.

Falta también el escalón del 50 % y 50 % (`efectivo × 1,05`): no existe ni
como constante ni como campo de `Cotizacion`. Sigue pendiente de confirmar con
Fernando, pero el campo tiene que existir con valor por defecto configurable.

---

## Prolijidad

### 8 · Constantes y funciones repartidas

> **RESUELTO** en `84c9626` (tarea 1.1), salvo `HOLGURA_FRENTE`, que se agregó
> en `b6a6ff1`.

- `redondearMediaPlaca` está duplicada, idéntica, en `motor.ts` y en `corte.ts`
- `KERF` vive en `corte.ts` aunque figura en la tabla de constantes de
  `CLAUDE.md` y de la especificación §5.1, donde el resto está en `dominio.ts`
- `ALTO_PUERTA_TRES_BISAGRAS = 100` está hardcodeado, pero la especificación
  §9 lo lista como pendiente y sin número. Marcarlo como provisional donde se
  define y agregarlo a la tabla de constantes

### 9 · Trampas heredadas del cálculo por área

> **RESUELTO** en `84c9626` (tarea 1.1).

`PLACA_AREA` en `dominio.ts` y `factorAprovechamiento?` en `Mueble` no se usan
en ningún lado. Son restos de la versión anterior, la que `CLAUDE.md` prohíbe
de forma explícita: *"nunca dividiendo área por área"* y _"no un factor
inventado"_.

Mientras existan, alguien los va a usar. Borrarlos al portar.

### 10 · Faltan los valores por defecto por tipo de cuerpo

> **RESUELTO** en `395c043` (tarea 1.3). `cuerpoPorDefecto(id, tipo, ancho)`.
> Los cuatro de §6.5 salen del documento; `estanteria` y `esquinero` no están
> en ninguna parte y quedan marcados como suposición en el código.

`cuerpoVacio` devuelve todo en cero. Los defaults de §6.5 (puertas → 2 puertas
y 1 estante, cajonera → 3 cajones, bajo pileta → sin fondo, hueco → sin piso)
no están en ninguna parte del código.

Van en el motor, no en la interfaz: son reglas del dominio y así quedan
testeadas.

---

## Huecos de los documentos que el hito 1 destapa

- ~~`SnapshotCalculo` se referencia en `Presupuesto` y no está definido en
  ningún lado~~ · **RESUELTO** en `6aff908` (tarea 2.1). Definido en
  `src/datos/tipos.ts`. Congela por mueble la cotización, el consumo de placas,
  los herrajes y el texto de la descripción, más los totales del presupuesto, el
  total que Fernando decidió cobrar y las constantes vigentes al congelar. La
  regla para decidir qué entra: si un cambio posterior en otra tabla o en una
  constante del motor podría mover el número, el número va guardado.
- ~~`ItemPrecio.actualizadoEn` está en la especificación §4.4 y no en
  `precios.ts`~~ · **RESUELTO** en `3a0249e` (tarea 2.1). Los trece ítems
  arrancan en `2025-06-01`: toda la lista del cuaderno es de la misma fecha. El
  ajuste general lo actualiza, salvo en los ítems en 0, que siguen viejos a
  propósito para que la pantalla 9 los siga marcando en rojo.
- ~~El ítem `kit` (100.000) está en el cuaderno y en las preguntas, pero no en
  `LISTA_CUADERNO`~~ · **RESUELTO** en `3a0249e` (tarea 2.1). Entró con confianza
  `pendiente` y el origen diciendo que aparece una sola vez y que no se sabe qué
  incluye. La lista pasa de 12 a 13 ítems.
- ~~"10 de 12 ítems inferidos" es, en realidad, 2 confirmados, 8 inferidos y
  **2 sin precio**~~ · **RESUELTO** en `749bdf7` (tarea 1.3) y actualizado en
  `3a0249e`: con el kit adentro son 13 ítems, 2 confirmados, 8 inferidos y 3
  pendientes.
- `personalizado` aparece en la grilla de pictogramas de §6.5 y no existe en
  `TipoCuerpo`
- ~~`Presupuesto` no guarda el total, pero la pantalla 1 lista "nombre, fecha,
  total y estado". Recalcularlo en cada render de la lista es caro: conviene un
  campo cacheado~~ · **RESUELTO**, ya en el código antes de esta nota —quedó
  sin tachar. `Presupuesto.totalEfectivo` (tipos.ts) es la suma cacheada, y
  `datos/totales.ts` la calcula sumando el efectivo de CADA mueble por
  separado, cada uno con su propio `multiplicadorManoObra` vía
  `cotizarMueble()` (ESPECIFICACION 5.6) — nunca combinando materiales de
  todos los muebles bajo un solo multiplicador. Confirmado leyendo el código
  en la tarea 4.2, paso 0, antes de construir la pantalla 8 encima.
- El retranqueo de 2 cm del estante (`d: prof - 2`) no está documentado en
  ningún lado
- No está dicho si la placa de fondo de 3 mm mide también 183 × 275. El
  planificador lo asume
- La numeración de los bloques del cuaderno no coincide: `ANALISIS-CUADERNO.md`
  los llama Foto 2 y Foto 3 bloques 1 a 3; los tests los llaman bloque 1 a 4 en
  otro orden. Unificar como Caso 1 a 4, con la foto de origen al lado

---

## Lo que está bien y no hay que tocar

- La cadena de precios reproduce los cuatro bloques del cuaderno exactos, y la
  escalera de Daniela Jerez también
- La aritmética completa de `ANALISIS-CUADERNO.md` fue recalculada y cierra,
  incluidos los porcentajes de varios
- El planificador de corte da 43 %, 59 % y 53 % de aprovechamiento en el mueble
  de ejemplo, dentro del rango 43-68 % que declara la especificación
- El redondeo a media placa y las sugerencias de redondeo hacia abajo se
  comportan como el cuaderno
