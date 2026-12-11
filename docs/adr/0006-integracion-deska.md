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
- **CLI y skill**: el agente de Deska corre `npx zene create "<lugar>" --json`, que llama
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
| `edit_scene` | write | `scene_id`, `version`, `objects[]` (máx. 100: `asset`, `x`, `y`, `z`, `rot`, `scale`), salida de `npx zene edit` | `{ok, revision}` |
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

## Resultados de las pruebas

Los paquetes de prueba y los pasos están en `panel-pruebas/LEEME.md`. Hasta el 2026-12-10
20:30 no se ha corrido ninguna: este cuadro se llena con lo que se vea en Deska y en el Android.

| Prueba | Resultado | Detalle |
|---|---|---|
| Cubo WebGL, panel visible, `sdk: 6` | sin probar | |
| Cubo WebGL, página oculta (`connector`), `sdk: 6` | sin probar | |
| Cubo WebGL, panel visible, `sdk: 8` | sin probar | |
| Cubo WebGL, página oculta (`connector`), `sdk: 8` | sin probar | |
| `<model-viewer>` carga el .glb (escritorio, Chrome sin interfaz, HTTP local) | ✓ | 2026-12-10 23:20: `modelo cargado ✓`, `canActivateAR: false`, lo esperado en escritorio. Comprueba el paquete, no la AR |
| `<model-viewer>` con .glb en AR, Android sobre HTTPS | sin probar | Falta una URL con HTTPS y un Android |

## Pendientes

- Prueba del cubo con WebGL y anotar el resultado aquí.
- Sección "Instalar en Deska" en el README del jurado.
