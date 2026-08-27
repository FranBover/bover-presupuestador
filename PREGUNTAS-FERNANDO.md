# Para la próxima charla con Fernando

Todo lo que falta, ordenado por cuánto frena el proyecto. Está pensado para llevarlo a la visita y completarlo ahí mismo.

---

## Prioridad 1 · Sin esto no hay app

### Lista de precios actualizada

No preguntar "¿tenés una lista de precios?" — ya sabemos que sí y que no la tenemos. Llevar esta planilla y completarla juntos.

| Ítem | Precio jun 2025 | Precio hoy |
|---|---|---|
| Placa blanca 18mm 183×275 | 93.000 | |
| Placa revestida gama A (¿cuáles?) | 122.200 | |
| Placa revestida gama B (¿cuáles?) | 138.300 | |
| ¿Hay más gamas? ¿Cuáles y a cuánto? | | |
| Placa de fondo 3mm | 35.000 | |
| Bisagra cierre simple | 2.000 | |
| Bisagra cierre suave | 3.000 | |
| Corredera simple (por cajón) | 20.000 | |
| Corredera cierre suave (por cajón) | 25.000 | |
| ¿Hay un tercer tipo de corredera? | 30.000 | |
| Manija (por tipo) | 5.000 | |
| Perfil de aluminio tipo C | 40.000 | |
| Zócalo (por metro) | — | |
| Kit x 200 — ¿qué es? | 100.000 | |

Anotar también **qué acabados revestidos maneja**, con nombre comercial y a qué gama de precio pertenece cada uno. Eso alimenta el catálogo y el color del render 3D.

### El zócalo

**¿Lo comprás hecho por metro o lo cortás de la misma placa?** Y cuando lleva, **¿corre solo por el frente o también por los costados que quedan a la vista?**

Hoy el sistema **no lo está cobrando en ningún caso**. El mueble guarda que lleva zócalo y con qué altura, se va a imprimir en el PDF, y no entra en la cuenta por ningún lado.

No es una pregunta de detalle: las dos respuestas dan dos implementaciones distintas. Comprado por metro es una línea de precio más, como las bisagras. Cortado de la placa es una pieza que entra al plan de corte y **cambia el conteo de placas**, que es justo el número que el hito 6 va a calibrar contra el cuaderno. Elegir mal ahora ensucia esa calibración.

Va acá arriba y no en la prioridad 2 porque mientras tanto cada mueble con zócalo se cotiza por debajo del costo. El sistema ya avisa cuando pasa, pero avisar no es cobrar.

### Diez presupuestos viejos del cuaderno

El más importante después de los precios, y el que menos lo parece.

De cada uno hace falta: medidas del mueble, cantidad de cuerpos con sus anchos, qué lleva cada uno, y **cuántas placas anotó él**.

Sirve para verificar que el planificador de corte coincide con lo que Fernando calcula a mano. Si la app dice 3 placas y él sabe que son 2½, deja de confiar y no la abre más. Es una sola vez.

Alcanza con fotos de las páginas.

---

## Prioridad 2 · Frenan una parte

**¿A partir de qué alto de puerta pone tres bisagras en vez de dos?** Dice que "generalmente" cuando es grande, y que suelen ser placares. Alcanza con un número aproximado en centímetros.

**El contado 50 % y 50 % sale 5 % más caro que el contado total.** ¿Es a propósito o es casualidad? Ojo: los dos números del PDF de Daniela ya son redondos (2.000.000 y 2.100.000), así que no puede ser redondeo. Si es a propósito, el sistema lo tiene que cobrar; si no, se pone en cero.

**¿Los días de entrega y de validez son siempre los mismos?** En un PDF dice 25 días y en el otro 40. Sospechamos que los pone según la carga de trabajo, pero conviene confirmarlo: si son fijos van hardcodeados, si no van como campo.

**¿La lista de tarjetas se mantiene?** Confiable 12 cuotas, Master BPN 6, Visa BPN 6. Si cambia seguido va a configuración.

**¿Alguna vez hacés el interior de un mueble en un color que no sea blanco?** Hoy el sistema cobra todo lo que queda oculto como placa blanca, que es lo que vimos en el cuaderno. Si a veces va revestido por dentro, hay que cambiar cómo se calcula.

**¿Cuántos milímetros de luz dejás entre dos frentes vecinos?** Entre dos puertas del mismo mueble, entre una puerta y el cajón de al lado, y entre dos cajones uno encima del otro. ¿Es la misma medida en horizontal que en vertical? El sistema lo tiene en cero hasta que lo digas.

---

## Prioridad 3 · Se puede asumir y corregir después

**Altos y profundidades por arquetipo.** Confirmados desde los PDF: bajo mesada 74 × 56, placard 236 × 60. Faltan alacena, cómoda, cajonera y estantería.

**¿Tenés clientes con una característica que no sea 2942?** Los dos teléfonos del cuaderno son `2942-477960` y `2942-537041`, y el sistema pone el guion después del cuarto dígito porque son los únicos que tenemos. Con una característica de tres —299, Neuquén capital— el guion cae un lugar corrido y se ve `2994-771234` en vez de `299-4771234`.

Es solo cómo se muestra: lo que se guarda son los dígitos pelados, así que corregirlo el día que aparezca no pierde ningún dato. Pero si la mitad de sus clientes son de 299, conviene saberlo antes.

**¿Alguna vez pone las puertas embutidas en vez de superpuestas?** Asumimos superpuestas siempre, que es lo que se ve en las fotos.

**El estante de un cuerpo esquinero, ¿lo cortás rectangular o en L siguiendo el rincón?** Para contar placas da casi igual, porque sale del rectángulo que lo contiene, pero cambia el dibujo.

---

## Y esto no es una pregunta

Mostrale la pantalla de cuerpos en el celular y **no lo ayudes**. Mirá dónde duda, qué toca primero, qué no encuentra.

Es lo más valioso que se puede hacer en esta etapa y no sale de ninguna lista de preguntas.
