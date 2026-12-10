# Problema

## Usuario

Una docente de primaria o secundaria en México que mañana tiene que explicar un lugar que
sus alumnos nunca han visto: un templo maya, una plaza colonial, el salón de un museo. Lo
prepara la noche anterior, sola, con su computadora o su celular, sin saber 3D ni
programar.

## El dolor

Para mostrar un lugar solo tiene imágenes planas, videos de otros o un modelo 3D que no
puede pedir a la medida. Una escena 3D hecha para su clase le tomaría a un artista horas
o días. Por eso arma sus propios materiales con lo que encuentra, y el lugar que quiere
explicar sigue siendo una foto en el proyector.

## Cómo lo resuelve hoy y por qué falla

- **Imágenes y videos de internet:** no se recorren, no se ven desde otro ángulo y no
  son del lugar exacto que ella quiere mostrar.
- **Generadores de modelos con IA** (Meshy, Tripo, Hunyuan3D): crean un objeto por
  pedido. No deciden qué objetos lleva la escena ni dónde van, y cada modelo tarda
  minutos y cuesta créditos.
- **Generadores de mundos con IA** (Marble de World Labs): crean un mundo para ver en el
  navegador, pero no dan un QR listo para el salón ni realidad aumentada sobre la mesa
  del alumno, y no revisan que la escena tenga sentido.
- **Herramientas de 3D** (Blender y similares): piden instalar programas y saber 3D.

## Evidencia

| Afirmación | Fuente | Fecha |
|---|---|---|
| En educación básica hay 1,237,782 docentes y 23,358,341 alumnos (SEP, Sistema Interactivo de Consulta Educativa, citado por la nota) | [UnoTV](https://www.unotv.com/nacional/mexico-con-mas-de-2-millones-de-maestros-para-mas-de-32-millones-de-alumnos-son-suficientes/) | ciclo 2024-2025 |
| El 75.4 % de los docentes realizó actividades y usó recursos diseñados por ellos mismos (encuesta de Mejoredu, periodo de educación a distancia) | [Resumen de la encuesta, Edomex](https://subeducacionbasica.edomex.gob.mx/sites/subeducacionbasica.edomex.gob.mx/files/files/Publicaciones/ResumenE-E.pdf) | periodo de pandemia, sin fecha exacta |
| Cuánto tiempo dedica una docente a preparar material visual de un lugar | sin datos (pendiente: entrevista en `docs/entrevistas.md`) | |
| Que una escena 3D recorrible mejore la clase frente a una imagen | sin datos | |

Lo que no tiene fuente se marca "sin datos" y no se usa en el video.

## Por qué con IA

El trabajo completo es decidir qué objetos necesita un lugar, conseguirlos, acomodarlos
sin que floten ni se encimen, revisar el resultado y publicarlo. Un equipo de agentes lo
hace en minutos: uno planea, otro consigue los modelos (primero de librerías CC0 y solo
genera con IA lo que falta), el código acomoda y valida, otro revisa una captura y otro
recorre la escena para confirmar que se puede llegar a cada punto. La docente solo
escribe o dicta lo que quiere mostrar y recibe un enlace con QR para recorrerlo en el
celular o verlo en realidad aumentada sobre el pupitre.

## Cómo se eligió

El equipo comparó 15 ideas con la rúbrica del evento (resultado de punta a punta,
agentes, consumidor, originalidad y video). Las tres primeras quedaron en un empate
técnico, entre 81 y 88 de 100 con el mismo criterio para todas: esta, "Dibuja tu nivel y
juégalo" (86) y una cotizadora para oficios (85). Se eligió esta porque el equipo ya
tenía diseñado el motor de agentes que la hace posible y porque su resultado (enlace, QR
y realidad aumentada) se usa sin instalar nada. "Dibuja tu nivel y juégalo" queda como
plan B con el mismo motor.
