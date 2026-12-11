# ADR-0001 · ¿Con qué stack construimos Zene?

- **Estado**: aceptado por el equipo el 2026-12-10 (opción B). Revisado a las 6:45 p.m. con la arquitectura de Notion de las 6:33
- **Fecha**: 2026-12-10 18:20
- **Alcance**: todo el repo: paquetes, apps, herramientas y proveedores externos

## Contexto

Zene convierte la descripción de un lugar en una escena 3D con enlace, QR, realidad
aumentada y un .glb. Una escena tarda minutos: varias llamadas a Claude, armado del .glb
y capturas con un navegador sin pantalla. Parte del código también tiene que correr
dentro de un panel de Deska, que no permite WebAssembly, `eval`, red (en el panel de
acciones) ni almacenamiento del navegador.

Restricciones: tres personas, unas 40 horas hasta el sábado a las 12:00, el código
empieza en el evento y la única clave externa permitida por el equipo es la de Anthropic.

## Opciones consideradas

### A · La plantilla del kit tal cual (una app React + Vite con un servidor Hono)
- A favor: ya probada, con hooks, gates y verificación de deploy.
- En contra: un solo servidor que responde en la misma petición. No tiene dónde correr
  un trabajo de minutos con Chromium, ni separa el código que debe ser seguro para el
  sandbox de Deska.
- **Por qué se rechazó**: el resultado tarda minutos y necesita un worker aparte. Se
  conservan sus prácticas (huella del build, `revisar`, reglas de oro), no su forma.

### B · Monorepo con pnpm, todo en TypeScript sobre Node
- `packages/scene-core`, `viewer` y `host` (seguros para el sandbox), `scene-assembler`
  (glTF-Transform). Apps: `api` (Fastify), `worker` (harness de agentes y motor), `renderer`
  (Chromium con Playwright, para las capturas), `web` (nginx con el build de Vite), (Vite con React Three Fiber y `<model-viewer>`), `cli` y
  `deska-panel`.
- A favor: un solo lenguaje y los tipos de `SceneDoc` compartidos del motor al panel.
  glTF-Transform, Playwright y supabase-js están pensados primero para Node.
- En contra: más piezas que una sola app. Hay que configurar pnpm y un `revisar` en la
  raíz que recorra todos los paquetes.

### C · Deno para el CLI y el servidor (lo que decía el brief v2)
- A favor: TypeScript sin configurar y permisos explícitos.
- En contra: dos runtimes en el equipo, y las librerías clave (glTF-Transform,
  Playwright) se prueban primero en Node.
- **Por qué se rechazó**: un solo runtime para tres personas en 40 horas.

### D · Visor con Babylon.js en lugar de React Three Fiber
- A favor: motor completo con inspector.
- En contra: nadie del equipo lo domina, y la web ya es React.
- **Por qué se rechazó**: R3F encaja con la web y con el panel empaquetado por Vite.

### Capacidades de patrocinadores (compuerta de `patrocinadores.md`)

| Capacidad | ¿Pasa la compuerta? | Motivo |
|---|---|---|
| Meshy o Rodin por fal.ai | No | El equipo no usará fal.ai |
| API directa de Meshy con cuenta del equipo | Por confirmar | Notion la elige. Arturo dijo que la pieza que falta la hace Claude. Si entra Meshy: es lenta (minutos por modelo, se espera en el worker) y cuesta créditos. Si no: Claude diseña la pieza con figuras básicas (ADR-0002) |
| Pasarela de modelos cheapllm.wtf | No | El equipo decidió usar solo la API oficial de Anthropic, ni siquiera de respaldo |
| Panel de Deska y acciones para agentes | Sí | Da hasta +10 y no cuesta. Ver ADR-0006 |

## Decisión

Monorepo con pnpm en Node y TypeScript (opción B). Supabase hospedado para datos y
archivos. Claude por `@anthropic-ai/sdk` como único proveedor externo. Sin Meshy, fal.ai
ni cheapllm. Meshy directo, por confirmar.
La API usa Fastify en lugar de Hono.

## Consecuencias

- (+) Un solo lenguaje y un solo contrato (`SceneDoc`) para motor, web, CLI y panel.
- (+) Lo que corre en Deska queda separado desde el primer día y el lint lo vigila.
- (−) Más configuración inicial: pnpm workspaces, tsconfig por paquete y Dockerfiles.
- (−) Vigilar que `npm run revisar` (o `pnpm revisar`) en la raíz corra tipos, lint y
  pruebas de todos los paquetes, porque los hooks del repo dependen de él.

## Evidencia frente a supuestos

| Afirmación | ¿Evidencia o supuesto? | Fuente o cómo se comprobará |
|---|---|---|
| El panel de Deska no permite WebAssembly ni `eval` | Evidencia (documentación) | https://deska.dev/docs/panel-sandbox, revisado por RekDev el 10 dic |
| glTF-Transform arma los .glb sin WASM si no se comprime | Supuesto | Armar el .glb del cubo y de la pirámide en el bloque 1 |
| Tres personas montan el monorepo en menos de una hora | Supuesto | Medir en el bloque 1 y anotarlo en la bitácora |

## Pendientes

- Script `revisar` en la raíz y regla de lint para los paquetes seguros para el sandbox.
