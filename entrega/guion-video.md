# Guion del video (2:00 como máximo)

Escrito en M2, antes de construir. Lo que no está aquí no entra al MVP. Se afina en M8
con las pantallas reales. Unas 250 palabras de voz en total. Todo lo que se ve es una
corrida real en la URL pública; las esperas se cortan con letrero de tiempo real.

| # | Tiempo | Bloque | En pantalla | Voz | Se graba en |
|---|---|---|---|---|---|
| 1 | 0:00 a 0:10 | Problema | Una docente en su mesa, de noche, con su planeación de historia: "Mañana: templo maya". En su pantalla, una foto plana del templo. | "Mañana Laura tiene que explicar un templo maya. Lo único que tiene es una foto." | Toma real con una persona |
| 2 | 0:10 a 0:25 | La persona pide | Escribe o dicta en una sola caja: "Un templo maya con su plaza y un altar, para mi clase de quinto". Botón "Armar escena". | "Lo describe con una frase. No sabe 3D ni programa." | URL pública (RF-01) |
| 3 | 0:25 a 1:15 | Resultado terminado | La línea de tiempo de los agentes avanza: el planeador decide qué lleva el templo, el buscador consigue los modelos, el código acomoda, el validador rechaza un objeto flotando y el acomodador lo corrige. Aparece la escena, el enlace y el QR. Un alumno escanea el QR, recorre el templo en su celular y lo pone en realidad aumentada sobre su pupitre. | "Un equipo de agentes arma el lugar, revisa su propio trabajo y le entrega un enlace. Sus alumnos lo recorren o lo ponen sobre su mesa." | URL pública (RF-01, RF-02, RF-03, RF-04), celular Android |
| 4 | 1:15 a 1:40 | Por dentro | Diagrama de los agentes. El validador en código. Números reales: tiempo por escena, objetos de librería contra generados, costo de la escena. | "El modelo solo decide qué va y dónde. El código acomoda y valida. Solo se genera con IA lo que no existe." | Pantalla de la app y diagrama |
| 5 | 1:40 a 1:52 | En Deska | El panel "Mis escenas" en Deska con la escena en 3D. Otro agente de Deska pide una escena con `create_scene` y la ve con `get_screenshot`. | "También vive en Deska: cualquier agente puede pedir y revisar escenas." | App de Deska (RF-05) |
| 6 | 1:52 a 2:00 | Cierre | URL, QR, repo y equipo. | "Para quien necesita mostrar un lugar sin saber 3D." | |

Palabras de la voz: unas 120 · Duración estimada: 2:00

## Lista de tomas para grabar

- [ ] Toma 1: docente real (o actor del equipo) con la foto plana del templo.
- [ ] Toma 2: escribir el pedido en la URL pública.
- [ ] Toma 3a: línea de tiempo de agentes con la corrección del validador (corrida real acelerada).
- [ ] Toma 3b: escanear el QR con un celular Android y recorrer el templo.
- [ ] Toma 3c: realidad aumentada sobre una mesa.
- [ ] Toma 4: diagrama y números de la corrida.
- [ ] Toma 5: panel en Deska con otro agente usando `create_scene`.

## Medición final

- Duración (`ffprobe`): [[segundos]] (máximo 120)
- Volumen integrado: [[LUFS]]
- Subtítulos revisados a mano: [[✓/✗]]
- Todo lo que se ve se reproduce en la URL pública: [[✓/✗]]
- El resultado terminado se ve completo: [[✓/✗]]
