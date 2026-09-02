# Backlog

Ordenado por hitos. Cada hito deja algo que se puede probar. **La primera versión usable de verdad sale al terminar el hito 4.**

Leer `ESPECIFICACION.md` antes de empezar cualquier tarea.

---

## Hito 0 · Andamiaje

- [ ] `npm create vite@latest` con React + TypeScript
- [ ] Tailwind
- [ ] `vite-plugin-pwa` con manifest, íconos y service worker
- [ ] Router (rutas de las nueve pantallas, vacías)
- [ ] Zustand con el store del presupuesto en curso
- [ ] Prettier y ESLint
- [ ] Deploy a Vercel o Netlify, y **instalarla en el iPhone de Fernando** para verificar que se instala y abre offline

> Instalarla en el teléfono real en el hito 0, no al final. Si hay un problema de PWA en iOS, mejor descubrirlo con una pantalla vacía que con la app terminada.

## Hito 1 · Motor

El motor ya está escrito. Esta etapa es portarlo, no reescribirlo.

Los 14 tests están en verde y ahora se comprueba con un comando: `npm test`
tiene que decir **16 tests**, los 14 del motor más los 2 de rutas. Antes del
port no corrían, porque `motor.test.ts` importaba de una ruta que no existía y
`vite.config.ts` ni siquiera lo tomaba.

- [x] Copiar `dominio.ts`, `motor.ts`, `corte.ts`, `precios.ts` a `src/motor/`
- [x] Copiar `motor.test.ts`, pasar a Vitest
- [x] Verificar que los 14 tests siguen pasando
- [ ] Agregar tests de casos borde: cuerpo esquinero, tramo de un solo cuerpo, extremo sin lateral, mueble sin fondo
- [ ] Función `descripcionMueble(mueble)` que genere el texto del PDF

## Hito 2 · Persistencia y precios

- [ ] Esquema de Dexie: clientes, presupuestos, listasPrecios, acabados
- [ ] Semilla con la lista del cuaderno, etiquetada "junio 2025" y con el nivel de confianza de cada ítem
- [ ] Semilla del catálogo de acabados
- [ ] CRUD de presupuestos con guardado automático
- [ ] **Pantalla 9 · Precios**: edición, fecha de actualización por ítem, marca en rojo pasados 30 días
- [ ] Botón de ajustar toda la lista +X%
- [ ] Versionado: cada guardado crea versión nueva, el presupuesto guarda cuál usó
- [ ] Exportar e importar todo a JSON

## Hito 3 · Flujo de carga

- [x] **Pantalla 1 · Inicio**: lista, buscador, botón grande, aviso de precios viejos
- [x] **Pantalla 2 · Cliente**: campos condicionales por tipo, autocompletado
- [x] **Pantalla 3 · Mueble**: seis arquetipos con presets, ancho del espacio, ubicación
- [x] Caso esquina: pedir los dos brazos desde el vértice, crear el cuerpo esquinero
- [x] **Pantalla 4 · Cuerpos**: la barra proporcional, contador de ancho, agregar cuerpo
- [x] Uniones tocables: línea fina = un panel, línea gruesa = dos
- [x] Extremos tocables con los tres estados
- [x] **Pantalla 5 · Contenido**: pictogramas, pregunta de seguimiento, defaults correctos
- [x] **Pantalla 6 · Terminaciones**, arrancando con los valores del mueble anterior
- [x] Barra de total en vivo, presente desde la pantalla 4
- [x] Agregar otro mueble o ir al resumen

> La pantalla 4 es la de mayor riesgo de diseño de todo el proyecto. Conviene hacerla sola, probarla con Fernando, y recién después seguir.

## Hito 4 · Resumen y PDF

- [x] **Pantalla 8 · Resumen**: materiales, tres totales, multiplicador editable
- [x] Campo de redondeo con las tres sugerencias
- [x] Modo cliente: oculta materiales, multiplicador y margen
- [x] Plantilla de PDF con `@react-pdf/renderer`, logo y paleta de marca
- [x] Variaciones de particular y empresa
- [x] Descripción del mueble generada y editable
- [x] Congelar el snapshot al emitir (falta la mitad: editar despues de emitido no genera version nueva, sigue editando el mismo presupuesto)
- [x] `navigator.share` con el archivo
- [ ] **Probar el PDF en el iPhone real.** Si Safari falla, cambiar a pdfmake. Ojo en particular con el `navigator.share`: en Chrome de escritorio tiro "Must be handling a user gesture" con `canShare` en true -ver DECISIONES-TECNICAS §6, tarea 4.4-, y ese es justo el escenario que hay que mirar en el telefono

## Hito 5 · Vista 3D

Existe un prototipo funcionando en `vista-previa-3d.html`. Portarlo a componente React.

- [x] Componente que reciba un mueble y arme la escena desde `piezasDeMueble()`
- [x] Carga diferida: que Three.js no entre en el bundle inicial
- [x] Render bajo demanda, sin loop permanente
- [ ] Slider de despiece
- [ ] Selector de cuerpo para aislar
- [ ] Abrir y cerrar puertas
- [ ] Texturas reales de los acabados
- [ ] Captura del canvas a PNG para meter en el PDF
- [ ] Verificar consumo de batería en el iPhone

## Hito 6 · Calibración

**No se puede hacer sin los diez presupuestos viejos del cuaderno.**

- [ ] Cargar los diez casos como fixtures
- [ ] Script que compare placas calculadas contra las escritas
- [ ] Ajustar el algoritmo de corte según la desviación
- [ ] Documentar el margen de error resultante

## Hito 7 · Pulido

- [ ] `navigator.storage.persist()`
- [ ] Validaciones suaves: anchos que no suman, medidas imposibles
- [ ] Estados vacíos y mensajes de error
- [ ] Adjuntar foto del espacio y del boceto en papel
- [ ] Revisión de accesibilidad: áreas de toque grandes, contraste
- [ ] Prueba real: Fernando presupuestando en la casa de un cliente

---

## Cómo trabajar con Claude Code

Una tarea por vez. Antes de cada una, decirle qué sección de la especificación leer.

Las reglas del dominio están en `CLAUDE.md` y no se negocian: si algo del código contradice una constante o una fórmula de ahí, el código está mal.

Los cuatro bloques del cuaderno son la prueba de fuego del motor. Si un cambio los rompe, el cambio está mal.
