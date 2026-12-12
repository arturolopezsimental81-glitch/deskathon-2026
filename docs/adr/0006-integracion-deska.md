# ADR-0006 · ¿Zene funciona como panel de Deska y qué acciones expone?

- **Estado**: aceptado por el equipo el 2026-12-10 (opción B). Revisado a las 6:45 p.m.: 5 acciones y los dos paneles para el sábado
- **Fecha**: 2026-12-10 18:45
- **Alcance**: `apps/deska-panel`, `apps/cli`, `skill/`, paquetes seguros para el sandbox

## Contexto

El evento da +7 por funcionar como community panel de Deska y +3 si otros agentes usan
sus acciones. La documentación de Deska dice que un panel que declara `agent` nunca
puede declarar `network`, `embeds`, `account` ni `open-url`, ni en versiones
posteriores del mismo id. El panel tampoco permite WebAssembly, `eval`, archivos `.glb`,
`localStorage` ni descargas, y nadie ha probado WebGL dentro de él.

## Opciones consideradas

### A · Un solo panel con red y acciones
- **Por qué se rechazó**: Deska no lo permite.

### B · Dos paneles con ids distintos, más un CLI con skill
- **Panel A `zene-scenes`** (con `agent`, sin red): recibe escenas por acción, las
  guarda en `deska.storage` y las dibuja con el visor y un paquete de assets incluido
  (glTF JSON con buffers embebidos y texturas `.png`, unos 5 MB).
- **Panel B `zene-live`** (con `network`, sin `agent`), opcional: muestra la línea de
  tiempo en vivo y la escena desde `zene.pluver.com`.
- **CLI y skill**: el agente de Deska corre `npx @rekdev/zene create "<lugar>" --json`, que llama
  a la API y espera la escena. Después llama `create_scene` del panel A con el resultado.
- A favor: cumple las reglas de Deska y cubre las dos partes del extra.
- En contra: dos paquetes que mantener y la pieza diseñada por Claude no viene en el
  paquete incluido: el panel A la dibuja como caja con etiqueta, y el enlace muestra la
  real.

### C · Embeber la web de Zene en un iframe
- **Por qué se rechazó**: Deska no permite iframes. `deska.embed` solo existe para hosts
  declarados y revisados en cada versión.

### D · Solo el panel con red, sin acciones
- **Por qué se rechazó**: pierde los 3 puntos de acciones para otros agentes.

## Decisión

Opción B. Se construyen los dos paneles para el sábado. El A va primero.

**Acciones del panel A** (para cualquier agente de Deska, por ejemplo Claude Code dentro
de Deska):

| Acción | Tipo | Entrada | Salida |
|---|---|---|---|
| `create_scene` | write | `title` (80), `prompt` (500), `share_url` (300), `objects[]` (máx. 100: `asset`, `x`, `y`, `z`, `rot`, `scale`), `grid` (`w`, `d`) | `{ok, revision}` |
| `edit_scene` | write | `scene_id`, `version`, `objects[]` (máx. 100: `asset`, `x`, `y`, `z`, `rot`, `scale`), salida de `npx @rekdev/zene edit` | `{ok, revision}` |
| `get_scene` | read | `scene_id` (opcional, la última por defecto) | `title`, `prompt`, `objects[]`, `issues[]` (máx. 50) |
| `get_screenshot` | read | `scene_id`, `view` (`overview`, `first_person`, `top`) | `image` (`deska-file`) |
| `get_share_link` | read | `scene_id` | `url`, `qr` (`deska-file`) |

Los handlers se registran antes de `deska.ready()` y responden en menos de 30 s.

## Consecuencias

- (+) Otro agente de Deska puede pedir una escena, verla y compartirla sin salir de Deska.
- (+) `scene-core` corre dentro del panel, así que `get_scene.issues` usa el mismo
  validador que el worker.
- (−) Si WebGL no funciona en el panel, el panel A muestra la captura y el enlace en vez
  del recorrido.
- (−) Vigilar la versión de `sdk`: la documentación se contradice (6, 7 y 8).

## Evidencia frente a supuestos

| Afirmación | ¿Evidencia o supuesto? | Fuente o cómo se comprobará |
|---|---|---|
| Un panel con `agent` no puede declarar `network` | Evidencia | https://deska.dev/docs/panel-manifest |
| WebGL funciona dentro de un panel | Supuesto | Prueba del cubo hoy, en panel visible y en página oculta |
| `sdk: 8` es aceptado para `agent.summary` | Supuesto | Misma prueba del cubo |
| El paquete de assets cabe en unos 5 MB | Supuesto | Medir al empaquetar el catálogo de Kenney |

## Distribución (2026-12-11)

- **Panel A**: se publica en el Marketplace de Deska (Submit… desde Build a panel), con sus assets
  dentro del paquete. Es lo que cuenta como community panel. Los paneles con `agent` siempre pasan
  revisión y la documentación no dice cuánto tarda: hay que enviarlo pronto. El primer envío reclama
  `zene-scenes` para la cuenta que lo envía, y cada cambio necesita una `version` mayor.
- **npm**: el paquete `@rekdev/zene` (npm rechazó `zene` por parecerse a `sane` y `send`; el comando sigue siendo `zene`) lleva solo el CLI y la skill (`npx @rekdev/zene create`, `edit`, `skill`). No
  lleva el panel.
- Para probar antes de la aprobación: Load a folder con `apps/deska-panel/dist`.

## Resultados de las pruebas

Los paquetes de prueba y los pasos están en `panel-pruebas/LEEME.md`. Pruebas del cubo corridas el 2026-12-11 en Deska 2.10.0 (Linux, Intel UHD 620). **Regla para `get_screenshot`**: la captura se dibuja a mano (`renderer.render` y luego `toBlob` en la misma llamada), sin depender del frame loop de R3F. Así funciona igual en la página oculta, donde no se probó si `requestAnimationFrame` avanza.

| Prueba | Resultado | Detalle |
|---|---|---|
| Cubo WebGL, panel visible, `sdk: 6` | ✓ | 2026-12-11: Deska acepta `sdk: 6`. `webgl=true`, `pixel=210,81,213,255`, `ready=0ms`, ANGLE (Mesa Intel UHD 620, OpenGL ES 3.2) |
| Cubo WebGL, página oculta (`connector`), `sdk: 6` | no hace falta | El panel usa `sdk: 8` |
| Cubo WebGL, panel visible, `sdk: 8` | ✓ | 2026-12-11: Deska acepta `sdk: 8` (con `agent.summary`). Mismo resultado que `sdk: 6` |
| Cubo WebGL, página oculta (`connector`), `sdk: 8` | ✓ | 2026-12-11, con "Try an action" y el panel cerrado: `place=connector`, `webgl=true`, `pixel=210,81,213,255`, `frames=0` porque la prueba no anima en la página oculta: dibuja un solo cuadro a mano |
| Modelos glTF incrustados dentro del panel | ✗ → ✓ | 2026-12-11: en Deska todas las piezas salían como caja. three.js lee los `data:` con `fetch` y el sandbox bloquea todo `fetch`, también los `data:`. El visor ahora convierte el glTF a GLB en memoria y decodifica las imágenes con `createImageBitmap`. Reproducido y corregido en Playwright con `connect-src 'none'` |
| `<model-viewer>` carga el .glb (escritorio, Chrome sin interfaz, HTTP local) | ✓ | 2026-12-10 23:20: `modelo cargado ✓`, `canActivateAR: false`, lo esperado en escritorio. Comprueba el paquete, no la AR |
| `<model-viewer>` con .glb en AR, Android sobre HTTPS | ✓ | 2026-12-11: probado por René en su teléfono Android; la caja aparece en AR. Falta anotar modelo, versión de Android y navegador |

## Comportamiento de Deska que no es de Zene

- **"Subagentes trabajando" que no termina (2026-12-11, Deska 2.10.0, Linux).** Toda tarea con
  Claude Code muestra una fila "Claude Code · proceso aparte" y el contador sigue corriendo después
  de la respuesta. Se reproduce con una tarea que solo dice "Hola", sin skill ni panel. Deska detecta
  procesos de agentes lanzados por su cuenta ([Agent threads](https://deska.dev/docs/agent-threads)).
  Todo indica que cuenta el propio proceso de la tarea. No gasta uso: el uso se cuenta por turno, y
  Deska cierra la sesión inactiva a los 30 minutos. Se puede presionar Detener sin perder la escena.
  Pendiente: reportarlo a Deska con la prueba de "Hola".

## Pendientes

- Prueba del cubo con WebGL y anotar el resultado aquí.
- Sección "Instalar en Deska" en el README del jurado.
