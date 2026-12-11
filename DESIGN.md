# Diseño · Zene

Identidad del equipo (Miguel, 10 de diciembre de 2026): cálida y rústica, sobria, un solo color de
acción (jade), madera real solo en barras, Inter, isotipo de tres piedras en equilibrio, voz de tú sin
emojis ni jerga 3D. Sobre esa identidad, la interfaz es **premium y minimalista**: mucho aire, la
escena como protagonista y una sola acción visible por pantalla.

Maquetas de las 7 pantallas con sus estados, la hoja del sistema y las dudas abiertas: artifact «Zene · diseño» (https://claude.ai/artifact/TQQJ8uqB2JxuCyvGKE8Mea). Revisadas por dos agentes independientes (accesibilidad AA y apego a la identidad) y unificadas en una sola escena, una sola tarjeta de compartir y un solo editor.

Direcciones elegidas el 10 de diciembre:
- **Inicio y web pública: A «Galería».** La escena se ve antes que cualquier instrucción, así que se
  entiende en 3 segundos y luce en el video.
- **Editor: A «Conversación».** Pedir un cambio con otra frase en un chat se entiende sin explicación.
  De B se toma el encabezado «Versión 2» dentro de la respuesta, para que «El enlace no cambia» se lea solo.
- **Panel de Deska: B «Taller».** La barra lateral de madera con «Mis escenas» tiene sentido cuando ya
  hay escenas guardadas.

## Dónde vive

Todo el sistema está en `packages/ui` (`@zene/ui`). Las apps importan `@zene/ui/globals.css` y los
componentes desde `@zene/ui`. **Los colores se cambian en `packages/ui/src/tokens.ts` y
`globals.css`, nunca con hex en una pantalla.** La prueba `packages/ui/test/tokens.test.ts` falla si
los dos archivos no coinciden o si un par de texto y fondo baja de AA (4.5:1) en cualquier tema.

## Jerarquía de componentes

Cada nivel solo usa el de abajo.

| Nivel | Qué hay | Dónde |
|---|---|---|
| 1. Tokens | Color (claro y oscuro), tipografía, espacio, radios, movimiento | `src/tokens.ts`, `src/globals.css` |
| 2. Primitivos | `Button` (primario y enlace), `PromptBox`, `StateIcon` (· ! ✓), `Tag`, `Isotype` y `Logo` | `src/primitives/` |
| 3. Componentes | `AgentTimeline`, `SceneFrame`, `SceneCard`, `ShareCard`, `QrFrame`, `WoodBar` | `src/components/` |
| 4. Patrones | `EditorLayout`, `PublicTopBar`, `PanelShell` | `src/patterns/` |
| 5. Pantallas | Inicio, editor, tarjeta de fin, vista pública, AR, exportar, panel «Mis escenas» | `apps/web`, `apps/deska-panel` |

Propuestos en los wireframes y aceptados, todavía sin código: `ExampleThumb` (miniatura de ejemplo),
`Notice` (aviso con ícono) y `ControlsHint` (ayuda de controles). El visor 3D (`SceneView`) vive en
`packages/viewer` y se pasa como hijo de `SceneFrame`.

## Tokens

Los valores exactos están en `packages/ui/src/tokens.ts`. En Tailwind se usan como clases:

| Token | Clase | Uso |
|---|---|---|
| `bg` / `surface` / `border` | `bg-background`, `bg-card`, `border-border` | Fondo, tarjetas, bordes finos |
| `ink` / `ink-muted` | `text-foreground`, `text-muted-foreground` | Texto principal y secundario |
| `action` / `on-action` | `bg-primary`, `text-primary-foreground` | **Solo** el botón primario |
| `link` | `text-link` | Enlaces y acciones secundarias |
| `success` / `warning` / `danger` / `neutral` | `text-success`, `text-warning`, `text-danger`, `text-state-neutral` | Estados, siempre con ícono |
| `tag-bg` / `tag-ink` | `bg-tag`, `text-tag-ink` | Etiquetas |
| madera | utilidad `wood` (con `wood-scrim` en claro) | Solo barras y marco del QR |
| cielo | utilidad `sky` | Fondo de la escena mientras no hay visor |

## Escala tipográfica (5 niveles como máximo por pantalla)

| Estilo | Clase | Uso |
|---|---|---|
| display 48/52, 700 | `text-display` | Inicio y vista pública en escritorio. En celular, `text-h1` |
| h1 30/36, 700 | `text-h1` | Título de página |
| h2 20/26, 600 | `text-h2` | Título de tarjeta o sección |
| wordmark 20/24, 700 | `text-wordmark lowercase` | «zene» junto al isotipo |
| body 15/22 | `text-body` | Texto corrido, botones |
| small 13/18 | `text-small` | Metadatos y mensajes de la línea de tiempo |
| label 11/14, 600 | `text-label uppercase` | Rótulos sobre madera |

## Movimiento

Entradas con `ease-zene` (cubic-bezier(.2,.8,.2,1)) de 200 a 300 ms, salidas de 150 ms, nada lineal.
Los pasos nuevos de la línea de tiempo entran con `animate-enter` (4 px y opacidad). Con
`prefers-reduced-motion` no hay desplazamientos ni giro de cámara.

## Reglas

- Un objetivo y un solo botón primario por pantalla. Lo demás es enlace.
- El resultado primero: la escena y «Compartir» arriba, el detalle de los agentes plegable.
- Prevención de errores: un ejemplo llena la caja y no envía. La caja se desactiva mientras se arma una versión.
- Estados con ícono, nunca solo color. Foco visible, 44 px de toque, botón primario de 52 px en celular.
- Madera solo en barras y marco del QR. Nunca detrás de párrafos ni del botón primario.
- Sin degradados morados, sin emojis, sin tarjetas dentro de tarjetas, sin textos de relleno, sin todo centrado.
- La escena nunca se ilustra con IA de imagen: renders de Zene o, mientras tanto, el cielo de `sky`.

## Decisiones de la revisión

- `!` en `warning` = rechazo del Revisor o aviso. Un fallo es `danger` con «!» de contorno y texto en `ink`.
- «Dictar» y «Detener» son enlaces. El primario del panel es «Copiar enlace».
- Sobre madera: foco en `on-wood`, isotipo simple en `logo-3`, y en oscuro un borde fino en `on-wood-muted` para la placa activa y el marco del QR.
- El visor 3D es un grupo con foco, `aria-roledescription="visor 3D"` y botones de 44 px «Girar», «Acercar» y «Alejar» además del arrastre.

## Pendientes

- Cambiar el isotipo provisional de `Isotype.tsx` por los SVG de Miguel (`zene-isotipo-*.svg`).
- Cambiar `wood-fallback` por las texturas reales en WebP de 80 KB como máximo (`madera-claro`, `madera-oscuro`).
- Confirmar el color del cielo del visor (propuesta: `sky-top` y `sky-bottom` en los tokens).
