# ADR-0005 · ¿Qué hace Zene distinto a lo que ya existe?

- **Estado**: propuesto
- **Fecha**: 2026-12-10 18:40
- **Alcance**: producto, video y README del jurado

## Contexto

La rúbrica da 15 puntos a "una idea o una forma de resolverla que no habíamos visto". Ya
existen herramientas que generan 3D con IA (ver `docs/problema.md`):

- **Generadores de un objeto** (Meshy, Tripo, Hunyuan3D): un modelo por pedido, minutos
  y créditos por cada uno, y nadie decide qué objetos lleva el lugar ni dónde van.
- **Generadores de mundos** (Marble de World Labs, y otros de texto a mundo como Rosebud
  y Project Genie): un mundo para ver en pantalla, sin QR para el salón, sin realidad
  aumentada sobre la mesa y sin revisar que la escena tenga sentido.
- **Herramientas de 3D** (Blender): piden instalar programas y saber 3D.

## Opciones consideradas

### A · Generar el mundo entero con IA de un golpe
- A favor: impacto visual inmediato.
- En contra: no se puede editar ni exportar por piezas, no sirve para realidad aumentada
  sobre una mesa y compite de frente con Marble.
- **Por qué se rechazó**: sería un clon peor de algo que ya existe.

### B · Un equipo de agentes que arma la escena con piezas reales y la entrega lista para el salón
- La escena se compone de piezas CC0 del catálogo. Solo la pieza que falta la diseña
  Claude.
- El código acomoda y valida: nada flota, nada se encima y la entrada queda libre.
- El resultado es un enlace con QR, recorrido en el celular, realidad aumentada sobre la
  mesa y un .glb que se abre en Blender o Godot.
- La línea de tiempo muestra en vivo cómo los agentes planean, se corrigen y revisan.
- También funciona dentro de Deska, donde otros agentes la usan con acciones.
- A favor: nadie de la lista entrega las cuatro cosas juntas (escena validada, enlace con
  QR, realidad aumentada y archivo editable).
- En contra: el resultado se ve low-poly, no fotorrealista.

### C · Generar cada objeto con IA y acomodarlo a mano
- **Por qué se rechazó**: lento, caro, de estilos dispares, y la persona tendría que
  saber 3D para acomodar.

### D · Un visor de catálogo sin agentes
- **Por qué se rechazó**: no cumple "los agentes hacen el trabajo".

## Decisión

Opción B. La frase para el video y el README: "Describe un lugar y un equipo de agentes
lo arma, lo revisa y te lo entrega con un QR para recorrerlo en el celular o ponerlo
sobre la mesa."

## Consecuencias

- (+) El diferencial se ve en el video sin explicarlo: la línea de tiempo con
  correcciones y el QR en el salón.
- (+) El .glb exportable lo vuelve útil más allá de la demo.
- (−) Lo low-poly se dice de frente en la app y en el README, para que nadie espere
  fotorrealismo.
- (−) Vigilar que la pieza diseñada por Claude se reconozca. Si no, el templo cambia a
  castillo (riesgo R2).

## Evidencia frente a supuestos

| Afirmación | ¿Evidencia o supuesto? | Fuente o cómo se comprobará |
|---|---|---|
| Marble crea mundos para ver en el navegador | Evidencia | Sitio de World Labs, revisado en M1 el 10 dic |
| Ninguno de los generadores revisados entrega escena validada, QR, realidad aumentada y .glb juntos | Supuesto (revisión de M1) | Volver a revisar Marble, Rosebud y Project Genie antes de grabar |
| A una docente le sirve más una escena recorrible que una imagen | Supuesto | Entrevista de `docs/entrevistas.md` |

## Pendientes

- Que el equipo acepte la frase del video.
- Entrevista a una docente para el testimonio.
