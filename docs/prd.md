# PRD · Zene, escenas 3D listas para mostrar

Propuesto el 10 de diciembre de 2026 a las 3:30 p.m. y **congelado** con el «sí» del
equipo: los 5 obligatorios aprobados, templo maya como caso del video y castillo de
respaldo. Respuestas en "Preguntas para continuar" del hub de Notion. La arquitectura
está en `docs/arquitectura.md`.

## Problema y usuario

Una docente necesita mostrar mañana un lugar que sus alumnos no conocen y solo tiene
fotos planas. Hacer una escena 3D a la medida pide un artista o saber 3D. Detalle y
evidencia en `problema.md`.

## Propuesta

Describe un lugar con una frase y recibe, en minutos, un enlace con QR para recorrerlo en
el celular o verlo en realidad aumentada sobre la mesa. Un equipo de agentes lo arma,
revisa su propio trabajo y lo publica.

## Métrica de éxito de la demo

En la URL pública, sin cuenta: escribir "un templo maya con su plaza y un altar", ver la
línea de tiempo de los agentes con al menos una corrección del validador, y en menos de
3 minutos abrir el enlace con QR, recorrer la escena en el celular y ponerla en realidad
aumentada. La misma escena aparece en el panel de Deska.

## MoSCoW

**Must** (sale en el guion del video, 5 como máximo)
1. RF-01 · Pedir un lugar con una frase y recibir la escena armada.
2. RF-02 · Línea de tiempo de los agentes con al menos una corrección real del validador.
3. RF-03 · Enlace público con QR y recorrido en primera persona (celular y computadora).
4. RF-04 · Realidad aumentada con `<model-viewer>` en Android.
5. RF-05 · Panel "Mis escenas" en Deska con acciones `create_scene`, `get_scene`,
   `get_screenshot` y `get_share_link`.

**Should**
- Pirámide escalonada y muros generados por código para lugares sin modelo en el
  catálogo (lo pide el caso del templo).
- Una pieza central generada con IA (Meshy o Rodin por fal.ai) con caché.
- Agente probador que recorre la escena y confirma que se llega a cada punto.
- Crítico visual que revisa una captura de la escena.
- Realidad aumentada en iPhone (Quick Look).
- Dictar el pedido por voz.
- Botón "Descargar .glb" para Godot o Blender.

**Could**
- Segundo y tercer pedido probados (un castillo de cuento, un cuarto de museo).
- Elegir el ángulo de inicio del recorrido.

**Won't** (no entra, escrito para no discutirlo a las 3 a.m.)
- Login, cuentas o recuperación de contraseña.
- Edición manual de la escena.
- ViroReact, perfil dedicado de Blender, realidad virtual, Unity o Unreal.
- Escenas exteriores grandes, terreno y personajes animados.
- Búsqueda por significado con pgvector: el catálogo es un JSON con etiquetas.
- Varios estilos de modelos: un solo paquete (Kenney).
- Pagos.

## Lo que NO hace

- No reproduce un lugar real con exactitud histórica: arma una escena ilustrativa con
  modelos low-poly. Se dice así en la app y en el README.
- No genera cada objeto con IA: usa librerías CC0 y solo genera lo que falta.
- No guarda datos de alumnos ni pide cuenta.

## Plan por bloques

Roles (se asignan nombres en `vault/equipo.md`): **Agente y prompts**, **Motor**
(acomodo, validador, .glb), **Visor y Deska** (web, AR, QR, panel), **Datos y deploy**
(catálogo, fal.ai, Supabase Storage, EasyPanel o Vercel), **Demo** (guion, video,
descripción desde el viernes).

| Bloque | Horario | Dueño | Objetivo | Congelamiento |
|---|---|---|---|---|
| 1 | jue 15:30 a 18:00 (sede) | todos | Contrato JSON de la escena, runtime único, los 3 pedidos. Pruebas de hoy: panel de Deska con un .glb, pirámide por código, `<model-viewer>` en AR. Esqueleto del repo con Vite y el servidor | alcance 17:00, diseño 18:00 |
| 2 | jue 19:00 a 22:00 (remoto) | Agente, Motor, Visor | Pedido → JSON → escena con modelos de librería → visor web en la URL pública | primer deploy 22:00 |
| 3 | vie 13:00 a 17:00 (sede) | todos | Validador, línea de tiempo, enlace con QR, AR, panel de Deska con acciones | funciones 17:00 |
| 4 | vie 18:00 a 21:00 | Agente, Datos | Pieza central con IA, probador, crítico visual, escenas de respaldo grabadas | jurado simulado 21:00 |
| 5 | vie 21:00 a sáb 08:00 | todos | Arreglos del jurado, calidad, README con instalación del panel | código 08:00 |
| 6 | sáb 08:00 a 11:30 | Demo, todos | Grabar y editar el video, descripción, segundo jurado | video 10:30, entrega 11:30 |

Nada se despliega del sábado 11:30 a.m. a la premiación de las 2:00 p.m.

## Cambios después del congelamiento

| Fecha | Cambio | Qué se cayó para hacerle espacio | Aprobó |
|---|---|---|---|
| 2026-12-10 18:33 | Edición por conversación (RF-08, Must): cada mensaje crea una versión nueva bajo el mismo enlace. Dictado con la Web Speech API (RF-09, Should). Panel B de Deska también para el sábado | Edición manual con arrastrar y soltar queda fuera. Si falta tiempo, el probador (RF-07) baja a Won't | RekDev, en la arquitectura de Notion |
