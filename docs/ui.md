# Especificación de UI recomendada

> Copia de la página «Especificación de UI recomendada» del hub de Zene en Notion (10 de diciembre, 7:20 p.m.).
> En esta copia los dominios ya dicen `zene.pluver.com` y `api-zene.pluver.com`, y el CLI y los
> paneles se llaman `zene`, como decidió Arturo a las 6:55 p.m. Notion todavía dice
> `hackaton.pluver.com` y `claudepeteros`: hay que corregirlo allá.

<aside>
✏️

**Propuesta, no versión final.** El diseñador del equipo la valida. Ya tiene un sistema de diseño (sin pantallas): sus tokens y componentes base mandan sobre cualquier detalle visual de esta página. Las preguntas que necesita responder están al final.

</aside>

Esta página recomienda las pantallas, los flujos y los estados de Zen para la entrega del sábado. Sale de la arquitectura, los requerimientos (IDs `RF-UX-*`) y la rúbrica de Deskathon; lo que no tiene fuente está marcado como recomendación. La meta de diseño viene del criterio R3 (20 puntos): «Lo usaría alguien que no programa: se entiende sin explicación, se ve bien y resuelve algo que esa persona quiere».

## Sistema visual y flujo con el diseñador

Decidido el 2026-12-10:

- **Tecnología:** Tailwind CSS v4 y shadcn/ui, compilados con Vite, así que funcionan en el panel de Deska (sin CDN). La escena 3D sigue en React Three Fiber.
- **Sin pantallas en Figma.** El diseñador exporta sus tokens (Figma Variables en JSON o una lista escrita: colores, tipografía, espaciado, radios) y las especificaciones de los componentes base.
- **Mapeo:** los tokens van a las variables de shadcn (`--primary`, `--background`, `--foreground`, `--muted`, `--border`, `--radius`) en `globals.css`, y las fuentes al tema de Tailwind. Los componentes de `components/ui` se ajustan a su sistema, y los propios usan los mismos tokens.
- **Orden de trabajo:**
    1. Paquete `packages/ui` con los tokens y los componentes base: Button, Input, Card, elemento de la línea de tiempo y tarjeta para compartir.
    2. Las 7 pantallas de esta página, construidas con Claude Code.
    3. El diseñador revisa la app corriendo, en navegador y en celular, y pide ajustes sobre eso.
- **Claude Design** es opcional, solo para explorar estados que falten. No hay ida y vuelta a Figma.

## Principios

1. **Una frase y listo.** La persona (en la demo, una docente) solo escribe o dicta lo que quiere. Nada de formularios, menús de assets ni opciones 3D.
2. **Ver a los agentes trabajar.** La línea de tiempo y la escena en vivo son el corazón del video (R2, 25 puntos).
3. **Compartir es el final feliz.** Copiar el enlace, el QR y "Ver en AR" se ven al terminar, sin buscarlos.
4. **Quien recibe el enlace nunca ve el chat.** Solo el recorrido y la AR.
5. **Exportar .glb es secundario.** Está, pero no compite con compartir.

## Pantallas

### 1. Inicio y pedido (`/`)

- **Objetivo:** que alguien que llega por primera vez sepa qué hacer en 5 segundos.
- **Componentes:** título de una línea ("Describe un lugar y tenlo listo para mostrar"), caja de texto grande, botón de micrófono (dictado), botón "Crear escena", 3 pedidos de ejemplo como chips (templo maya, castillo de cuento, cuarto de museo) con su miniatura.
- **Estados:** vacío (placeholder con un ejemplo), escribiendo, dictando (micrófono animado y texto en vivo), enviando (botón con indicador), error de red.
- **Recomendación:** tocar un chip llena la caja, no envía solo, para que la persona vea que puede cambiar el texto.

### 2. Editor (`/c/:id?key=…`)

- **Objetivo:** ver cómo los agentes arman la escena y pedir cambios con otra frase.
- **Escritorio:** dos columnas. Izquierda (unos 380 px): historial del chat, línea de tiempo de los agentes y caja de mensaje. Derecha: escena 3D en vivo.
- **Celular:** la escena arriba (unos 55 % de la altura) y el chat con la línea de tiempo abajo, con la caja fija al fondo.
- **Línea de tiempo:** un renglón por evento de `job_events`, con ícono por agente y una frase simple: "Planeé el templo con 14 objetos", "El validador encontró una antorcha flotando", "La bajé al piso", "Revisé las capturas". Los rechazos y correcciones se destacan, porque son lo que el video necesita mostrar.
- **Escena en vivo:** aparece la caja provisional o el objeto en cuanto existe; la cámara gira despacio sola hasta que la persona toca la escena.
- **Estados:** en cola, trabajando (caja de mensaje desactivada con el texto "Esperando a que termine esta versión"), lista (tarjeta de fin), falló (motivo en lenguaje simple y botón "Intentar de nuevo"), clave inválida (mensaje y enlace a la vista pública).
- **Recomendación:** un aviso discreto al abrir el editor: "Guarda este enlace: es el único para editar tu escena", con su propio botón para copiarlo.

### 3. Tarjeta de fin (dentro del editor)

- **Componentes, en este orden:** enlace visible, **Copiar enlace** (botón principal, `RF-UX-10`), QR, **Ver en AR**, **Exportar .glb** (botón secundario o enlace de texto).
- **Estados:** copiado (el botón cambia a "Copiado" por 2 s), QR ampliado para proyectar (pantalla completa al tocarlo), versión nueva (la tarjeta dice "Versión 2 lista; el enlace no cambia").

### 4. Vista pública (`/s/:slug`)

- **Objetivo:** que un alumno o un cliente recorra la escena sin explicación.
- **Componentes:** escena a pantalla completa, título arriba, botón "Ver en AR", ayuda de controles que desaparece al primer movimiento (en celular: "Arrastra para mirar, toca para avanzar"; en escritorio: "WASD o flechas para caminar, arrastra para mirar").
- **Estados:** cargando (miniatura de la captura general mientras baja el .glb), escena no encontrada, escena todavía en proceso ("Se está creando, vuelve en un minuto").
- **Sin chat, sin línea de tiempo, sin botón de editar.**

### 5. Realidad aumentada (`/ar/:slug`)

- **Componentes:** model-viewer con el .glb de AR, botón grande "Poner en mi mesa", vista 3D que se puede girar si el teléfono no tiene AR.
- **Estados:** sin soporte de AR (mensaje y vista 3D normal), en escritorio (QR para abrirlo en el celular).

### 6. Exportar .glb

- Descarga directa del .glb de export con un texto corto: "Para Godot o Blender: File → Import → glTF 2.0". Sin pantalla propia.

### 7. Panels de Deska

- **Paquete A (sin red):** el mismo diseño del editor en el espacio del panel; sin caja de pedido propia, porque la escena llega por las acciones. Muestra escena, última línea de tiempo devuelta por el CLI, enlace, Copiar enlace y QR.
- **Paquete B (con red):** línea de tiempo en vivo.
- **Respaldo si WebGL falla en el panel:** captura general más línea de tiempo y enlace.
- **Restricción de diseño:** nada de fuentes o íconos por CDN; todo va empaquetado.

## Flujos

```mermaid
flowchart LR
  A["Inicio: escribe o dicta"] --> B["Editor: agentes trabajando"]
  B --> C["Tarjeta de fin"]
  C -->|Copiar enlace o QR| D["Vista pública /s"]
  D -->|Ver en AR| E["AR /ar"]
  C -->|Ver en AR| E
  C -->|Exportar .glb| F["Descarga"]
  C -->|Otro mensaje| B
```

| Flujo | Pasos | Requerimientos |
| --- | --- | --- |
| Crear | Inicio → escribir o elegir un ejemplo → Crear → editor con la línea de tiempo → tarjeta de fin | RF-FE-01, RF-UX-01 a 03 |
| Editar por conversación | En el editor, escribir "mueve el altar al centro" → caja desactivada → versión nueva con el mismo enlace | RF-UX-05, RF-UX-06 |
| Compartir | Tarjeta de fin → Copiar enlace (o mostrar el QR) → pegarlo en el chat del grupo | RF-UX-10, RF-FE-06 |
| Ver en AR | Abrir el enlace en el celular → Ver en AR → poner la escena en la mesa | RF-VIS-02 |
| Exportar | Tarjeta de fin → Exportar .glb → abrir en Godot o Blender | RF-ASM-02 |
| Desde Deska | Un agente corre el CLI → llama `create_scene` → el panel dibuja la escena → `get_share_link` | RF-DSK-01 a 03 |

## Celular y escritorio

| Pantalla | Prioridad recomendada |
| --- | --- |
| Vista pública y AR | Celular primero: ahí las abren los alumnos |
| Inicio y editor | Escritorio primero: ahí la docente prepara la clase y ahí se graba el video; en celular deben funcionar, no lucir |
| Panel de Deska | Escritorio, en el tamaño del panel |

## Criterios concretos de "se ve bien" (R3)

Recomendaciones para que la escena se vea terminada y no como una maqueta:

- **Cámara inicial:** vista a tres cuartos desde arriba que muestre toda la escena; en el recorrido, empezar en la entrada mirando hacia la pieza central.
- **Iluminación:** una luz de sol con sombras suaves y una luz ambiental cálida; nada de escenas planas sin sombras.
- **Cielo y fondo:** cielo de color o degradado en lugar de fondo negro o blanco.
- **Piso:** color o textura que contraste con los objetos.
- **Un solo estilo:** solo Kenney por escena (RNF-CAT-01).
- **Cajas provisionales:** con su etiqueta ("Altar, generándose"), nunca grises sin explicación.
- **Movimiento:** transiciones cortas cuando un objeto se mueve tras una corrección, para que el video muestre el arreglo.

## Ayuda para el primer uso

- Los 3 pedidos de ejemplo en el inicio, con miniatura.
- Una línea bajo la caja: "Ejemplo: un templo maya con su plaza y un altar, para la clase de mañana".
- En el editor, una sugerencia tras la primera versión: "Puedes pedir cambios: «agrega árboles alrededor de la plaza»".
- En la vista pública, la ayuda de controles que se va sola.

## Accesibilidad

- Contraste de texto AA como mínimo.
- Todo botón se usa con teclado y tiene etiqueta para lector de pantalla ("Copiar enlace", "Dictar").
- La línea de tiempo es una lista de texto, no solo íconos, y anuncia los eventos nuevos sin robar el foco.
- Respetar "reducir movimiento": sin giro automático de cámara.
- Objetivos táctiles de al menos 44 px en celular.
- El dictado es opcional: escribir siempre funciona.

## Tono de los textos

- Español, segunda persona, frases cortas, sin jerga 3D ni técnica ("escena", no ".glb", salvo en Exportar).
- Los agentes hablan en primera persona en la línea de tiempo ("Coloqué", "Corregí").
- Los errores dicen qué pasó y qué hacer: "No pudimos terminar la escena. Intenta de nuevo o cambia el pedido".

## Preguntas para el diseñador

1. ¿Puedes exportar tus tokens como Figma Variables en JSON (o, si no, una lista escrita de colores, tipografía, espaciado y radios)?
2. ¿Puedes pasar las especificaciones de los componentes base: Button, Input, Card, elemento de la línea de tiempo y tarjeta para compartir (tamaños, estados, variantes)?
3. ¿Tu sistema tiene componentes con una estructura poco común, que no salgan de ajustar un componente estándar de shadcn/ui?
4. ¿El nombre visible es Zen o Zene? El hub dice Zene y los documentos dicen Zen.
5. ¿Hay marca definida: logo, colores, tipografía? ¿La tipografía puede empaquetarse en el panel de Deska (sin CDN)?
6. ¿Editor en dos columnas en escritorio, o prefieres otra disposición?
7. ¿Qué pantallas priorizas en celular y cuáles en escritorio? ¿Estás de acuerdo con la tabla de arriba?
8. ¿Qué tanto detalle debe mostrar la línea de tiempo: solo frases, o también miniaturas de las capturas y costo?
9. ¿Íconos o avatares para cada agente (planner, placer, validator, reviewer, meshy)?
10. ¿Estilo de ilustración o miniaturas para los pedidos de ejemplo?
11. ¿La tarjeta de fin muestra el enlace completo o solo el botón Copiar enlace?
12. ¿Cómo se ve una caja provisional mientras Meshy genera un objeto?
13. ¿Modo oscuro, claro o ambos?
14. ¿Cómo se ven el panel A y el panel B dentro de Deska, y qué tamaño de panel tomamos como referencia?

## Fuentes

- Páginas hermanas en este hub: Arquitectura (Edición y experiencia de uso), Requerimientos funcionales y no funcionales, Stack del MVP
- [Criterios del jurado](https://deskathon.deska.dev/premios)