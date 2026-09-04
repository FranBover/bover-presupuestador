# CLAUDE.md

Presupuestador de muebles a medida para Bover Maderas. Especificación completa en `ESPECIFICACION.md`, tareas en `BACKLOG.md`.

las decisiones de stack están en DECISIONES-TECNICAS.md

la deuda del motor está en DEUDA-MOTOR.md

## Quién lo usa

Fernando, carpintero. Se maneja con el celular pero no es técnico. Va a usar la app **parado en la casa de un cliente, con el cliente mirando, posiblemente sin señal**. Cada toque de más cuenta. Si se traba dos veces delante de un cliente, no la abre nunca más.

## Constantes del dominio

No se cambian sin confirmarlo. Están verificadas contra los presupuestos reales de Fernando.

```
ESPESOR         = 1.8 cm
FONDO_ESPESOR   = 0.4 cm
PLACA           = 183 × 275 cm    (veta a lo largo de los 275)
KERF            = 0.4 cm
MARGEN_VARIOS   = 10 %
MANO_DE_OBRA    = × 2.5           (editable por mueble)
BANCARIZADO     = + 21 %          (es el IVA)
TARJETA         = + 20 %          (se aplica sobre el bancarizado)
50 % Y 50 %     = + 5 %           (PROVISIONAL, rama aparte, no se acumula)

ALTO_PUERTA_TRES_BISAGRAS = 100 cm   (PROVISIONAL, no sale del cuaderno)
HOLGURA_FRENTE            = 0 cm     (PROVISIONAL, luz entre frentes vecinos)
ALTURA_ZOCALO             = 10 cm    (PROVISIONAL, no sale del cuaderno)
ANCHO_PUERTA_RINCON_SUGERIDO = 45 cm (PROVISIONAL, con lo que nacen las hojas del rincón)
```

`RECARGO_50_50` **no es un escalón de la cadena**: sale de `efectivo` y termina
ahí. No entra en `bancarizado` ni en `tarjeta`, que siguen saliendo de
`efectivo`. La prueba está en `ANALISIS-CUADERNO.md` §7: sobre los 2.000.000 del
PDF de Daniela Jerez, 2.100.000 × 1,21 no da 2.420.000.

`HOLGURA_FRENTE` es la luz entre dos frentes vecinos, y va en **cero a propósito**
hasta que Fernando dé la medida. La fórmula ya la contempla, así que el día que
la diga es tocar la constante. No ponerle 3 mm por intuición: el hito 6 calibra
el consumo de placas contra el cuaderno, y un número inventado ahora queda
cocido adentro de esa calibración.

`ALTURA_ZOCALO` tampoco sale de ningún papel. Fernando contestó las dos preguntas
que hacían falta para modelar el zócalo —**lo corta de la misma placa** y **corre
solo por el frente**, así que es una pieza del despiece y no una línea de precio—
pero no dijo cuánto mide de alto. A diferencia de `HOLGURA_FRENTE`, **esta no
puede ir en cero**: un zócalo de cero no genera pieza y el mueble vuelve a
cotizarse por debajo del costo, que es justo lo que se acaba de arreglar. Entre
inventar diez y perder la pieza, diez. El riesgo es chico y está medido: entre 5
y 20 cm de alto el precio del mueble de QTH no se mueve, porque las placas se
cobran de a media y el escalón se come la diferencia.

`ALTO_PUERTA_TRES_BISAGRAS` tampoco está verificada: por encima de
ese alto el motor sugiere tres bisagras en vez de dos. La especificación §9 lo
lista como pendiente de confirmar con Fernando, que dice que "generalmente"
pone tres cuando la puerta es grande, sin dar el número. Es una sugerencia que
él corrige con un toque, no un cálculo.

## Reglas que no se negocian

**Estantes, pisos y techos van entre los laterales.** `ancho − 3.6`. No al ancho completo.

**Puertas y frentes de cajón van superpuestos**, en `z = profundidad`, tapando el canto de los laterales.

**Los laterales pertenecen a la unión, no al cuerpo.** Nunca calcular `cuerpos × 2`.

**Si un cuerpo tiene cajones, no tiene puertas.**

**La veta solo restringe a las placas revestidas.** La melamina blanca lisa rota libre.

**Las placas se cuentan con el plan de corte**, nunca dividiendo área por área. El área pura subestima entre 50% y 130%.

**El redondeo final del precio no es automático.** Se sugiere, decide Fernando. Es criterio comercial, no matemática.

**La profundidad es constante dentro de un tramo.** Cada tramo tiene la suya: la pared 2 de una esquina puede ser distinta.

**El rincón es un solo módulo en L**: el rincón ciego del vértice, que mide la profundidad de la *otra* pared sobre cada una, más un brazo por pared del ancho de su hoja. Lo que ocupa sale de `medidasDelRincon` y de ningún otro lado.

## Principio de diseño

> Donde Fernando tiene criterio, la app sugiere y él decide. Nunca decide por él, nunca lo bloquea.

Aplica al redondeo, a las bisagras, al ancho de la puerta del esquinero y al multiplicador de mano de obra. Todo lo determinístico lo resuelve sola; todo lo que es juicio queda a un toque de distancia.

## Vocabulario

Usar estos términos en código, interfaz y comentarios. En español, sin mezclar con inglés.

`presupuesto` · `mueble` · `tramo` · `cuerpo` · `unión` · `extremo` · `pieza` · `acabado`

Fernando dice "módulo" a lo que acá es un mueble o un grupo de cuerpos. No exponer la palabra "cuerpo" en la interfaz si suena raro — él agrega secciones a lo largo de una pared.

## Prueba de fuego

El motor tiene que reproducir estos cuatro bloques del cuaderno. Si un cambio los rompe, el cambio está mal.

| Materiales | Varios | × 2.5 |
|---|---|---|
| 208.300 | 20.000 | 570.750 |
| 379.000 | 40.000 | 1.047.500 |
| 541.000 | 50.000 | 1.477.500 |
| 702.600 | 55.000 | 1.894.000 |

Y la escalera de pagos: 2.000.000 → 2.420.000 → 2.904.000.

## Convenciones técnicas

- TypeScript estricto. Nada de `any`.
- El motor (`src/motor/`) es **puro**: sin React, sin acceso a datos, sin efectos. Funciones que reciben datos y devuelven datos. Eso lo hace testeable y reusable desde el render 3D.
- Todo tiene que funcionar sin conexión. Nada de llamadas de red en el camino crítico.
- Three.js va con carga diferida y **render bajo demanda**, nunca en loop permanente: le funde la batería.
- Medidas en centímetros, enteros donde se pueda. Precios en pesos, sin decimales.
- Guardado automático en cada cambio. El cliente lo va a interrumpir.

## Estado de los datos

La lista de precios es de **junio 2025** y tiene **12 ítems**: **2 confirmados** (fondo y manija, que aparecen repetidos en dos bloques del cuaderno), **8 inferidos** de una sola cuenta del cuaderno, y **2 pendientes**. De los dos pendientes, **el tapacantos está en 0** —y está bien que lo esté: va dentro del 10 % de varios y cobrarlo aparte sería cobrarlo dos veces— y el **kit** tiene precio (100.000) pero aparece una sola vez y no se sabe qué incluye.

Eran trece hasta la tarea M1. El ítem `zocalo` se retiró: estaba en 0 esperando un precio por metro que **no existe**, porque el zócalo no se compra, se corta de la misma placa. Sacarlo no perdió nada —nunca entró en ninguna cotización— y sacó de la pantalla de precios un ítem en rojo permanente pidiendo un dato que nunca iba a llegar.

Sirven para desarrollar, no para cotizar de verdad. Que la interfaz sea honesta al respecto en vez de mostrarlos como si fueran ciertos: un ítem en 0 no es un ítem gratis, y un ítem con precio pero sin saber qué compra tampoco es un dato firme.
