# Decisiones técnicas

Lo que ya está decidido y no se vuelve a decidir en cada tarea. Si algo acá
choca con lo que Claude Code quiere hacer, gana este documento: que lo avise
antes de cambiarlo.

Complementa a `CLAUDE.md`, que tiene las reglas del dominio. Este tiene las
del stack.

Última revisión: agosto 2026.

---

## 1. Versiones fijadas

Verificadas contra el registro de npm en agosto de 2026. Se instalan con estas
versiones y no con `latest`.

| Paquete | Versión | Nota |
|---|---|---|
| node | ≥ 22 | |
| vite | 8.2.x | |
| react / react-dom | 19.2.x | |
| typescript | 5.x | `strict: true`, prohibido `any` |
| tailwindcss | 4.3.x | **config CSS-first**, no hay `tailwind.config.js` |
| @tailwindcss/vite | 4.3.x | el plugin de Tailwind 4 para Vite |
| react-router-dom | 7.18.x | **modo datos**, SPA, sin SSR |
| zustand | 5.0.x | |
| vite-plugin-pwa | 1.3.x | |
| @vite-pwa/assets-generator | 1.x | genera todos los íconos desde una sola fuente |
| vitest | 4.1.x | instalado en el hito 0, se usa en el hito 1 |
| eslint | 9.x | flat config |
| prettier | 3.x | |

Se agregan más adelante, no ahora: `dexie` (hito 2), `@react-pdf/renderer`
(hito 4), `three` (hito 5).

### Dos trampas de estas versiones

**Tailwind 4 no tiene `tailwind.config.js`.** La configuración va en CSS con
`@theme`. Cualquier tutorial de Tailwind 3 que diga `content: [...]` está
desactualizado.

**Tailwind 4 pide Safari 16.4 o superior.** Si el iPhone de Fernando es
anterior, la app se ve rota y hay que bajar a Tailwind 3.4.x, que sí lleva
`tailwind.config.js`. Confirmar el modelo y la versión de iOS antes de
darlo por cerrado.

**React Router 7 tiene tres modos.** Usamos el *modo datos*:
`createBrowserRouter` + `RouterProvider`. Prohibido `@react-router/dev`,
prohibido `react-router.config.ts`, prohibido cualquier cosa con SSR. La
especificación §7.1 descarta el servidor de forma explícita.

---

## 2. Rutas

Nueve pantallas en la especificación, **siete rutas**. Contenido y Vista 3D
no son pasos del flujo: §6.4 dice que Contenido se abre desde Cuerpos y §6.7
dice que la 3D es un botón disponible desde Cuerpos en adelante.

| Ruta | Pantalla |
|---|---|
| `/` | 6.1 Inicio |
| `/presupuesto/:idPresupuesto/cliente` | 6.2 Cliente |
| `/presupuesto/:idPresupuesto/mueble/:idMueble` | 6.3 Mueble |
| `/presupuesto/:idPresupuesto/mueble/:idMueble/cuerpos` | 6.4 Cuerpos |
| `/presupuesto/:idPresupuesto/mueble/:idMueble/terminaciones` | 6.6 Terminaciones |
| `/presupuesto/:idPresupuesto/resumen` | 6.8 Resumen |
| `/precios` | 6.9 Precios |

Cualquier otra ruta redirige a `/`.

### Las dos superpuestas van por parámetro de búsqueda

| Parámetro | Abre |
|---|---|
| `?cuerpo=<idCuerpo>` | 6.5 Contenido, como hoja sobre la pantalla actual |
| `?vista=3d` | 6.7 Vista previa 3D, a pantalla completa |

**Por qué así y no como modal de estado.** El gesto de volver de iOS cierra la
hoja en vez de sacar a Fernando de la pantalla. Es la diferencia entre tocar
un cuerpo por error y perder el paso. Además la URL queda compartible y se
puede recargar sin quedar en un estado imposible.

Las URL no se escriben a mano en ningún componente: salen de las funciones de
`src/rutas/rutas.ts`.

---

## 3. PWA e iOS

- `registerType: 'autoUpdate'`. Fernando nunca ve un cartel de "hay una
  versión nueva" parado en la cocina de un cliente.
- `display: 'standalone'`, `orientation: 'any'`. No se bloquea la rotación:
  la vista 3D puede querer apaisado.
- `theme_color: '#0C6C3C'`, `background_color: '#FFFFFF'`.
- `navigateFallback: '/index.html'` en Workbox, más el *rewrite* del hosting,
  porque la primera carga de una URL profunda ocurre antes de que exista el
  service worker.
- iOS ignora los íconos del manifest para la pantalla de inicio: hace falta
  `<link rel="apple-touch-icon">` de 180×180 en el `index.html`.
- `viewport-fit=cover` más `env(safe-area-inset-*)`. Sin esto, la barra de
  total en vivo del hito 3 queda tapada por el indicador de inicio.
- La instalación en iOS solo funciona desde Safari, no desde Chrome.

### Ícono

El archivo original `logobovermaderastransparente.png` es un **JPEG con
extensión .png, sin transparencia**, de 1008×392. No sirve como fuente de
íconos: el manifest los quiere cuadrados.

La fuente es `icono-fuente.png`, 1024×1024: la marca de la hoja sobre verde
`#0C6C3C` a sangre. Se eligió la marca sola y no el logotipo completo porque
a 60×60 px en la pantalla de inicio "BOVER MADERAS" en dos renglones es
ilegible, y porque el verde pleno se encuentra rápido entre el resto de los
íconos. `icono-fuente-blanco.png` es la alternativa sobre blanco.

`logo-bover-maderas.png` es el logotipo completo, recortado y guardado como
PNG real. Ese es el que va en el encabezado del PDF, no el del ícono.

---

## 4. Paleta

Hay dos paletas dando vueltas en el material: la de marca y la del prototipo
3D. Se resuelve así: **los neutros del prototipo se quedan, el acento pasa a
ser el verde de marca.** El `#2d6a4f` del prototipo se descarta.

| Token | Valor | Uso |
|---|---|---|
| `--color-verde` | `#0C6C3C` | acento, marca, acciones principales |
| `--color-marron` | `#3C1808` | marca, títulos del PDF |
| `--color-papel` | `#F7F6F3` | fondo |
| `--color-tinta` | `#1A1917` | texto |
| `--color-tinta-2` | `#6B6862` | texto secundario |
| `--color-tinta-3` | `#9A968E` | texto terciario, etiquetas |
| `--color-linea` | `#E0DDD6` | separadores |

Ninguna zona tocable mide menos de 44×44 px.

---

## 5. Dónde vive cada tipo

El motor y la aplicación tienen modelos parecidos pero no iguales. En el hito 0
**no se definen los tipos del dominio**: el store guarda identificadores y
nada más.

En el hito 1 llega `dominio.ts` y ahí se unifican, con los dos modelos a la
vista. La única incompatibilidad real es que el motor usa
`exteriorRevestido: boolean` y la especificación §4.2 usa `acabadoInterior` y
`acabadoExterior` con códigos del catálogo. Todo lo demás es compatible.

La regla de `CLAUDE.md` sigue mandando: el motor es puro. Si la unificación
obliga a meterle algo de la aplicación al motor, está mal resuelta.

---

## 6. Todavía sin decidir

- Qué iPhone y qué iOS tiene Fernando. Bloquea confirmar Tailwind 4.
- Vercel o Netlify. Da igual técnicamente; se elige por comodidad de cuenta.
- Si el gesto de volver dentro del flujo de carga vuelve a la pantalla
  anterior o al resumen. Se decide con la pantalla de cuerpos en la mano.
