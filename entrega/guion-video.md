# Guion del video (2:00 como máximo)

Escrito en M2, antes de construir, y afinado el 11 de diciembre con el producto real. Unas
220 palabras de voz. Todo lo que se ve es una corrida real en https://zene.pluver.com; las
esperas se cortan con un letrero de tiempo real. Subtítulos quemados y voz de alguien del
equipo.

| # | Tiempo | Bloque | En pantalla | Voz | Se graba en |
|---|---|---|---|---|---|
| 1 | 0:00 a 0:10 | Problema | Una maestra de noche frente a su computadora (actuado por el equipo, se dice en el letrero). En el proyector, una foto plana de un templo. Abajo, en chico: «75.4 % de los docentes usa recursos que diseña él mismo · Mejoredu». | «Mañana una maestra tiene que explicar un templo maya. Lo único que tiene es una foto en el proyector.» | Toma con una persona |
| 2 | 0:10 a 0:22 | La persona pide | Inicio de zene. Escribe en la caja: «Un templo maya escalonado con su plaza, un altar al frente, estelas y palmeras alrededor». Toca «Crear escena». | «Con zene lo describe en una frase. No sabe 3D y no lo necesita.» | URL pública (RF-01) |
| 3 | 0:22 a 0:55 | Los agentes trabajan | La línea de tiempo avanza con Planificador, Buscador, Constructor y Revisor. Zoom al **Rechazo** del Revisor y a la **Corrección**. Letrero «tiempo real: 27 s». Aparece el templo y la cámara lo recorre. | «Cuatro agentes trabajan por ella. El Planificador decide qué lleva el templo y dónde va cada pieza. El Revisor encontró un error y lo mandó corregir. En menos de un minuto, la escena está lista.» | URL pública (RF-01, RF-02) |
| 4 | 0:55 a 1:15 | Compartir y cambiar | Tarjeta «Comparte tu escena» con el QR. Un celular escanea, recorre el templo en primera persona y toca «Ver en AR»: el templo sobre un pupitre. Vuelta a la computadora: «Agrega una fuente frente al altar», sale la versión 2 con el mismo enlace. | «La comparte con un QR. Sus alumnos la recorren en el celular o la ponen sobre la mesa. ¿Quiere un cambio? Lo pide con otra frase y el enlace no cambia.» | URL pública y un Android (RF-03, RF-04) |
| 5 | 1:15 a 1:38 | Por dentro | Diagrama de una línea: frase → Planificador (Sonnet 5.5) → validador en código → Haiku 5.5 corrige → `.glb`. Junto, los números: 97 modelos CC0 · 5 reglas del validador · de 1 a 4 centavos de dólar por escena, con tope de 25. | «Claude planea y corrige, pero quien decide si la escena es válida es el código: nada encimado, nada flotando, solo piezas que existen. Cada escena cuesta unos centavos y tiene un tope.» | Diagrama y la línea de tiempo |
| 6 | 1:38 a 1:52 | En Deska | El panel de zene en Deska. Otro agente de Deska pide una escena con `create_scene` y entrega el enlace con `get_share_link`. | «Y vive en Deska: otro agente puede pedir una escena, revisarla y compartirla desde el panel.» | App de Deska (RF-05) |
| 7 | 1:52 a 2:00 | Cierre | zene.pluver.com, el repo y «Claudepeteros Inc.». | «zene. Describe un lugar. Compártelo en 3D.» | |

Palabras de la voz: unas 220 · Duración estimada: 2:00

## Condiciones antes de grabar

- **El rechazo del Revisor tiene que ser real.** Ya salió en los evals de René (11 dic, `eval-21c0bdfa`): el caso `trap-dense` de `evals/casos.json`, «Un altar maya con ofrendas apiladas: cuatro torres de cinco piezas distintas, una encima de otra, cada pieza de diferente tamaño (unas al doble, otras a la mitad)», se rechazó 2 veces y se corrigió. Para la toma 3 hay dos caminos: grabar ese pedido (la voz dice «un altar maya» en lugar de «el templo»), o correr el templo varias veces y grabar una corrida en la que el Revisor rechace. No se finge.
- **Toma 6 solo si el panel funciona en Deska.** Si no está, sus 14 segundos pasan a la toma 3 (más recorrido) y a la toma 5.
- **Toma 4 con AR solo si se probó en Android** (tarea V-0b). Si no, se muestra el recorrido en el celular y se quita «o la ponen sobre la mesa».
- Las cifras de la toma 5 se vuelven a medir el sábado con la corrida que se grabe.

## Lista de tomas para grabar

- [ ] Toma 1: la maestra (actuada) con la foto plana del templo.
- [ ] Toma 2: escribir el pedido en la URL pública.
- [ ] Toma 3: línea de tiempo con el rechazo y la corrección reales, y la escena terminada.
- [ ] Toma 4a: escanear el QR con un Android y recorrer el templo.
- [ ] Toma 4b: realidad aumentada sobre una mesa.
- [ ] Toma 4c: pedir el cambio y ver la versión 2.
- [ ] Toma 5: diagrama y números de la corrida grabada.
- [ ] Toma 6: panel en Deska con otro agente usando `create_scene` y `get_share_link`.

## Medición final

- Duración (`ffprobe`): [[segundos]] (máximo 120)
- Volumen integrado: [[LUFS]]
- Subtítulos revisados a mano: [[✓/✗]]
- Todo lo que se ve se reproduce en la URL pública: [[✓/✗]]
- El resultado terminado se ve completo: [[✓/✗]]
