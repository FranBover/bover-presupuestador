# Decisiones técnicas

Lo que ya está decidido y no se vuelve a decidir en cada tarea. Si algo acá
choca con lo que Claude Code quiere hacer, gana este documento: que lo avise
antes de cambiarlo.

Complementa a `CLAUDE.md`, que tiene las reglas del dominio. Este tiene las
del stack.

Última revisión: agosto 2026, al cerrar el hito 0.

---

## 0. Cómo se trabaja con Claude Code

**El primer comando de cada tarea es `git status`, y si hay algo sin commitear,
se commitea antes de tocar nada.** No al final: al principio.

En el hito 0 se perdió el alineado en columna de 21 comentarios de
`ESPECIFICACION.md` §4.2 porque `npm run format` corrió antes de que existiera
el `.prettierignore` y antes de que existiera el repositorio. No había con qué
volver atrás. El archivo se restauró desde otra copia, pero la lección queda.

Un commit por hito, como mínimo. Los hitos largos van commiteados por tarea.

`npm run format` toca **solo `src/`**. El `.prettierignore` excluye los `.md` y
los archivos del motor. Prettier reformatea el contenido de las cercas de
código dentro del Markdown, así que un `format` suelto arruina los ejemplos de
la especificación sin cambiar una sola palabra.

### Los archivos binarios se verifican contra el repo, nunca contra una copia

Dos afirmaciones de este documento sobre el logo salieron mal por revisar la
copia que estaba en el conocimiento del proyecto de Claude en vez del archivo
del repositorio. Los `.md` sobreviven la ida y vuelta intactos —
`ESPECIFICACION.md` se restauró byte a byte desde ahí — pero **las imágenes se
transcodifican**: la copia llegó como JPEG aplanado sobre blanco, con otro alto
y con el nombre normalizado sin guiones.

Cualquier afirmación sobre formato, transparencia, dimensiones o nombre de un
binario se comprueba en el repositorio, con el archivo en la mano.

### Cuando se reemplaza un archivo a mano, se verifica el tamaño

La fuente de íconos nueva se copió a la raíz en vez de a `public/`, y la vieja
de 166 KB siguió ahí. Se detectó recién al regenerar. Un `ls` con el tamaño
esperado, en la ruta esperada, lo habría cortado en el momento.

### La unidad pura es la frase, no el número

Los tres defectos que aparecieron recorriendo la pantalla 9 en la tarea 2.3 no
eran errores de lógica: `$38500` sin formatear y *"se pierden 1 cambio"* eran
**errores de cableado**. La función de formato existía y no se llamó; la
concordancia de plural nunca se había extraído.

Con `formatearPesos()` suelto siempre queda algún lugar donde alguien no la
llamó. Con `mensajeDeDescarte()` que devuelve la oración completa, el error no
puede existir.

**Si un texto tiene un número adentro, o cambia de forma según una cantidad, se
arma en una función pura y se testea entero** — el texto completo esperado, no
los pedazos. Va en un `textos.ts` al lado de la pantalla y corre en
`environment: 'node'`, sin librería de componentes.

---

## 1. Versiones fijadas

Verificadas contra el registro de npm en agosto de 2026. Se instalan con estas
versiones exactas, sin `^`.

### Runtime

| Paquete | Versión | Nota |
|---|---|---|
| react / react-dom | 19.2.8 | |
| react-router-dom | 7.18.2 | |
| zustand | 5.0.15 | |
| dexie | 4.4.5 | |
| @react-pdf/renderer | 4.9.0 | entra en la tarea 4.1, con carga diferida — ver §6 |

### Desarrollo

| Paquete | Versión | Nota |
|---|---|---|
| node | ≥ 22 | probado con 24.11.0 |
| vite | 8.2.2 | |
| @vitejs/plugin-react | 6.1.0 | el único que soporta Vite 8 |
| typescript | 5.9.3 | **no 7.x**, ver abajo |
| tailwindcss | 4.3.3 | config CSS-first, no hay `tailwind.config.js` |
| @tailwindcss/vite | 4.3.3 | |
| vite-plugin-pwa | 1.3.0 | |
| @vite-pwa/assets-generator | 1.0.2 | |
| workbox-build | 7.4.1 | peer **no opcional** de vite-plugin-pwa |
| workbox-window | 7.4.1 | peer **no opcional** de vite-plugin-pwa |
| vitest | 4.1.11 | `environment: 'node'` |
| eslint | 9.39.5 | **no 10.x**, ver abajo |
| typescript-eslint | 8.68.0 | |
| eslint-plugin-react-hooks | 7.1.1 | |
| eslint-plugin-react-refresh | 0.5.4 | |
| eslint-config-prettier | 10.1.8 | |
| prettier | 3.9.6 | `endOfLine: "lf"` |
| globals | 17.11.0 | |
| @types/react | 19.2.18 | |
| @types/react-dom | 19.2.5 | |
| @types/node | 22.20.1 | solo para `vite.config.ts`; ver §7 |
| fake-indexeddb | 6.2.5 | solo para los tests de `src/datos/` |
| @testing-library/react | 16.3.2 | |
| @testing-library/user-event | 14.6.6 | |
| @testing-library/jest-dom | 7.0.1 | |
| jsdom | 30.0.1 | **no happy-dom**, ver abajo |

`@react-pdf/renderer` entró en la tarea 4.1. Se agrega más adelante: `three`
(hito 5).

Versión verificada contra el registro de npm el 1 de septiembre de 2026:
**4.9.0** es la que el propio `npm view @react-pdf/renderer dist-tags` marca
como `latest`, publicada cinco días antes. El changelog de la 4.7 a la 4.9 no
trae cambios rotos ni nada de iOS o Safari: la 4.7 metió un motor de paginación
opcional (no se usa acá), la 4.8 cambió el `pdfkit` interno por el oficial —de
adentro, no toca la API pública— y la 4.9 solo suma un modo de conformidad
PDF/A que tampoco se usa. Trae sus propios tipos (`@react-pdf/types`), así que
no hace falta un paquete `@types/` aparte.

**`dexie-react-hooks` no está y no entra todavía.** Existe y es tentador, pero
primero hay que ver cómo queda el cableado con el store de Zustand que ya
existe, en la tarea 2.2, antes de sumar una segunda vía de acceso a los datos.

Para los tests alcanza con importar `fake-indexeddb/auto`: instala los globales
que Dexie necesita y funciona con `environment: 'node'`. **No hay que pasar
Vitest a jsdom.**

### Por qué la librería de componentes entra recién en el hito 3

Se la negó a propósito en las tareas 2.3 y 2.4. El motivo de que entre ahora es
la lección de la 2.3: **los tres defectos que aparecieron recorriendo la pantalla
no eran de lógica sino de cableado.** Extraer la frase entera a una función pura
—§0— resolvió la mitad. La otra mitad —un `inputMode` mal puesto, un campo que no
se ve, un botón que no navega— necesita montar el componente.

Entra en la **pantalla 1, que es tranquila**, para que esté probada antes de que
la necesite la pantalla 4, que es la de mayor riesgo del proyecto.

`jsdom` y no `happy-dom`: es más lento pero más compatible, y acá se montan React
Router y Dexie juntos.

**El entorno por defecto sigue siendo `node`.** Los tests de componente llevan
`// @vitest-environment jsdom` arriba del archivo. Doscientos y pico de tests
puros no tienen por qué pagar el costo de montar un DOM.

Los ayudantes están en `src/pruebas/montar.tsx`: `montarRuta` arma un
`createMemoryRouter` y espera al loader, y `limpiarBase` vacía las cuatro tablas
entre test y test, porque los componentes importan el `db` singleton.

**Un hallazgo del primer test:** jsdom no trae `ResizeObserver`, y la barra
medida de la 2.4 lo usaba sin guarda, así que la pantalla entera se caía. Ahora
mide una vez y sigue si no está. Safari lo tiene desde 13.1 y en el teléfono de
Fernando no falta, pero quedarse sin medir es un espaciador desactualizado y
tirar es la pantalla en blanco.

### Por qué no las últimas

Ya existen TypeScript 7 y ESLint 10. No los usamos: `typescript-eslint@8.68.0`
declara `typescript: ">=4.8.4 <6.1.0"`, así que TypeScript 7 rompe el linteo.
Cuando typescript-eslint 9 esté estable se revisa.

### El aviso de `npm audit`

`npm audit` marca vulnerabilidades altas en `sharp` (CVE de libvips), que entra
por `@vite-pwa/assets-generator`. **Se deja como está.** Es dependencia de
desarrollo, no viaja al bundle, y solo se ejecuta al correr `generar-iconos`,
que pasa una vez por año. El arreglo automático bajaría `vite-plugin-pwa` a
0.18.2 y rompería todo lo demás.

**Nunca correr `npm audit fix --force` en este proyecto.**

### Dos trampas de estas versiones

**Tailwind 4 no tiene `tailwind.config.js`.** La configuración va en CSS con
`@theme`. Cualquier tutorial que diga `content: [...]` es de Tailwind 3.

**React Router 7 tiene tres modos.** Usamos el *modo datos*:
`createBrowserRouter` + `RouterProvider`. Prohibido `@react-router/dev`,
prohibido `react-router.config.ts`, prohibido cualquier cosa con SSR.

---

## 2. Rutas

Nueve pantallas en la especificación, **siete rutas** en ocho patrones.
Contenido y Vista 3D no son pasos del flujo: §6.4 dice que Contenido se abre desde Cuerpos y §6.7 dice
que la 3D es un botón disponible desde Cuerpos en adelante.

| Ruta | Pantalla |
|---|---|
| `/` | 6.1 Inicio |
| `/presupuesto/:idPresupuesto/cliente` | 6.2 Cliente |
| `/presupuesto/:idPresupuesto/mueble` | 6.3 Mueble, creando uno nuevo |
| `/presupuesto/:idPresupuesto/mueble/:idMueble` | 6.3 Mueble |
| `/presupuesto/:idPresupuesto/mueble/:idMueble/cuerpos` | 6.4 Cuerpos |
| `/presupuesto/:idPresupuesto/mueble/:idMueble/terminaciones` | 6.6 Terminaciones |
| `/presupuesto/:idPresupuesto/resumen` | 6.8 Resumen |
| `/precios` | 6.9 Precios |

La 6.3 aparece dos veces porque es la misma pantalla con y sin `:idMueble`:
sin id está creando el mueble, con id lo está editando. Un presupuesto sin
muebles no tiene ningún id que poner en la URL, y es el caso al que la fila de
la pantalla 1 tiene que poder llevar. Ver §7.

Cualquier otra ruta redirige a `/` con `<Navigate replace>`.

### Las dos superpuestas van por parámetro de búsqueda

| Parámetro | Abre |
|---|---|
| `?cuerpo=<idCuerpo>` | 6.5 Contenido, como hoja sobre la pantalla actual |
| `?vista=3d` | 6.7 Vista previa 3D, a pantalla completa |

**Por qué así y no como modal de estado.** El gesto de volver de iOS cierra la
hoja en vez de sacar a Fernando de la pantalla. Es la diferencia entre tocar un
cuerpo por error y perder el paso.

Verificado en el hito 0 con `history.back()` en Chrome de escritorio, y otra vez
en la tarea 2.4 **con contenido de verdad**: el historial de precios en
`?historial=1`. Volver cierra la hoja y deja la pantalla de precios exactamente
donde estaba, con su scroll y sus cambios sin guardar.

**Falta verificarlo con el deslizamiento desde el borde en el iPhone**, que es el
gesto real. Si ahí no cierra la hoja, esta decisión se revisa antes del hito 3.

La hoja en sí es `src/superpuestas/Hoja.tsx`, y resuelve una sola vez lo que
toda superpuesta necesita: montar según el parámetro, cerrar quitándolo, no
desmontar la pantalla de abajo, `max-h-[85dvh]`, que scrollee solo el contenido
con `overscroll-contain`, y el área segura. La pantalla de cuerpos abre dos
hojas y no tiene que resolver nada de esto.

Las URL no se escriben a mano en ningún componente: salen de las funciones y
los patrones de `src/rutas/rutas.ts`.

---

## 3. PWA e iOS

- `registerType: 'autoUpdate'`. Fernando nunca ve un cartel de "hay una versión
  nueva" parado en la cocina de un cliente.
- `display: 'standalone'`, `orientation: 'any'`.
- `theme_color: '#0C6C3C'`, `background_color: '#FFFFFF'`.
- `navigateFallback: '/index.html'` en Workbox, más el rewrite del hosting
  (`vercel.json` y `public/_redirects`), porque la primera carga de una URL
  profunda ocurre antes de que exista el service worker.
- `apple-touch-icon` declarado en el `index.html`: iOS ignora los íconos del
  manifest para la pantalla de inicio.
- `viewport-fit=cover` más `env(safe-area-inset-*)`, aplicado en `Marco.tsx`.
- `globIgnores: ['**/icono-fuente*.png']`: la fuente de los íconos, 62 KB, no
  se precachea.
- La instalación en iOS solo funciona desde Safari, no desde Chrome.

### La barra fija contra el teclado

El patrón vive en `src/componentes/barra.ts` y lo usa cualquier pantalla pidiendo
`<Marco barra={…}>`. **La pantalla 4 lleva la barra de total en vivo, que es la
misma estructura**, así que conviene tenerlo resuelto en un solo lugar.

Tres mecanismos:

- **El espacio del contenido sale de medir la barra.** Un `ResizeObserver`
  escribe el alto real en `--alto-barra` y el contenido reserva eso. El
  espaciador fijo de 96 px de la 2.3 se rompía en cuanto la barra crecía.
- **`interactive-widget=resizes-content` en el meta de viewport.** Donde el
  navegador lo soporta, el viewport de layout se achica al abrir el teclado y una
  barra en `fixed; bottom: 0` queda arriba de él sola. **Safari de iOS no lo
  soporta**: se comporta como `resizes-visual`, achica el viewport visual y deja
  el de layout igual, con lo cual la barra queda detrás del teclado.
- **`visualViewport` es el mecanismo real.** La barra se apoya en
  `bottom: var(--teclado)`, y ese número sale de
  `window.innerHeight − vv.height − vv.offsetTop`. `offsetTop` entra en la cuenta
  porque Safari desplaza la página por su cuenta al abrir el teclado. Donde el
  meta funciona, la cuenta da 0 y esto no hace nada: los dos caminos conviven.

Hay un `UMBRAL_TECLADO = 100` px para no confundir el teclado con la barra de
Safari apareciendo, que también mueve el `visualViewport` unos 50. **Es un número
sin verificar en el teléfono.**

Al enfocar un campo se lo centra con `scrollIntoView({ block: 'center' })` y
300 ms de espera, porque el scroll propio de Safari lo deja justo donde está la
barra.

**Nada de esto está probado en un iPhone.** Todo se escribió desde Chrome de
escritorio, y el punto entero del patrón es un dispositivo que no tenemos acá.
La lista de qué mirar está en `informes/2.4.md`.

### El teléfono de Fernando

**iPhone 16, iOS 26.** Muy por encima del Safari 16.4 que pide Tailwind 4, así
que la elección queda confirmada y no hay plan B que preparar.

### Íconos

La fuente es `public/icono-fuente.png`, 1024 × 1024, 62 KB: la marca de la hoja
sobre `#0C6C3C` a sangre, con paleta adaptativa. Se eligió la marca sola y no el
logotipo completo porque a 60 × 60 px "BOVER MADERAS" en dos renglones no se
lee, y porque el verde pleno se encuentra de un vistazo entre los otros íconos.

Se generan con `@vite-pwa/assets-generator` desde `pwa-assets.config.ts`, con
el preset `minimal-2023` **pisado en los seis tamaños**: `padding: 0` y
`background: '#0C6C3C'`.

Dos cosas del generador que conviene tener anotadas, porque no están en su
documentación y se descubrieron leyendo el código:

- El resolver aplica `padding ?? 0.3` a **todos** los tipos de asset, no solo
  al maskable y al apple-touch. Sin pisarlo, los seis salen con marco.
- `generateTransparentAsset` cablea el lienzo en alfa 0 e **ignora** el
  `background` que se le pase. Lo que deja verdes de borde a borde a
  `pwa-64/192/512` es el `padding: 0` sobre una fuente cuadrada. El
  `background` queda declarado igual por si la fuente deja de ser cuadrada.

Verificado recorriendo el borde de 1 px de los seis archivos: cada píxel en
`rgba(12,108,60,255)`, alfa 255 en toda la imagen, y entre 17 % y 28 % de
píxeles interiores distintos del verde, que es la hoja.

### Los logotipos

En el repositorio hay dos, y no son intercambiables:

| Archivo | Qué es | Para qué |
|---|---|---|
| `recursos/originales/logo-bover-maderas-transparente.png` | PNG real, 1008 × 381, RGBA, transparencia genuina | **el bueno.** Encabezado del PDF del hito 4 |
| `public/icono-fuente.png` | 1024 × 1024, marca sola sobre verde | íconos de la PWA |

Ninguno de los dos logotipos completos sirve como fuente de íconos: son
apaisados y el manifest los quiere cuadrados. Por eso el ícono usa la marca
recortada.

> Nota histórica, para que no se vuelva a discutir. Una versión anterior de
> este documento decía que el logotipo era "un JPEG con extensión .png, sin
> transparencia" y lo llamaba `logobovermaderastransparente.png`. Las dos cosas
> eran falsas: describían la copia transcodificada del conocimiento del
> proyecto, no el archivo del repositorio. Ver §0.

---

## 4. Paleta

Los neutros vienen del prototipo 3D, el acento es el verde de marca. El
`#2d6a4f` del prototipo queda descartado.

| Token | Valor | Uso |
|---|---|---|
| `--color-verde` | `#0C6C3C` | acento, marca, acciones principales |
| `--color-marron` | `#3C1808` | marca, títulos del PDF |
| `--color-papel` | `#F7F6F3` | fondo |
| `--color-tinta` | `#1A1917` | texto |
| `--color-tinta-2` | `#6B6862` | texto secundario |
| `--color-tinta-3` | `#9A968E` | texto terciario, etiquetas |
| `--color-linea` | `#E0DDD6` | separadores |
| `--color-alerta` | `#A4161A` | precios vencidos y sin cargar, confirmaciones destructivas |

`--color-alerta` se eligió en la tarea 2.3 y **es el rojo del proyecto: no
inventar otro**. Contraste 7,2:1 sobre el papel `#F7F6F3`, o sea AAA para texto
normal — esto se lee en un taller, con luz de sol y de reojo. Es de la misma
familia que el marrón de marca, así que no pelea con la paleta.

**El color solo nunca alcanza.** Todo lo que se marca en rojo lleva además una
palabra: "Desactualizado", "Sin precio cargado", "A confirmar".

Ninguna zona tocable mide menos de 44 × 44 px.

---

## 5. Dónde vive cada tipo

El motor y la aplicación tienen modelos parecidos pero no iguales. En el hito 0
no se definieron los tipos del dominio: el store guarda identificadores y nada
más.

Esto ya está resuelto, en el hito 2, y **no como decía este párrafo**. No se
unificaron en un tipo: se separaron en dos, con un puente explícito en el medio.

| | |
|---|---|
| `Mueble` de `src/motor/dominio.ts` | lo que el motor sabe calcular. `exteriorRevestido: boolean` |
| `MuebleGuardado` de `src/datos/tipos.ts` | lo que se guarda y se imprime. `id`, `arquetipo`, `acabadoInterior`, `acabadoExterior`, `llevaZocalo` |
| `TramoGuardado` de `src/datos/tipos.ts` | el `Tramo` del motor más `anchoEspacio`, el ancho de la pared |
| `src/datos/conversion.ts` | el puente. Funciones puras que reciben el catálogo de acabados como parámetro |

**Por qué separados y no unificados.** Un tipo único obligaba a una de dos cosas:
o el motor pasa a conocer el catálogo de acabados —y deja de ser puro, que es la
regla de `CLAUDE.md` que no se toca—, o el mueble guardado pierde los acabados y
se queda con el booleano, y entonces el acabado no se puede ni mostrar ni
imprimir. Las dos son peores que un puente de cuarenta líneas.

El puente resuelve el exterior con `exteriorRevestido = !acabado.esBlanco`.

**El tramo se separó igual, y en la tarea 3.3.** `anchoEspacio` estaba en el
mueble y se mudó al tramo, porque un mueble en esquina tiene dos paredes con dos
anchos distintos y el contador de la pantalla 4 es una cuenta por tramo. Al
mudarlo había dos lugares donde ponerlo, y se eligió el de la aplicación: el
motor **no lee el ancho de la pared**, calcula el ocupado con `anchoOcupado` y
nada más. Un campo que el motor no usa, adentro del motor, es la primera grieta
por donde se cuela la aplicación. `TramoGuardado extends Tramo`, así que la
conversión sigue pasando los tramos tal cual y ni se entera.

De paso: ponerlo en el `Tramo` del motor obligaba a tocar los dieciséis literales
de tramo de `motor.test.ts` para agregarles un campo que ninguno de esos tests
mira. Eso no es el argumento, pero es una señal de que el campo no pertenece ahí.

**El acabado interior no llega al cálculo, y hay que saberlo.** El motor elige el
material con `visible && exteriorRevestido`, así que todo lo oculto se cobra como
placa blanca, siempre. El interior se guarda, se muestra y se imprime, pero no
mueve el precio. Es correcto para lo que vimos —`ANALISIS-CUADERNO.md` §5 muestra
interior blanco y exterior revestido, y es lo que le permite al cliente abaratar
sin perder el aspecto— pero si Fernando alguna vez hace el interior de un color,
el presupuesto sale por debajo del costo.

Por eso la conversión devuelve **el mueble y una lista de avisos**: un interior
que no es blanco levanta `acabado_interior_no_se_cobra`. El aviso vive en la
conversión y no en `validarMueble` porque el motor no conoce los acabados. Está
preguntado en `PREGUNTAS-FERNANDO.md`, prioridad 2.

De la especificación §4.2, `multiplicadorManoObra` fue el único campo que entró
al modelo del motor, en la tarea 1.3, porque `cotizarMueble` lo necesitaba.

La regla de `CLAUDE.md` sigue mandando: el motor es puro. Si la unificación
obliga a meterle algo de la aplicación al motor, está mal resuelta.

### Los campos de la pantalla 8, tarea 4.2

Tres campos nuevos, todos sin indexar —igual que `totalEfectivo` y
`totalAnterior`— así que entraron sin migración de esquema.

- **`MuebleGuardado.descripcion?: string`.** La descripción larga editada a
  mano. `descripcionMueble(mueble)` (motor.ts) sigue siendo el valor por
  defecto; en cuanto Fernando la toca, este campo manda y no se vuelve a
  generar. Mismo patrón que `Cliente.direccion`: un campo opcional que, si
  está, gana.
- **`Presupuesto.totalCobrado?: number`.** El campo de redondeo: lo que
  Fernando decidió cobrar. Arranca en la suma de los efectivos y es editable a
  mano. Mismo nombre que `SnapshotCalculo.totalCobrado` —que ya existía desde
  la tarea 2.1— a propósito: es el mismo concepto, uno en vivo y el otro
  congelado al emitir. Cuando la 4.3 congele el snapshot, este es el valor que
  copia.
- **`Presupuesto.totalCobradoBasadoEn?: number`.** La suma de los efectivos en
  el momento en que se guardó `totalCobrado`. Sirve para detectar cuando el
  redondeo quedó desactualizado —cambió un multiplicador, se actualizaron los
  precios—: si no coincide con la suma en vivo, la pantalla avisa y no pisa
  `totalCobrado` en silencio. Mismo patrón que `totalAnterior` con
  `totalEfectivo`.

### Los tests del motor no corren desde el repositorio

Los 14 tests pasan, pero **solo si se los arma en el layout que esperan**:
`motor.test.ts` importa `'../src/motor.ts'`, o sea que asume
`motor-presupuestos/src/` y `motor-presupuestos/test/`, como dice el README.
En el repositorio los archivos están planos en la raíz, así que la importación
no resuelve. Encima `vite.config.ts` filtra por `src/**/*.test.ts`, con lo cual
`npm test` ni siquiera los ve.

No es un error del motor: es la consecuencia de haber aplanado las carpetas.
**Se arregla solo en el hito 1**, al mover todo a `src/motor/`. Pero hasta que
`npm test` los liste, el "14 en verde" del README es una afirmación que nadie
puede comprobar corriendo un comando.

Primera tarea del hito 1: que `npm test` muestre 16 tests, no 2.

---

## 6. Peso del bundle

Línea de base al cerrar el hito 0, con las siete pantallas vacías:

```
dist/assets/index-*.js    289,31 KB
precache                   15 entradas, 317,98 KiB
```

Al cerrar la tarea 2.1 **sigue en 289,31 KB**: `src/datos/` existe con Dexie
adentro, pero todavía no lo importa ninguna pantalla, así que no entra al
bundle. El cableado es de la tarea 2.2.

Medido con un `import` temporal en `main.tsx` para saber qué va a costar
cuando entre:

```
con la capa de datos importada   389,49 KB   (gzip 124,42 KB)
precache                          15 entradas, 415,81 KiB
```

Son **+100,18 KB sin comprimir y +32,66 KB en gzip**. Es el precio de Dexie y
se paga entero en el arranque: no tiene sentido diferirlo, porque la primera
pantalla ya lista presupuestos y eso sale de la base.

Al cerrar la tarea 2.2 está en **289,51 KB**: los +0,20 KB son los dos campos de
avisos que sumó el store, que sí es código de la aplicación. La capa de datos
sigue afuera.

**Ojo con una trampa que ya se activó una vez.** A mitad de la 2.2, el bundle
saltó a 385,22 KB sin que ninguna pantalla importara la base: `presupuestoEnCurso.ts`
había empezado a importar `repositorios.ts` para un ayudante, y
`NavegacionDeAndamiaje.tsx` importa el store, así que Dexie entró por ahí. El
ayudante se movió a `src/estado/abrirPresupuesto.ts` y el store quedó importando
**solo tipos**, que se borran al compilar.

La regla que queda: **el store importa tipos de la capa de datos, nunca valores.**
Lo que toca la base vive al lado, en su propio archivo, y lo importa la pantalla
que lo necesita. Medir el bundle al cerrar cada tarea es lo que hizo visible el
salto.

### Al cerrar la tarea 2.3

```
dist/assets/index-*.js    408,52 KB   (gzip 130,07 KB)
dist/assets/index-*.css    12,49 KB   (gzip   3,39 KB)
precache                   15 entradas, 438,37 KiB
```

**Dexie entró, y esta vez por la puerta.** La pantalla 9 lee la base de verdad,
así que la capa de datos es parte del bundle inicial y corresponde que lo sea.
No confundir con el salto de la 2.2, que era un import de valores colado por el
store.

Contra los 289,51 KB de la 2.2 son **+119,01 KB**. De esos, unos 100 KB son
Dexie —lo medido en la 2.1— y el resto, unos 19 KB, es la pantalla: siete
componentes, el módulo de lógica y `useBlocker` de React Router.

El CSS pasó de 8,42 a 12,49 KB porque Tailwind genera las clases que la pantalla
usa. Crece con cada pantalla nueva y después se aplana.

**Sigue sin haber carga diferida y todavía está bien.** Las dos bibliotecas
pesadas que faltan, `three` y `@react-pdf/renderer`, son las que van diferidas.
Dexie no: la pantalla 1 ya lista presupuestos y eso sale de la base.

### Al cerrar la tarea 2.4

```
dist/assets/index-*.js    411,87 KB   (gzip 131,46 KB)
dist/assets/index-*.css    13,73 KB   (gzip   3,62 KB)
precache                   15 entradas, 443,21 KiB
```

**+3,35 KB** contra la 2.3, y eso incluye cuatro patrones nuevos: la barra
medida con `ResizeObserver`, el manejo del teclado, la hoja superpuesta común y
el módulo de textos. Es barato porque casi todo reemplaza código que ya estaba,
y porque `textos.ts` deja de duplicar frases armadas a mano en cada componente.

### Al cerrar la tarea 3.1

```
dist/assets/index-*.js    417,97 KB   (gzip 133,04 KB)
dist/assets/index-*.css    17,46 KB   (gzip   4,16 KB)
precache                   15 entradas, 452,81 KiB
```

**+5,66 KB** contra el cierre del hito 2, y es la pantalla 1 entera: el loader,
la lista, el buscador, los dos estados del botón y el aviso de precios. Ninguna
dependencia nueva entra al bundle — las cuatro de test son de desarrollo.

El CSS sigue creciendo, +3,73 KB, porque Tailwind genera las clases que cada
pantalla nueva usa por primera vez. Se va a aplanar.

Con las cuatro reglas de comportamiento que cerraron la tarea —el descarte del
borrador vacío, la navegación de la fila, el recálculo adelantado y el aviso de
que no se puede calcular— queda en **426,55 KB (gzip 136,03 KB)**, o sea
**+8,58 KB** más. El CSS no se movió: son reglas, no pantalla.

### Al cerrar la tarea 3.2

```
dist/assets/index-*.js    435,13 KB   (gzip 138,55 KB)
dist/assets/index-*.css    17,67 KB   (gzip   4,19 KB)
precache                   15 entradas, 469,76 KiB
```

Con los cuatro arreglos de después —el formato del teléfono, la versión del
build y la mudanza de `contar` y `formatearPesos`— queda en **435,69 KB (gzip
138,76 KB)**, o sea **+0,56 KB**. La mudanza no costó nada: es el mismo código
en otro archivo, y el empaquetador lo pone en el mismo lugar.

**+8,58 KB** contra los 426,55 del cierre de la 3.1, y es la pantalla 2 entera:
el loader, el formulario con sus seis campos, el autocompletado, el cableado del
autoguardado y el aviso del zócalo en la conversión.

Ninguna dependencia nueva. `createStore` y `useStore` salen del mismo Zustand
que ya estaba adentro por el store del presupuesto en curso, así que el store
propio de la pantalla no costó una biblioteca más.

El CSS creció apenas +0,21 KB: el formulario reusa las clases que ya generaban
la pantalla 1 y la de precios. Es la primera vez que se aplana, que es lo que se
esperaba.

### Al cerrar la tarea 3.3

```
dist/assets/index-*.js    449,70 KB   (gzip 142,53 KB)
dist/assets/index-*.css    18,01 KB   (gzip   4,29 KB)
precache                   15 entradas, 484,33 KiB
```

**+14,01 KB** contra los 435,69 del cierre de la 3.2, y es la pantalla 3 entera:
el loader, las seis tarjetas con su sello, los campos de medidas, las cuatro
ubicaciones, la esquina con su aritmética y sus textos, y el cableado del
autoguardado.

Es el salto más grande del hito, y era esperable: esta pantalla tiene más
interfaz que la 2 y además trae dos módulos puros nuevos, `logica.ts` y
`textos.ts`, con la aritmética de la esquina adentro.

Ninguna dependencia nueva. Las dos piezas que se mudaron —`SelloConfianza` y
`Campo`— no costaron nada: es el mismo código en otro archivo, y el
empaquetador lo pone en el mismo lugar. El CSS creció **+0,34 KB**: sigue
aplanado, porque la grilla de tarjetas reusa clases que ya existían.

### Al cerrar la tarea 3.4

```
dist/assets/index-*.js    459,18 KB   (gzip 145,27 KB)
dist/assets/index-*.css    19,63 KB   (gzip   4,60 KB)
precache                   15 entradas, 495,17 KiB
```

**+9,48 KB** contra los 449,70 del cierre de la 3.3. Es la primera parte de la
pantalla 4: el loader, la barra proporcional, el contador, agregar cuerpo, la
hoja de un cuerpo y el total en vivo, con sus dos módulos puros.

Menos que el salto de la 3.3 y con más pantalla adentro, por dos motivos. Uno:
la aritmética del total no es código nuevo, es el motor que ya estaba en el
bundle desde el hito 1 —esta pantalla lo llama, no lo trae—. Dos: tres piezas se
mudaron a lugares compartidos en vez de duplicarse (`interpretarMedida`,
`textoDeMedida` y `avisoDeFalla`), así que el bundle no las tiene dos veces.

El CSS creció **+1,62 KB**, que es el mayor salto de CSS del hito y el único
lugar donde esta pantalla es cara: la barra proporcional trae clases que no
existían —el rayado de lo libre, la marca de la pared, los bloques— y ninguna se
reusa de otra pantalla.

### Al cerrar la tarea 3.7 (cierra el hito 3)

```
dist/assets/index-*.js    491,01 KB   (gzip 153,95 KB)
dist/assets/index-*.css    20,70 KB   (gzip   4,78 KB)
precache                   15 entradas, 527,29 KiB
```

Contra los 459,18 / 19,63 KB de la 3.4 —la última cifra anotada acá— son
**+31,83 KB de JS (gzip +8,68 KB) y +1,07 KB de CSS (gzip +0,18 KB)**. La
comparación no es limpia: las tareas 3.5 y 3.6 no dejaron su propia cifra
anotada, así que este número incluye esas dos además de la pantalla 6. Ninguna
dependencia nueva entró en ningún punto de ese tramo.

De la 3.7 en sí es la pantalla 6 entera: seis campos, el selector de acabados
con el estado de "sin precio", y la franja de total con el motor de verdad
enchufado. `DosOpciones`, que se mudó a `componentes/`, no cuesta dos veces
por estar en otro archivo.

Eso es React, Router y Zustand. **Las dos bibliotecas pesadas que faltan van
las dos con carga diferida**, no solo Three.js:

### Al cerrar la tarea 4.2

```
dist/assets/index-*.js    501,89 KB   (gzip 156,59 KB)
dist/assets/index-*.css    20,99 KB   (gzip   4,84 KB)
precache                   17 entradas, 2.003,32 KiB
```

**+10,88 KB de JS (gzip +2,64 KB) y +0,29 KB de CSS (gzip +0,06 KB)** contra
los 491,01 / 20,70 KB de la 3.7. Es la pantalla 8 entera: seis piezas
—`Resumen.tsx`, `logica.ts`, `textos.ts`, `cargador.ts` y los dos archivos de
test— más `interpretarPesos`, que se mudó de `precios/logica.ts` a
`formato.ts` sin duplicarse. Ninguna dependencia nueva: es React, Router y el
motor que ya estaba.

El `PruebaPdf-*.js` de 1.209,62 KB sigue en su propio chunk diferido, de la
4.1: no se toca hasta la 4.3.

- `three` (hito 5), como ya dice `CLAUDE.md`
- `@react-pdf/renderer` (hito 4), que pesa parecido y solo se usa al final del
  flujo

Si alguna de las dos entra en el bundle inicial, Fernando espera de más cada
vez que abre la app para cargar un mueble. Medir el bundle al cerrar cada hito
y anotarlo acá.

### Al cerrar la tarea 4.3

```
dist/assets/index-*.js               503,19 KB   (gzip 156,99 KB)
dist/assets/index-*.css               21,03 KB   (gzip   4,84 KB)
dist/assets/DocumentoPresupuesto-*.js 1.209,45 KB (gzip 447,47 KB)
precache                              17 entradas, 2.004,46 KiB
```

**+1,30 KB de JS (gzip +0,41 KB) contra los 501,89 / 156,58 de la 4.2.** Es el
botón de la pantalla 8, su manejador, `datosMuebleParaPdf` en
`resumen/logica.ts` y el cliente que ahora trae el loader de Resumen —nada de
eso toca `@react-pdf/renderer`. El CSS no se movió de forma relevante (+0,04
KB): el botón reusa las mismas clases que ya generaban Cliente.tsx y
Cuerpos.tsx.

El chunk `DocumentoPresupuesto-*.js` reemplaza a `PruebaPdf-*.js` de la 4.1
—que se borró entero, como decía su propio comentario—: mismo tamaño dentro
del margen de ruido (1.209,45 contra 1.209,62 KB), porque es la misma
biblioteca cargando el mismo logo. Sigue sin tocar `index.js`: Resumen.tsx
llega a `pdf/DocumentoPresupuesto.tsx` con `import()`, nunca de forma
estática, así que Vite lo separa igual que hacía la ruta `lazy` del spike.

`pdf/DocumentoPresupuesto.tsx` a su vez separa el componente
(`DocumentoParticular.tsx`) de la función que genera el blob, y los tipos
puros van en `pdf/datos.ts`: es lo que le permite a `resumen/logica.ts`
importar el tipo `MueblePdf` con `import type` sin arrastrar la biblioteca a
ningún chunk que no sea el del botón — mismo patrón que "el store importa
tipos de la capa de datos, nunca valores" de más arriba en esta sección.

**Un detalle de plataforma, no de esta tarea:** `window.open()` llamado
después de un `await` —para abrir la pestaña con el PDF recién generado— lo
bloquea el navegador por no ser parte del mismo gesto del usuario. Se probó en
Chrome de escritorio durante esta tarea y pasó exactamente eso. Se arregla
abriendo la pestaña en blanco de forma síncrona con el toque y navegándola
recién cuando el blob está listo, mismo patrón que cualquier descarga
generada de forma asincrónica. Sigue pendiente confirmar si Safari de iOS
necesita el mismo tratamiento o algo más estricto.

### Al cerrar la tarea 4.4

```
dist/assets/index-*.js               506,00 KB   (gzip 157,85 KB)
dist/assets/index-*.css               21,03 KB   (gzip   4,84 KB)
dist/assets/DocumentoPresupuesto-*.js 1.213,05 KB (gzip 447,92 KB)
precache                              17 entradas, 2.010,72 KiB
```

**+2,81 KB de JS (gzip +0,86 KB) contra los 503,19 / 156,99 de la 4.3.** Es
`emitirPresupuesto` y `construirSnapshot` (`datos/repositorios.ts`,
`datos/snapshot.ts`), las dos funciones de armado de datos del PDF
(`datosPdfParticular`, `datosPdfEmpresa` en `resumen/logica.ts`) y el
manejador de "Compartir" en Resumen.tsx. Nada de eso toca
`@react-pdf/renderer`: sigue en su propio chunk. El chunk del PDF creció
+3,60 KB —`DocumentoEmpresa.tsx`, `pdf/estilos.ts` (compartido entre las dos
variantes) y los datos de la tabla— dentro de lo esperado para una plantilla
entera nueva.

**La variante Empresa reusa toda la maquinaria de la Particular.** El único
archivo nuevo con estilos propios es `DocumentoEmpresa.tsx`; `pagina`,
`encabezado`, `logo`, `titulo`, `fila`, `bloqueMueble` y el resto de las
reglas comunes se movieron a `pdf/estilos.ts` cuando dejaron de tener una sola
copia —mismo criterio que dio origen a `formato.ts`—.

**El PDF deja de leer datos en vivo y pasa a leer del `SnapshotCalculo`.**
`datosMuebleParaPdf` (4.3) se borró entera: `datosPdfParticular` y
`datosPdfEmpresa` reciben el presupuesto ya congelado y arman el documento
desde `snapshot.muebles[].cotizacion` y los totales (`efectivo`,
`bancarizado`, `tarjeta`), no desde `cotizarCadaMueble`. Las medidas y los
nombres de acabado siguen saliendo de `MuebleGuardado` en vivo, emparejados
por `muebleId`: no son números que el motor pueda mover, así que no hacía
falta sumarlos al snapshot. Verificado en el navegador para los dos tipos de
cliente: los números del PDF coinciden con los que ya mostraba la pantalla
antes de tocar "Compartir", y coinciden también en un segundo "Compartir"
sobre el mismo presupuesto —reusa el mismo snapshot, no genera uno nuevo—.

**`navigator.share` con `canShare` en `true` puede tirar igual.** Probado en
Chrome de escritorio: `canShare({ files: [...] })` daba `true` —el archivo
calificaba— pero `share()` tiró *"Failed to execute 'share' on 'Navigator':
Must be handling a user gesture to perform a share request"*. La cadena de
awaits entre el toque y el `share()` —`volcar()`, `emitirPresupuesto` escribiendo
en IndexedDB, el `import()` del chunk del PDF, `pdf(...).toBlob()`— alcanza
para que el gesto transitorio ya no cuente, algo que `window.open` tolera
mejor que `navigator.share`. Mismo síntoma que ya anotó el spike de la 4.1
con `Permission denied` en un contexto de automatización, así que puede ser
en parte un artefacto del navegador controlado por Chrome DevTools Protocol y
no algo que le pase a Fernando tocando la pantalla con el dedo —pero como es
justo el camino feliz de ESPECIFICACION 7.4, es lo primero que hay que mirar
en la prueba del iPhone real. El camino de respaldo —`canShare` en `false`—
sí se probó de punta a punta y funciona: abre la pestaña que ya estaba
esperando, con el PDF correcto.

### Al arrancar el hito 5: el componente base de la vista 3D

```
dist/assets/index-*.js                507,19 KB   (gzip 158,08 KB)
dist/assets/Escena3D-*.js              554,16 KB   (gzip 138,18 KB)
dist/assets/DocumentoPresupuesto-*.js 1.213,06 KB   (gzip 447,93 KB)
precache                               18 entradas, 2.553,08 KiB
```

**+1,19 KB de JS contra los 506,00 de la 4.4 (gzip +0,23 KB).** Three.js
—con `OrbitControls` y `RoomEnvironment`, los dos addons que usa
`vista-previa-3d.html`— entró entero en su propio chunk, `Escena3D-*.js`,
554,16 KB sin comprimir. `index.js` no se movió casi nada: lo poco que subió
son los dos botones nuevos de la pantalla 4 y el `lazy()` de React, no la
librería.

**El mecanismo es el mismo que ya separó el PDF en la 4.1.** `Vista3D.tsx`
—que vive en la pantalla 4, ver más abajo— hace
`lazy(() => import('./Escena3D.tsx'))`, y es `Escena3D.tsx` el único archivo
del proyecto que importa `three`. El `import()` no se dispara por estar
referenciado: se dispara cuando `Vista3D` renderiza de verdad al componente
lazy, y `Vista3D` corta antes con un `if` mientras `?vista=3d` no está en la
URL. Tocar "Ver en 3D" es lo único que lo pide.

**La vista 3D se mudó de `App.tsx` a `Cuerpos.tsx`.** Estaba montada arriba de
todas las rutas desde el hito 0, como placeholder ("Llega en el hito 5"), con
el mismo razonamiento que en su momento tuvo la hoja de contenido: poder
abrirse sin desmontar la pantalla de abajo. Pero ahora necesita el mueble que
se está editando para armar la escena, y ese estado vive en la pantalla, no en
la raíz del árbol — exactamente la razón por la que la hoja de contenido bajó
a `Cuerpos.tsx` en la 3.4. Sigue el mismo camino: hoy sólo la pantalla 4 la
monta, así que hoy sólo desde ahí se puede abrir.

**Render bajo demanda: el mismo `pedirRender` del prototipo**, cuadro a
cuadro con un contador de `restantes` que se apaga solo, sin
`requestAnimationFrame` en loop. `OrbitControls` dispara `'change'` mientras
dura el damping del gesto y cada evento pide otra tanda; sin tocar la escena,
no hay ningún cuadro pedido y el render se queda apagado.

**La cámara y la sombra salen de la caja envolvente real, no de números fijos.**
El prototipo probó un solo bajo mesada de 180×74×56 y centró el grupo entero
con `mueble.position.set(-total/2, 0, -profundidad/2)`, un truco que solo
funciona para ESE mueble. Acá el mismo truco se generaliza calculando la caja
envolvente de las piezas que devuelve `piezasDeMueble()`, porque la pantalla 3
tiene seis arquetipos de tamaños bien distintos —un placard alto no entra en
el encuadre pensado para una alacena baja—.

### Al cerrar la interactividad del hito 5: despiece, aislar y puertas

```
dist/assets/index-*.js                507,19 KB   (gzip 158,08 KB)
dist/assets/Escena3D-*.js              560,22 KB   (gzip 140,50 KB)
dist/assets/DocumentoPresupuesto-*.js 1.213,06 KB   (gzip 447,93 KB)
precache                               18 entradas, 2.561,75 KiB
```

**`index.js` no se movió ni un byte.** Las tres funciones nuevas —despiece,
aislar, puertas— viven enteras en `Escena3D.tsx`, así que el costo entero
—+6,06 KB sin comprimir, +2,32 KB en gzip— cae en su chunk, que ya estaba
diferido. Nada de esto pesa hasta que Fernando toca "Ver en 3D".

**Los tres controles flotan sobre el canvas en una sola tarjeta**, anclada
abajo con `pointer-events-none` en el contenedor y `pointer-events-auto` en la
tarjeta: así el área vacía arriba de la tarjeta sigue dejando pasar el
arrastre de OrbitControls. Verde para lo que se elige de forma inmediata —el
despiece y la sección aislada, misma paleta que el resto de la app— y marrón
para el interruptor de puertas, que es el único control que dispara una
animación en vez de un cambio en el momento: conviene que se note distinto de
un vistazo.

**El despiece y el aislar mueven el `Object3D` de cada pieza directo, sin
animar.** Un registro armado una sola vez —`{ objeto, posOriginal, direccion
}` por pieza— alcanza: `aplicarDespiece(k)` hace
`objeto.position.copy(posOriginal).addScaledVector(direccion, k * escala)`
y `aplicarAislado(id)` pone `objeto.visible`. El slider ya entrega el
movimiento suave arrastrando —dispara un `input` por cada pixel que se mueve
el dedo—, así que agregarle una animación propia hubiera sido una segunda
capa de suavizado encima de la primera. `escala` sale del mismo `radio` que ya
enmarca la cámara, para que un placard no despiece 62 cm fijos —el número del
prototipo— y una alacena chica no se quede sin efecto.

**Abrir una puerta sí anima, y con reloj propio, no con cuadros.** Es la
regla crítica del hito: nunca puede seguir corriendo después de que la puerta
termina de abrirse. `animarPuerta` guarda el momento de arranque
(`performance.now()`) y en cada cuadro calcula `t` contra
`DURACION_PUERTA_MS`; en `t = 1` dejar de pedir el próximo cuadro alcanza para
apagar el loop solo, sin depender de un contador como el de `pedirRender`.
Tocar la misma puerta a mitad de camino cancela la animación en curso y
arranca la nueva desde el ángulo en el que estaba —no desde 0 ni desde el
extremo— así que no hay un salto visible si Fernando la toca dos veces
rápido.

**La bisagra no es un dato del motor: es una suposición para el dibujo**, del
mismo espíritu que `ALTO_PUERTA_TRES_BISAGRAS`. Con dos o más puertas en la
misma sección, cada una gira hacia afuera de esa sección —la de más a la
izquierda hacia la izquierda, la de más a la derecha hacia la derecha—, que es
como se arma un mueble de dos puertas de verdad. Con una sola puerta no hay
"afuera de la sección": se compara contra el centro de TODO el mueble, para
que una puerta en la punta izquierda abra hacia la izquierda y no hacia el
pasillo del medio. Verificado en el navegador con una sección de una puerta y
otra de dos: las tres bisagras terminaron donde se esperaba, sin pedir nada
raro.

**Tocar una puerta usa `click` sobre el canvas, no `pointerdown`.**
OrbitControls ya escucha el mismo canvas para arrastrar la cámara; con
`pointerdown` cada intento de girar la vista sobre una puerta hubiera
disparado también el raycast. `click` sólo llega cuando el gesto no se movió
lo bastante como para contar como arrastre, así que las dos interacciones
conviven sin pisarse.

### Al cerrar el hito 5: acabado real y captura al PDF

```
dist/assets/index-*.js                507,50 KB   (gzip 158,15 KB)
dist/assets/Escena3D-*.js              564,47 KB   (gzip 142,02 KB)
dist/assets/DocumentoPresupuesto-*.js 1.213,29 KB   (gzip 447,98 KB)
precache                               18 entradas, 2.566,43 KiB
```

**`index.js` sube 0,31 KB, ruido.** Es el handler nuevo de Cuerpos.tsx
(`guardarCaptura3D`) y `conCapturaVista3D` en cuerpos/logica.ts —dos líneas
reales—, no una librería. El resto —el `TextureLoader`, la caché de
materiales, `capturarPNG`— cae entero en `Escena3D-*.js`, que ya estaba
diferido: +4,25 KB ahí, cero acá. El chunk del PDF también subió un poco
(+0,23 KB): son los dos `<Image>` condicionales de las plantillas, no
`@react-pdf/renderer` de nuevo.

**El color de la placa revestida ya no es un tono fijo: es el `colorHex` del
acabado exterior de verdad.** Antes `COLOR_POR_MATERIAL` pintaba las tres
placas —blanca, revestida, fondo— con tres números fijos, sacados del
prototipo. Ahora solo la blanca y la de fondo siguen fijas —CLAUDE.md y §5 de
este documento: el interior se cobra blanco siempre, así que pintarlo con el
acabado interior real mostraría un color que no es el que se está
cobrando—. La revestida sale de `acabadoExterior.colorHex`, que
`Cuerpos.tsx` resuelve con el mismo `.find` que ya usaba
`exteriorEsRevestido`. Probado con Grafito (`#3C3C3E`) en vez del tono de
respaldo (`#A87F4E`, que seguía viéndose si el id no se encontraba): el
mueble salió gris oscuro de verdad, no marrón.

**La textura no tiene ningún dato real todavía para ejercitarse.** Los
cuatro acabados de la semilla no traen `texturaUrl` —está anotado en §1—, así
que hoy siempre se toma el camino del color plano. El código igual carga el
`TextureLoader` de forma diferida y asíncrona, con `pedirRender()` en el
callback, para que el día que un acabado traiga una imagen no haga falta
tocar `Escena3D.tsx` de nuevo. Con `crossOrigin: 'anonymous'` puesto de
antemano: sin eso, una textura servida desde otro origen deja el canvas
"tainted" y el punto siguiente —`capturarPNG`— tira `SecurityError` al leer
el buffer.

**Un material por tipo de placa, no uno por pieza.** Con la caché de acabados
entrando, era el momento de sacar la duplicación que ya tenía el puerto: cada
pieza armaba su propio `MeshStandardMaterial` con los mismos tres juegos de
parámetros. Ahora hay a lo sumo tres —blanca, revestida, fondo— y se
comparten. Efecto colateral bueno: la textura, cuando exista, entra una sola
vez en vez de N.

**Captura del canvas: renderizar de nuevo, sincrónico, justo antes de leer
—nunca `preserveDrawingBuffer: true`.** Es la nota técnica que pidió la
tarea. El renderer no lo activa porque duplica memoria de video en cada
cuadro de toda la sesión, no solo cuando hace falta capturar. La alternativa
—forzar `renderer.render(scene, camera)` inmediatamente antes de
`canvas.toDataURL('image/png')`, dentro del mismo handler sincrónico— deja el
buffer con contenido fresco en el mismo tick en el que se lee, así que nunca
se ve negro. Probado en el navegador: el PNG capturado con Grafito puesto
pesa ~104 KB en base64 y arranca con la firma real de PNG
(`data:image/png;base64,iVBORw0K...`), no con un cuadro vacío.

**La captura se guarda en `MuebleGuardado`, no en el store de Zustand.** El
pedido original decía "estado global (Zustand)", pero el único store de la
aplicación —`usePresupuestoEnCurso`— documenta desde el hito 0 que guarda
qué está abierto, no el contenido: `abrirPresupuesto`/`cerrarPresupuesto` lo
reinician entero, así que una imagen guardada ahí no sobrevive a salir de la
pantalla, y el Resumen —que arma el PDF— ni siquiera lee ese store, lee el
`Presupuesto` del loader. Guardarla en el store hubiera parecido andar en la
pantalla y perderse en cuanto Fernando tocara "Ir al resumen".

En cambio `capturaVista3D` entró como campo opcional de `MuebleGuardado`
—mismo lugar que `descripcion`—, así que se persiste con el autoguardado que
ya existe: `guardarCaptura3D` en Cuerpos.tsx llama al mismo
`store.setState({ mueble: ... })` que cualquier otro cambio del mueble, cero
código nuevo de guardado. Y **no pasa por el `SnapshotCalculo` congelado**:
va al PDF en vivo, emparejada por `muebleId` en `mueblesParaPdf`
(resumen/logica.ts), exactamente como ya viajaban la descripción y los
nombres de acabado —§6, tarea 4.3—. La razón es la misma: no es un número que
el motor pueda mover, así que freezarla no suma nada, y este campo en
particular ni siquiera es algo que el motor conozca.

### Sesión de pulido: precios sin aviso, resumen sin salida, y el mueble en L

```
dist/assets/index-*.js                509,92 KB   (gzip 158,64 KB)
dist/assets/Escena3D-*.js              565,84 KB   (gzip 142,57 KB)
dist/assets/DocumentoPresupuesto-*.js 1.213,29 KB   (gzip 447,99 KB)
precache                               18 entradas, 2.570,30 KiB
```

**+2,42 KB en `index.js` (gzip +0,49 KB), por cuatro arreglos de UX, ninguno
librería nueva.** Un botón en Inicio, una fila de tres botones en Resumen, un
selector de orientación en Mueble.tsx y el puente de `anguloDelSegundoTramo`
en conversion.ts. El chunk de la vista 3D subió 1,37 KB: la rotación del
segundo tramo, el ícono del ojo y el botón de colapsar, todo dentro del chunk
que ya estaba diferido.

**"Configuración de precios" queda al pie, chico y gris.** No en la barra: ahí
vive `botonNuevo`, que ESPECIFICACION 6.1 quiere "siempre visible, al alcance
del pulgar" para el flujo principal. Este es configuración, no flujo, y
además tiene que estar TAMBIÉN cuando no hay presupuestos —la pantalla vacía
no tiene barra— así que va suelto en el contenido, afuera del condicional que
separa la lista del estado vacío.

**En Resumen, "Editar muebles" con más de un mueble no abre una lista nueva.**
La tarea pedía "la pantalla 4 del primer mueble, o una lista si hay varios",
y la pantalla YA ES esa lista: cada sección de mueble tiene su identificador
arriba, uno por mueble. Convertir ese título en un link a su propia
`/cuerpos` —con la flecha `›` que ya usa `EnlaceAHistorial` en precios— cubre
"hay varios" sin una pantalla nueva. El botón de abajo sigue llevando siempre
al primero; `textoDeEditarMuebles` se lo aclara ("Editar el primer mueble")
cuando hay más de uno.

**El botón de ojo vive afuera de la tarjeta de controles, no adentro.** Tiene
que seguir visible cuando la tarjeta está colapsada —es el único camino de
vuelta—, así que es un hermano de `PanelDeControles` y no un hijo: un
`position: absolute` propio, arriba a la derecha, en vez de en la esquina de
la tarjeta que se apaga con ella.

#### El mueble en L se dibujaba como una línea recta, y por qué

`piezasDeMueble` (motor.ts) concatena los tramos sin ningún offset entre
ellos: cada uno arranca en su propio `x = 0`. Tiene sentido para lo que hace
el motor —cortar y cotizar no necesitan saber que hay un ángulo de 90° entre
dos paredes— pero significa que la vista 3D, que sí necesita esa geometría,
no la tenía de ningún lado.

**La rotación no entra al motor.** Meterle un ángulo a `Tramo` o a `Mueble`
sería la misma grieta que §5 ya evitó con `anchoEspacio`: un campo que el
motor no usa, adentro del motor. Así que vive en dos lugares que sí son
suyos:

- **`orientacionEsquina` en `MuebleGuardado`** (datos/tipos.ts), al lado de
  `descripcion`: persistida, pero ajena al motor y al `SnapshotCalculo`. La
  pantalla 3 la pregunta solo en esquina —"¿Hacia qué lado dobla el
  rincón?"—, con un default ("derecha") que hace que nunca haga falta
  bloquear nada. La ayuda no explica la convención en palabras: manda a
  mirar la vista 3D y tocar la otra opción si dobla para el lado que no es,
  porque no hay ningún plano de la casa acá adentro que diga cuál es "la"
  izquierda de verdad.
- **`anguloDelSegundoTramo(orientacion)` en conversion.ts**, el puente: ±90°
  según la orientación, sin traducción a ningún tipo del motor. La aplica
  quien tiene los objetos de Three.js, `Escena3D.tsx`.

> **Superado en la Misión L.** El giro era el error: ver "Al cerrar la Misión
> L", más abajo. `anguloDelSegundoTramo` ya no existe; la geometría vive en
> `superpuestas/planta.ts` y el segundo tramo se espeja, no se gira.

**La aplicación es un giro sin traslación.** Los dos tramos de una esquina
arrancan en el mismo vértice —el cuerpo esquinero, que solo vive en el
primero (mueble/logica.ts, `tramosDeEsquina`)—, así que ese vértice ya es un
origen compartido: alcanza con rotar cada pieza del segundo tramo `angulo`
grados alrededor del origen, nada más. `Escena3D.tsx` arma
`tramoDeCuerpo: Map<cuerpoId, índiceDeTramo>` desde `mueble.tramos` —dato que
`Pieza` no trae— y con eso decide, pieza por pieza, si rota o no.

Rotar de a 90° exactos simplificó dos cosas que con un ángulo cualquiera
hubieran sido más código: la caja envolvente de una pieza rotada sigue siendo
axis-aligned, así que `cajaEnvolvente` solo necesita rotar dos esquinas
opuestas y no las cuatro; y la posición final de cada pieza se obtiene
rotando su centro con `rotarXZ` y usándola directo como `mesh.position` en el
`grupo` de siempre —sin un sub-grupo rotado aparte—, porque `mesh.rotation.y
= angulo` alcanza para que el panel y su borde queden orientados igual que su
nueva posición.

**Las puertas del segundo tramo no perdieron su lado de bisagra por el giro.**
`bisagraIzquierda` seguía comparando en coordenadas LOCALES para el caso de
dos o más puertas —"la de más a la izquierda a la izquierda"—, que sigue
siendo correcto tal cual: el pivote entero gira en bloque, así que "hacia
afuera del cuerpo" sigue siendo hacia afuera después de rotar. El caso de una
sola puerta SÍ comparaba contra `centroX`, que es del mueble entero y está en
coordenadas de mundo: ahí hacía falta rotar la puerta antes de comparar, o la
regla comparaba peras con manzanas para cualquier puerta del segundo tramo.

Y el ángulo de apertura de una puerta del segundo tramo no es `0` a `±100°`
sino `angulo` a `angulo ± 100°`: `InfoPuerta` pasó de guardar un `signo` a
guardar `cerrado` y `abierto`, los dos ángulos absolutos, para que
`animarPuerta` no tenga que saber nada del giro de la pared.

**Verificado en el navegador, con los dos brazos de QTH (128 y 84) y una
sección con puertas en cada pared.** El segundo tramo aparece como un brazo
de verdad, perpendicular al primero y sin superponerse —antes los dos
ocupaban el mismo tramo de línea—, y cambiar la orientación en la pantalla 3
lo manda al lado espejado. El despiece, aplicado con el mueble entero
seleccionado, separa los dos brazos en direcciones distintas: si la rotación
no estuviera aplicada, las piezas del segundo tramo explotarían en la misma
dirección que las del primero.

### Al cerrar la Misión L: el rincón como L real, y la vista 3D que lo dibuja

Tres commits: el motor con las pantallas 3 y 4, la vista 3D, y los documentos.
`npm test` da 863 en verde.

**El rincón es un solo módulo en L, y lo que ocupa sale de un solo lugar.**
`medidasDelRincon` (motor.ts) es la única función que sabe cuánto ocupa el
rincón sobre cada pared: el rincón ciego —que mide la profundidad de la OTRA
pared sobre cada una— más la hoja de esa pared. De ahí leen el despiece, los
contadores de la pantalla 4 y la planta de la vista 3D. Antes había un
cuadrado de `profundidad × profundidad` escrito en tres lugares distintos, y
la Misión 3 le había agregado encima una L a medias —el piso partido a la mitad
a ciegas— y dos hojas giradas a mano en la vista 3D. ESPECIFICACION §5.2 tiene
la geometría entera; DEUDA-MOTOR §21, el diagnóstico.

**La profundidad de cada tramo tiene una sola regla de lectura.**
`profundidadDelTramo` (conversion.ts): el tramo 0 tiene la del mueble, el
tramo 1 la de `profundidadBrazo2` si está, y si no la del mueble. La usan el
motor —vía `aMuebleDelMotor`— y la pantalla 4. Antes la pantalla leía
`tramo.profundidad` de lo guardado, y los muebles de antes de que se
persistiera la tienen en `undefined` o en `0`: era el "Profundidad pared 1:
0 cm" de la tarjeta del rincón. La pantalla 3 la escribe igual en cada tramo,
para que lo guardado no mienta, pero nadie la lee de ahí.

**La geometría de la vista 3D vive en `superpuestas/planta.ts`, pura.** Dónde
va cada pieza en el mundo, de qué lado cuelga cada puerta y cómo se pliega la
del rincón, sin una línea de Three.js, probado con números en
`planta.test.ts`. `Escena3D.tsx` solo arma las mallas donde la planta dice.
Es la misma separación que el motor: lo que se puede probar con un `expect`
no se prueba mirando una pantalla.

**El segundo tramo se espeja, no se gira.** En el modelo los dos tramos
"arrancan en el vértice": el `x = 0` de cada uno es el rincón. Para la pared
2 eso significa que su ancho corre a lo largo de +z y su frente mira hacia
+x, hacia adentro de la cocina. Un giro de 90° no puede dar las dos cosas a
la vez —gira el ancho hacia +z y el frente queda mirando hacia afuera, o al
revés—, y eso era exactamente lo que se veía: un mueble mirando para un lado
y el otro para el otro. Lo que corresponde es cambiar los ejes, x por z: una
reflexión. Como todas las piezas son cajas alineadas a los ejes, una caja
reflejada sigue siendo una caja, solo cambian de lugar sus medidas.
`orientacionEsquina` sigue existiendo con el mismo significado para Fernando:
"derecha" es el espejo en x del conjunto entero, bisagras incluidas, que es lo
que es una cocina en L dada vuelta.

**Cada puerta lleva su bisagra, su frente y su sentido, en el mundo.**
`PuertaEnPlanta`: el punto de la bisagra, hacia dónde mira el frente (el
ángulo θ tal que la normal es `(sin θ, cos θ)`), hacia qué lado del pivote se
extiende la hoja (`sentido`, ±1) y cuánto gira al abrirse (`apertura`, con
signo). Con eso un `Group` en la bisagra girado `frente`, y adentro una caja
de `largo × alto × ESPESOR` corrida `sentido · largo / 2`, reproducen la pieza
del motor sin ningún caso especial por pared. Espejar es negar `bisagraX`,
`frente`, `sentido` y `apertura`.

**La puerta del rincón es plegable, y las dos hojas se mueven juntas.** La
hoja de la pared 1 cuelga del mueble en la punta de su brazo y gira un cuarto
de vuelta hacia adentro. La de la pared 2 cuelga de la primera —su pivote es
hijo del pivote de aquella, `colgadaDe`— en el vértice de adentro, y al abrir
se pliega sobre ella hasta quedarle a `ANGULO_ENTRE_HOJAS_PLEGADAS` (20°): las
dos salen juntas hacia la cocina como un libro entreabierto, que es lo que se
ve en la foto. Tocar cualquiera de las dos anima a las dos (`ligadas` en
`InfoPuerta`). Qué hoja va bisagrada al mueble es una elección de dibujo y
está preguntada en PREGUNTAS-FERNANDO.

**La cámara arranca del lado de la cocina.** `ladoDeLaCocina(orientacion)`,
en planta.ts, dice de qué lado de x están los frentes; con "derecha" —el
default— es −x, y la cámara del hito 5 estaba fija en +x: se veía el mueble
desde atrás de la pared 2.

**La "pieza suelta" delante del rincón era la sombra.** La cámara de sombras
de una `DirectionalLight` nace con un encuadre de 10 × 10 unidades —10 cm,
acá—, así que la sombra del mueble solo se dibujaba en un cuadradito en el
centro del piso, con borde y todo. Estaba desde el hito 5, en las capturas de
la Misión 2 también. Ahora el encuadre escala con el radio del mueble, igual
que la cámara y el despiece.

**Lo que quedó sin tocar, a propósito.** El estado `puertasAbiertas` del panel
de controles no se reinicia cuando la escena se vuelve a armar por un cambio
del mueble: el botón puede decir "Cerrar puertas" con las puertas recién
dibujadas cerradas. Es de antes de esta misión y no confunde el dibujo, solo
la etiqueta; un toque lo sincroniza.

---

## 7. Decisiones menores que ya se tomaron

- **Un solo `tsconfig.json`**, no los tres con referencias de la plantilla de
  Vite. Con referencias, `tsc --noEmit` a secas no chequea nada.
- **ESLint acotado por `files`** a `src/`, `vite.config.ts` y
  `pwa-assets.config.ts`, en vez de ignorar el motor por nombre. Cuando el
  motor se mueva a `src/motor/` en el hito 1 entra a lintearse solo, y va a dar
  rojo: eso está previsto en `DEUDA-MOTOR.md` §2.
- **Navegación de andamiaje** en `componentes/NavegacionDeAndamiaje.tsx`,
  renderizada desde `Marco.tsx`. **Se borró en la tarea 3.6**, que en ese
  momento se pensaba la última del hito 3 —tal como decía este documento desde
  el hito 0—, pero no lo fue: la última terminó siendo la 3.7, que sumó la
  pantalla 6 y cerró el hito de verdad. Lo que sí valía cuando se borró era el
  motivo: el flujo llegaba solo desde inicio hasta la pantalla 4 y las dos
  pantallas que seguían vacías dejaron de hacer falta para lo que venía.

  El motivo de fondo no era técnico: **a Fernando no se le puede mostrar una
  pantalla con botones de depuración encima.** La observación que viene después
  de la 3.6 —él usando la app sin ayuda— no se puede repetir, y un renglón que
  dice "Andamiaje del hito 0" abajo de todo la contamina.

  Se llevó dos cosas con él, y las dos son de pantallas que todavía no existen:
  **la vista 3D** (`?vista=3d`) y **el modo cliente** quedaron sin ningún lugar
  desde donde abrirse. Es lo esperado —la 3D es la pantalla 7 y el modo cliente
  vive en el resumen, que es la 8— pero conviene saberlo antes de buscar el
  botón y no encontrarlo. A `/precios` se sigue llegando desde el aviso de la
  pantalla 1.

  Su costo también se fue: renderizaba `<li>` y `<button>` propios, así que los
  tests de componente tenían que acotar con `within`. Los comentarios que lo
  explicaban se sacaron; las consultas se dejaron acotadas donde acotar sigue
  siendo lo correcto por otro motivo —la pantalla 4 tiene varias listas y varias
  hojas con precios adentro.

### Los hooks llevan el prefijo `use`

**Todo hook propio se llama `useAlgo`, y lo que sigue al prefijo queda en
español**: `useAltoDeBarra`, `useTeclado`, `usePresupuestoEnCurso`.

No es cosmético. `eslint-plugin-react-hooks` reconoce los hooks propios **por el
prefijo `use`**, y en castellano no los ve. Mientras el store se llamó
`usarPresupuestoEnCurso`, `rules-of-hooks` **no lo estaba chequeando en ningún
componente**: una llamada condicional o dentro de un `if` habría pasado el lint
sin decir nada, y eso se rompe en tiempo de ejecución con un error de orden de
hooks que no se parece en nada a su causa.

Comprobado al renombrarlo en la tarea 2.4: con el nombre nuevo, una llamada
condicional de prueba dio dos errores de `rules-of-hooks` que con el nombre viejo
no aparecían.

El prefijo es una marca del protocolo de React, como el `on` de los manejadores,
no vocabulario del dominio. `CLAUDE.md` pide español para `presupuesto`,
`mueble`, `tramo` — no para las convenciones del framework.

### La barra de la pantalla 4 se parte en dos

La barra contextual que salió de la tarea 2.4 —la que lleva el ajuste general
mientras no hay nada que guardar y pasa a guardar/descartar en cuanto se toca un
precio— **no se aplica tal cual a la pantalla de cuerpos.**

**Por qué no.** En la pantalla 9 la barra tiene dos estados y son *excluyentes*:
o hay cambios sin guardar o no. En la pantalla 4, `ESPECIFICACION.md` §6.4 pide
que la barra lleve el total en efectivo **siempre visible y actualizándose con
cada toque** — "ese es el motivo de toda la pantalla" — más agregar cuerpo, el
paso al resumen, y el contador de cuánto se ocupó de la pared.

Eso no son estados excluyentes: son cosas **simultáneas** que compiten por el
mismo ancho, y una de ellas no puede desaparecer nunca. Aplicar el patrón tal cual
haría que el total se vaya cuando aparezca otra acción, y eso rompe el motivo de
la pantalla.

**La forma.** La barra se parte en dos:

| | |
|---|---|
| **Franja fija de información** | el total en efectivo y el contador de pared. No cambia de altura, no rota, no se va nunca |
| **Fila de acciones** | agregar cuerpo, ir al resumen, lo que corresponda según dónde esté parado. Esta sí rota |

**El total no es una acción**, y por eso no entra en la parte que rota. Que la
franja de información tenga altura fija además evita que la barra salte de tamaño
al cambiar de contexto, que es el tirón que se ve hoy en la pantalla 9.

Lo que **sí** se lleva tal cual de la 2.4 es el patrón del punto 1: la barra
medida con `ResizeObserver` y el manejo del teclado de §3. Eso es independiente
de qué lleve la barra adentro.

### Un precio escrito a mano pasa a `confirmado`

**Fernando es la fuente más confiable que hay.** Si escribe un precio, ese precio
queda `confirmado` y su `origen` pasa a ser `Cargado a mano el <fecha>` — el del
cuaderno dejaría de ser cierto, porque el número ya no sale de esa cuenta.

**El ajuste +X % conserva la confianza que tenía.** Subirle 15 % a un número
inferido lo deja inferido: el ajuste no aporta información sobre el dato, solo lo
escala. Tampoco toca el `origen`.

**Por qué importa.** Sin esta regla, después de que actualice los trece precios
la pantalla le seguiría mostrando ocho como "Inferido" y tres como "A confirmar",
sobre datos que acaba de escribir él. Los sellos se vuelven ruido, y un sello que
siempre está encendido no avisa de nada. Es el mismo problema que el zócalo con
precio cargado diciendo "A confirmar".

Consecuencia en el texto: la explicación de `confirmado` **no puede nombrar una
fuente concreta**. Antes decía *"aparece repetido en dos bloques del cuaderno"*,
que es falso de algo que Fernando acaba de tipear. Ahora dice *"Este precio está
confirmado y el cálculo lo usa con confianza"*, y el `origen` que se muestra justo
abajo dice cuál de las dos fuentes es.

### Si el campo del porcentaje queda tapado por el teclado, se muda a una hoja

Está decidido de antemano para no improvisar sobre el resultado de la prueba en
el teléfono.

Hoy el campo de porcentaje del ajuste general vive **dentro** de la barra fija, o
sea dentro del elemento que además tiene que reposicionarse para esquivar el
teclado. Si el punto 5 de la lista de `informes/2.4.md` falla —el campo tapado
por el teclado—, **no se corrige el cálculo de `--teclado`**.

El campo se muda a una hoja con `?ajuste=1`, usando el `Hoja.tsx` que ya existe.
El botón de la barra abre la hoja; el campo y la confirmación viven adentro.

**Por qué no ajustar el cálculo.** Un `input` adentro de una barra `fixed` que
además esquiva el teclado es frágil por construcción: depende de que la cuenta de
`visualViewport` dé exacta en todas las combinaciones de Safari, standalone,
barra de direcciones y rotación. Cada una que falle deja a Fernando escribiendo a
ciegas. La hoja no depende de ninguna: es contenido que scrollea, que es el caso
que el navegador ya resuelve solo.

### El borrador vacío se descarta solo, y es el único borrado automático

**Un borrador sin cliente Y sin muebles se borra.** Corre en el loader de la
pantalla 1, antes de leer la lista: `descartarBorradoresVacios()`.

**Por qué existe.** El botón de nuevo presupuesto crea el presupuesto de verdad
antes de navegar a la pantalla de cliente. Cada vez que Fernando lo toca y
vuelve —o lo interrumpe el cliente, que es el caso normal— queda una fila
*"Falta el cliente · Sin muebles"* que no contiene ni un dato. Con tres o cuatro,
la lista de sus presupuestos deja de ser la lista de sus presupuestos.

**Por qué se puede borrar sin preguntar.** No hay nada adentro. No existe ningún
estado del mundo que reconstruir, así que el borrado no puede perder trabajo. Es
la única condición bajo la cual esta app borra algo sola.

**Lo que NO se borra.** Un presupuesto de verdad que no prosperó **se marca
`rechazado`**; para eso existe el estado. Mientras eso alcance, la interfaz no
necesita un borrado explícito, y mejor: borrar es un gesto peligroso en un
teléfono, con el dedo, al lado de un cliente. El día que haga falta, va con
confirmación y no antes.

Va en el loader y no en otro lado porque la pantalla 1 es a la que se vuelve: el
que se abandonó a mitad de camino se limpia justo antes de que la lista se
pinte, y Fernando nunca llega a verlo aparecer.

### Tocar una fila lleva a donde quedó, no al resumen

`dondeQuedo()` en `rutas.ts` decide, y **la decisión sale de `faltaParaEmitir`**:

| Estado del presupuesto | Adónde va |
|---|---|
| Borrador sin cliente | `/cliente` |
| Borrador con cliente y sin muebles | `/mueble` (sin id: todavía no existe) |
| Borrador con muebles | `/resumen` |
| Enviado, aceptado o rechazado | `/resumen`, siempre |

**La misma función dice qué falta y adónde llevarlo.** `faltaParaEmitir` devuelve
los requisitos **en el orden del flujo** —cliente y después muebles— y
`dondeQuedo` lleva al primero que falta. Ese orden no es cosmético: si se
ordenara distinto, tocar una fila llevaría a una pantalla que todavía no se puede
completar. Y como la regla vive en un solo lugar, el día que aparezca un tercer
requisito entra ahí y la navegación se acomoda sola.

Consecuencia de esto: `faltaParaEmitir` ahora también pide **muebles**. Un
presupuesto sin muebles no cotiza nada, y emitirlo sería mandarle al cliente una
hoja vacía. `guardarPresupuesto` lo rechaza igual que rechaza el sin cliente.

Y consecuencia de aquello: hay **una ruta más**, `/presupuesto/:id/mueble` sin
`:idMueble`, apuntando a la misma pantalla 3. Sin id está creando el mueble; con
id lo está editando. Un presupuesto sin muebles no tiene ningún id que poner en
la URL, y es justo el caso al que hay que poder llegar.

### El aviso de precios dice de cuánto a cuánto, y por eso el recálculo se adelanta

**El recálculo de los borradores pasa al guardar la versión de precios**, dentro
de `guardarVersion()` —y por lo tanto también dentro de `ajustarPorcentaje()`,
que termina llamándola. Antes pasaba al abrir cada presupuesto.

**Por qué se movió.** *"Los precios cambiaron"* a secas es un aviso que no
informa: no distingue mil pesos de cien mil, y repetido en cinco filas se vuelve
ruido que se ignora. Para decir el número hay que correr el motor, y correrlo por
fila al pintar la lista son N planes de corte por scroll — que es exactamente lo
que el `totalEfectivo` cacheado existe para evitar. Correrlo **una vez por
actualización de precios** son unos pocos borradores, con Fernando parado en el
taller y no adelante de un cliente.

Lo que se guarda es `totalAnterior` al lado de `totalEfectivo`. La fila lee los
dos y arma *"Los precios cambiaron · de $208.300 a $239.545"*. Es un campo sin
indexar, así que entró sin migración de esquema.

Cuatro reglas que no se negocian:

- **Solo borradores.** Un congelado se quedó con su lista porque así se decidió;
  tocarle el total sería cambiarle el precio a algo que ya está en la calle.
- **`listaPreciosId` queda apuntando a la versión nueva.** Si no, el presupuesto
  sigue figurando como desactualizado y el aviso vuelve a aparecer al abrirlo,
  sobre un total que ya está bien.
- **`totalAnterior` se limpia al abrir el presupuesto.** Ya lo vio. Si volviera a
  la lista y el aviso siguiera ahí, dejaría de significar algo.
- **Sin diferencia no se guarda nada.** Un cambio de precios que no movió el
  número no es una noticia, y *"de $0 a $0"* —el borrador sin muebles— es ruido.

Si los precios se mueven **dos veces** sin que lo abra, se conserva el
**primer** `totalAnterior`: el número que Fernando vio es ese, no el intermedio
que para él nunca existió.

Todo esto va en **una sola transacción** con la escritura de la versión: una
lista nueva vigente y los borradores apuntando a la vieja es exactamente el
estado que el recálculo existe para que no pase.

Queda además la **red de seguridad**: `abrirPresupuesto` sigue recalculando si el
borrador quedó con una lista vieja. No debería dispararse nunca; si se dispara,
es un borrador que el recálculo no agarró, y abrirlo con precios viejos sería el
error que todo esto evita. Un borrador que le hace tirar al motor —porque le pide
un precio que no está— se saltea en vez de bloquear la actualización de precios:
que un presupuesto roto le impida a Fernando actualizar la lista sería mucho
peor.

Efecto colateral: `AvisoRecalculo` perdió `listaAnterior` y `listaNueva`. Nadie
los mostraba, y desde que el recálculo pasa al guardar la versión no se puede
nombrar la lista anterior sin guardar un campo más para eso solo.

### Un presupuesto que no se puede calcular lo dice, y pesa más que el precio movido

El recálculo de arriba **no puede bloquearse** porque un presupuesto no se pueda
cotizar: que un borrador roto le impida a Fernando actualizar la lista de precios
sería mucho peor que dejarlo atrás. Pero saltearlo **en silencio** es peor
todavía: ese borrador se queda con el total de antes, apuntando a una lista que
ya no es la vigente, y la próxima vez que lo abra ve **un número que no
corresponde a ningún precio real**.

Así que el motivo se guarda en el presupuesto, en `fallaDeCalculo`:

```ts
{ motivo: 'falta_precio' | 'otro', codigoItem?: string, detalle: string, ocurrioEn: string }
```

`motivo` está separado de `detalle` porque **la interfaz decide con el primero** y
el segundo es para entender lo que no previmos. Es un campo sin indexar, así que
entró sin migración.

**Cómo se distingue el motivo.** El motor tira `PrecioFaltante`, una clase, y la
capa de datos la reconoce con `instanceof`. No se le lee el mensaje: un
`instanceof` no se rompe el día que la frase cambie.

**Las cuatro reglas:**

- **Se guarda, no se tira.** `intentarTotalEfectivo()` en `datos/totales.ts`
  devuelve el motivo en vez de lanzar, y lo usan los dos caminos que escriben:
  `guardarVersion` y `guardarPresupuesto`. Guardar tiene que guardar lo que
  Fernando escribió aunque el motor todavía no pueda cotizarlo — el guardado es
  automático y en cada cambio, y perder el mueble a medio cargar es peor que no
  saber el total.
- **Nada miente.** El presupuesto se queda con `totalEfectivo` y
  `listaPreciosId` como estaban. Las dos cosas siguen siendo ciertas: ese total
  salió de esa lista. Lo que cambia es que ahora se dice.
- **Se limpia sola** en cuanto el cálculo vuelve a funcionar, en cualquiera de
  los dos caminos. No hay que acordarse de borrarla.
- **No se puede emitir así.** `guardarPresupuesto` se niega a sacarlo de
  borrador mientras haya falla: mandarle al cliente un total que no se pudo
  recalcular es exactamente lo que esto evita. Adentro del borrador se sigue
  trabajando.

**En la fila** el aviso va con recuadro y fondo, no como una línea más de texto,
y **tapa a "los precios cambiaron"**: los dos hablan del total, y el que dice que
el número no sirve gana sobre el que dice que cambió. El total de la derecha se
muestra apagado. El texto entero sale de `avisoDeFalla()`, función pura, como
pide §0.

**Y si falta un precio, tocar la fila lleva a `/precios`**, que es donde se
arregla — antes que a cliente, a mueble o al resumen: seguir cargándolo no sirve
de nada mientras el total no se pueda sacar. `motivo: 'otro'` sigue el camino
normal de `dondeQuedo`, porque no hay ninguna pantalla que lo arregle y
prometerle una sería mentirle.

**Qué lo dispara hoy, y qué no.** No lo dispara un mueble con zócalo, aunque el
zócalo esté en 0 y sin precio cargado: el ítem **existe** en la lista, así que
`precio()` devuelve 0 en vez de tirar, y sobre todo **`cotizarMueble` no cotiza
el zócalo en ningún caso** — no le pide el precio nunca. El zócalo se guarda en
`MuebleGuardado` y no llega al cálculo, igual que el tapacantos, el kit y el
perfil de aluminio. Lo que sí lo dispara es un código que la lista **no tiene**,
y el caso realista es un acabado cuyo `codigoPrecio` no está en la lista con la
que se cotiza.

Queda entonces un agujero distinto y abierto, que esta regla **no** cubre: el
día que el zócalo entre al motor, va a cotizar en 0 en silencio, que es
justamente lo que `CLAUDE.md` dice que no puede pasar — *un ítem en 0 no es un
ítem gratis*. Eso no es una falla de cálculo, es un cálculo que sale mal sin
avisar, y se decide cuando el zócalo entre.

### `contar` y `formatearPesos` viven en `src/formato.ts`

Estaban en `pantallas/precios/`, que fue la primera pantalla que los necesitó.
Con la pantalla 1 quedó una importación cruzada entre pantallas; con la 2,
cuatro. Una pantalla importando de otra es una dependencia que no debería
existir: el día que se toque la de precios se lleva puestas a las demás.

Van sueltos en `src/` y no en `src/datos/` ni en un componente porque no son ni
datos ni interfaz: son funciones puras de dar forma a un texto. Los tests se
mudaron con ellas, a `src/formato.test.ts`.

**Lo que se quedó en `precios/` es lo que es de precios.** `DIAS_PARA_VENCER`,
`estaVencido` y `estaSinCargar` son reglas de la lista de precios, no formato, y
que la pantalla 1 importe `DIAS_PARA_VENCER` está bien: usa esa regla.

Quedan `diasEntre` y `hoyISO`, que sí son genéricas y las importa el loader de
inicio. Son las próximas candidatas, pero van a un `fechas.ts` y no a
`formato.ts`, así que se mudan cuando haya una tercera pantalla que las pida.

### La versión del build se ve en la pantalla de inicio

Al pie de la pantalla 1, chico y gris: `Versión 6adcfe7 · 2026-08-27`. El hash
corto del commit y la fecha, sustituidos por `define` al compilar.

**Existe porque pasó de verdad.** Revisando la app en `preview` durante la tarea
3.2, un *service worker* de un build del hito 0 estaba sirviendo la aplicación
entera desde su caché. Estuve mirando una pantalla de hace tres hitos sin darme
cuenta, y volvió a pasar en **tres puertos distintos**: cada `vite preview` de
cada sesión anterior dejó su registro, y `localhost:4173`, `:4174` y `:4175` son
tres orígenes con tres service workers viejos. La app se veía perfecta; estaba
vieja.

Le va a pasar a Fernando cada vez que se publique algo teniendo la anterior
instalada desde el ícono, y él no tiene consola donde mirar. Con la línea a la
vista, *"¿estás viendo la versión nueva?"* se contesta leyendo.

Tres detalles:

- **El `+` marca el árbol sucio.** `6adcfe7+` es un build hecho sobre cambios sin
  commitear, o sea que el hash **no** lo reproduce. Sin la marca, el número
  mentiría con toda confianza.
- **Sin git se compila igual** y dice `sin git`. No puede romper un despliegue.
- **`@types/node` entró por esto**, y solo por esto: `vite.config.ts` llama a
  `git rev-parse` con `node:child_process`. Es dev-only y no toca el bundle.

Y lo que la verificación dejó a la vista: **`registerType: 'autoUpdate'` no
actualiza la carga en curso.** El service worker viejo sirve esa navegación
igual, y el nuevo toma el control recién en la siguiente. O sea que Fernando ve
la versión anterior una vez y la nueva después de volver a abrir. Es el
comportamiento normal de Workbox, no un defecto, pero conviene saberlo antes de
pedirle que "cierre y vuelva a abrir" y que no cambie nada la primera vez.

---

## 8. Todavía sin decidir

- Vercel o Netlify. Da igual técnicamente; se elige por comodidad de cuenta.
- Si el gesto de volver dentro del flujo de carga vuelve a la pantalla anterior
  o al resumen. Se decide con la pantalla de cuerpos en la mano.
