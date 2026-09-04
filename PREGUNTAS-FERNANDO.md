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
| Kit x 200 — ¿qué es? | 100.000 | |

Anotar también **qué acabados revestidos maneja**, con nombre comercial y a qué gama de precio pertenece cada uno. Eso alimenta el catálogo y el color del render 3D.

### Diez presupuestos viejos del cuaderno

El más importante después de los precios, y el que menos lo parece.

De cada uno hace falta: medidas del mueble, cantidad de cuerpos con sus anchos, qué lleva cada uno, y **cuántas placas anotó él**.

Sirve para verificar que el planificador de corte coincide con lo que Fernando calcula a mano. Si la app dice 3 placas y él sabe que son 2½, deja de confiar y no la abre más. Es una sola vez.

Alcanza con fotos de las páginas.

### La media placa que sobra

**Cuando anotás 2½ placas, la media que sobra ¿se la cobrás al cliente o vuelve al taller para otro trabajo?**

Va acá arriba, con los diez presupuestos, porque se contesta con ellos delante y porque es la que decide si la pantalla de secciones puede prometer lo que promete.

Hoy la app le cobra la media placa entera al mueble que la cruzó. La consecuencia es que **sacar o poner un panel casi nunca mueve el precio** —media placa son 25.162 cm² y un lateral son 4.144— y que a veces lo mueve al revés: en la cocina en L de QTH, poner la punta a la vista, en placa revestida, sale 127.875 *más barata* que ponerla contra la pared en blanca, porque ese lateral sacado de la pila blanca la hace caer por debajo del escalón.

Si la media sobrante vuelve al taller, el mueble no debería pagarla entera y hay que repartirla de otra forma. Si se la cobra, está bien como está y lo que hay que revisar es qué le mostramos como "ahorro". Está en `DEUDA-MOTOR.md` §20 con la medición completa.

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

**El estante del rincón lo asumimos en L, en dos rectángulos, como el piso.** Es lo que se ve en la foto del rincón armado. Si lo cortás de otra forma, cambia el dibujo y unos centímetros de placa, no el precio.

**Las hojas de la puerta del rincón nacen en 45 cm cada una.** Es un número nuestro: no sale de ningún presupuesto. La app lo acota a lo que entra en cada brazo y vos lo corregís tocando el rincón. ¿Cuánto hacés de ancho cada hoja, normalmente?

**¿Qué hoja de la puerta del rincón va bisagrada al mueble?** La app dibuja la de la pared 1 colgada del lateral de su brazo y la de la pared 2 plegándose sobre ella. Es solo para la vista 3D, no cambia ningún número. Si las armás al revés, se da vuelta.

**La segunda hoja del rincón la cortamos un espesor más angosta que el ancho cargado**, porque arranca detrás del canto de la primera. Si vos las cortás las dos enteras y resolvés el encuentro de otra forma, es 1,8 cm de placa: no mueve el precio, pero conviene saberlo.

**¿Cuánto mide de alto el zócalo?** Sabemos que lo cortás de la misma placa y que corre solo por el frente —con eso ya entra en la cuenta de placas, que antes no entraba—, pero no cuánto mide. Está puesto en 10 cm, que es una suposición nuestra: no aparece en ninguna hoja del cuaderno.

**El zócalo, ¿lo cortás a lo largo de la tira o parado?** O sea: la veta, ¿corre a lo largo del zócalo o de arriba abajo? Asumimos a lo largo, porque parado se ve raro y además desperdicia placa. Es una suposición nuestra.

**El alto que me das de un mueble, ¿incluye el zócalo o va sin él?** Si un bajo mesada mide 74, ¿son 74 con el zócalo adentro —y entonces la puerta mide 64— o son 74 de cuerpo más 10 de zócalo abajo? Cambia el precio y cambia la altura que sale en el PDF.

**¿Cuál es el módulo más angosto que hacés?** Cuando en la pared ya no queda lugar, la app propone una sección de 20 cm y ese número no sale de ningún lado: lo elegimos nosotros. Geométricamente entra cualquier cosa por encima de 3,6 cm, pero un módulo de 5 cm no es un módulo. Con tu número, la sugerencia deja de ser inventada.

**¿"Sección" se entiende?** En la pantalla donde vas armando la pared, a cada pedazo del mueble la app le dice *sección*. Vos decís *módulo*, pero le decís módulo también al mueble entero, así que usarlo para una sola parte se prestaba a confusión. Si preferís otra palabra, se cambia en un lugar.

---

## Y esto no es una pregunta

Mostrale la pantalla de cuerpos en el celular y **no lo ayudes**. Mirá dónde duda, qué toca primero, qué no encuentra.

Es lo más valioso que se puede hacer en esta etapa y no sale de ninguna lista de preguntas.
