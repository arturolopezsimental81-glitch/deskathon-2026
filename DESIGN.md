# Diseño · Zene

Sistema de diseño **v1.0** (PDF del equipo «zene — Sistema de diseño», 10 de diciembre de 2026).
Premium y minimalista: grises cálidos, oscuro por defecto, el verde solo como acento y la escena 3D
como única fuente de color. Mucho aire y una sola acción visible por pantalla. La voz es de tú, sin
emojis ni jerga 3D (excepto «Exportar .glb», que el equipo decidió dejar).

Maquetas de las 9 láminas (inicio, editor, tarjeta de fin, vista pública, AR, exportar, panel «Mis
escenas», estados y la hoja del sistema), en claro y oscuro, escritorio y celular: artifact «Zene ·
diseño» (https://claude.ai/artifact/TQQJ8uqB2JxuCyvGKE8Mea).

La identidad anterior (madera en barras, cielo azul en el visor) **ya no aplica**: el PDF v1.0 no la
incluye.

## Dónde vive

Todo el sistema está en `packages/ui` (`@zene/ui`). Las apps importan `@zene/ui/globals.css` y los
componentes desde `@zene/ui`. `<html class="dark">` da el tema oscuro, que es el de inicio. Sin la
clase se ve el claro.

**Los colores se cambian en `packages/ui/src/tokens.ts` y `globals.css`, nunca con hex en una
pantalla.** La prueba `packages/ui/test/tokens.test.ts` falla si:
- los dos archivos no coinciden;
- un par de texto y fondo baja de 4.5:1 en cualquier tema;
- un borde de campo o el anillo de foco baja de 3:1 contra el fondo, la tarjeta o el escenario.

## Jerarquía de componentes

Cada nivel solo usa el de abajo.

| Nivel | Qué hay | Dónde |
|---|---|---|
| 1. Tokens | Color (claro y oscuro), tipografía, radios, movimiento | `src/tokens.ts`, `src/globals.css` |
| 2. Primitivos | `Button` (primary, secondary, ghost, link, icon; sm, md, lg), `Badge`, `Input`, `PromptBox`, `Isotype` y `Logo` | `src/primitives/` |
| 3. Componentes | `AgentTimeline`, `Card`, `ExampleChip`, `Notice`, `PivotTabs`, `SceneCard`, `SceneStage`, `ShareCard`, `ViewerControls`, `GenerationProgress`, `GenerationStepper`, `ObjectLabel` | `src/components/` |
| 4. Patrones | `EditorLayout` (columna de 420 px y escena), `PanelShell` (barra lateral de Deska), `TopBar` | `src/patterns/` |
| 5. Pantallas | Inicio, editor, tarjeta de fin, vista pública, AR, exportar, panel «Mis escenas» | `apps/web`, panel de Deska |

El visor 3D (`SceneView`) vive en `packages/viewer` y se pasa como hijo de `SceneStage`.

## Color

Variables de shadcn. Los valores exactos están en `packages/ui/src/tokens.ts`.

| Token | Clase | Uso |
|---|---|---|
| `background` / `card` / `border` | `bg-background`, `bg-card`, `border-border` | Fondo, tarjetas, bordes finos |
| `foreground` / `muted-foreground` | `text-foreground`, `text-muted-foreground` | Texto principal y secundario |
| `primary` / `primary-foreground` | `bg-primary`, `text-primary-foreground` | **Solo** la acción principal de la pantalla |
| `secondary` | `bg-secondary` | Botón secundario, elemento activo de una lista |
| `destructive` | `text-destructive`, `bg-destructive` | Errores, siempre con ícono |
| `input-strong` | `border-input-strong` | Extensión AA de zene: borde de campos, caja del pedido, chips y secundario con borde |
| `ring` | `ring-ring`, `outline-ring` | Foco visible |
| `stage` / `stage-light` | utilidad `stage` | Escenario gris cálido detrás de la escena |
| `logo-1..3` | dentro de `Isotype` | Solo el isotipo |

Extensiones AA sobre el PDF, medidas en la prueba:
- `--input-strong` (#867868 claro, #7A6E63 oscuro): el `--input` del PDF no llega a 3:1 contra el fondo.
- `--ring` claro es #2B8572 (el PDF da #2F8F7A, que mide 2.95:1 sobre el escenario). Ahora da 3.35:1.

## Tipografía

| Estilo | Fuente | Uso |
|---|---|---|
| Display XL 96/92, Medium, minúsculas | Bricolage Grotesque | Portada en escritorio |
| Display 64/64, Medium, minúsculas | Bricolage Grotesque | Títulos de página grandes, vista pública |
| Títulos de 24 px o más y el wordmark «zene» | Bricolage Grotesque | Encabezados de sección |
| Interfaz: cuerpo, botones, etiquetas | Inter | Todo lo demás |

Las dos fuentes van empaquetadas con `@fontsource-variable` (sin CDN, sirven dentro de Deska). Como
máximo 5 niveles tipográficos por pantalla.

## Forma y movimiento

- Radios 2, 4, 6 y 10 px (`rounded-sm` a `rounded-xl`). La caja del pedido usa `xl`.
- **Sin sombras.** La profundidad sale del color de la superficie y del borde.
- Botones de 36, 44 y 52 px. Toque mínimo de 44 px en celular.
- Entradas de 220 ms con `cubic-bezier(.2,.8,.2,1)` y salidas de 150 ms, nada lineal. Con
  `prefers-reduced-motion` no hay desplazamientos ni giro de cámara.

## Reglas

- Un objetivo y un solo botón primario por pantalla. En un error, «Reintentar» toma el verde y lo demás baja a secundario.
- El resultado primero: la escena y «Compartir» arriba, el detalle de los agentes después.
- Prevención de errores: un ejemplo llena la caja y no envía. La caja se desactiva mientras se arma una versión. Enter envía; el contador aparece desde 400 caracteres.
- Estados con ícono, nunca solo color. Foco visible. Rechazo y corrección del Revisor con su `Badge`.
- El QR siempre es negro sobre blanco, en los dos temas.
- Sin degradados morados, sin emojis, sin tarjetas dentro de tarjetas, sin textos de relleno, sin todo centrado.
- La escena nunca se ilustra con IA de imagen: renders de zene o el escenario vacío.

## Decisiones de la revisión

- Agentes de la línea de tiempo: Planificador, Buscador, Constructor y Revisor, como en la arquitectura.
- El visor 3D es un grupo con foco, `aria-roledescription="visor 3D"` y controles flotantes de 44 px además del arrastre.
- La vista pública se diseña celular primero: visor 4:5 y acciones abajo, al alcance del pulgar.
- En el panel de Deska el primario es «Copiar enlace». Si WebGL falla, se muestra la captura, un aviso y el enlace.
- Mensaje de éxito al exportar: «Escena exportada». El toast de error no se va solo y ofrece «Reintentar».

## Pendientes

- Cambiar el isotipo provisional de `Isotype.tsx` por el definitivo de Miguel.
- Confirmar con René qué valor de `job_events.agent` corresponde a cada uno de los 4 nombres de la línea de tiempo (tarea A-8 de `docs/bitacora.md`).
