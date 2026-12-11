# Arquitectura

> Zene · Equipo Claudepeteros Inc. · 10 de diciembre de 2026 · RekDev.
> Traída de la página "Arquitectura" del hub del proyecto en Notion. El original también
> está en el artifact [Arquitectura de Claudepeteros](https://claude.ai/artifact/14fLEVPzwWnvShDZhmhaSg).
> Si cambia aquí, se cambia también en Notion, o al revés. Lo que falta alinear está al final.

## Contexto (C4 nivel 1)

```mermaid
flowchart LR
  docente(["Docente de primaria o secundaria"]) -->|describe un lugar y comparte el QR| zene["Zene"]
  alumnos(["Alumnos"]) -->|recorren en el celular o ven en AR| zene
  agente(["Agente de Deska"]) -->|CLI y acciones del panel| zene
  zene -->|planea, diseña piezas, revisa capturas| claude[("API de Anthropic")]
  zene -->|guarda datos, archivos y eventos| supa[("Supabase de Zene")]
```

Los contenedores (C4 nivel 2) están en la vista general de abajo.

## Resumen

Supabase solo guarda datos: el catálogo de assets, las escenas, los jobs, la línea de tiempo de los agentes y todos los archivos (.glb, capturas). El VPS ejecuta todo el código: una API, un worker que contiene el harness de agentes y el motor de escenas, y la web app estática. Nada secreto corre en el navegador ni en Edge Functions de Supabase; la clave de Anthropic, la de Meshy y la service role key de Supabase viven solo en los contenedores del VPS.

Las tres piezas que faltaban se traducen a código así:

- **Harness de agentes**: nuestro propio loop sobre `@anthropic-ai/sdk` dentro del worker. Sonnet 5.5 planea y revisa capturas; Haiku 5.5 elige assets y hace correcciones pequeñas.
- **Motor de procesamiento de escenas**: un paquete de TypeScript puro (`scene-core`) con el formato de escena, el acomodo en cuadrícula y el validador, más un paquete de Node (`scene-assembler`) que arma los .glb con glTF-Transform.
- **Frontend**: una sola app de Vite + React Three Fiber con página de creación, página para compartir (recorrido + QR), página de AR (model-viewer) y una página oculta de render que el worker captura.

La preparación para Deska sale de una regla: todo lo que un panel necesita (`scene-core`, los componentes del visor) es independiente del host y seguro para el sandbox, y solo un adaptador delgado conoce `window.deska`. La documentación confirma que un panel con acciones para agentes nunca puede acceder a la red, así que el soporte de Deska son dos paquetes de panel pequeños, no uno (ver Preparación para panels de Deska).

El brief dice Deno para el CLI; este diseño usa Node en todo, como se acordó, y el CLI pasa a ser un cliente delgado de la API del VPS.

```mermaid
flowchart TB
  subgraph Clientes
    phone["Teléfono o navegador<br/>enlace, recorrido, AR"]
    cli["CLI o agente de Deska<br/>npx claudepeteros create"]
    panel["Panel A de Deska (después)<br/>sin red, recibe escenas por acción"]
  end
  subgraph VPS["VPS, EasyPanel"]
    web["web<br/>Caddy, build de Vite<br/>visor R3F, página AR"]
    api["api<br/>POST /scenes<br/>service role key"]
    worker["worker<br/>harness + motor<br/>glTF-Transform, Chromium"]
  end
  anthropic["API de Anthropic<br/>Sonnet 5.5, Haiku 5.5"]
  meshy["Meshy<br/>solo assets faltantes"]
  subgraph SB["Supabase (hospedado)"]
    pg["Postgres<br/>assets, scenes, jobs<br/>job_events, llm_calls"]
    st["Storage<br/>públicos: assets, scenes<br/>privado: meshy-raw"]
    rt["Realtime<br/>stream de job_events<br/>línea de tiempo en vivo"]
  end
  phone -->|abre el enlace| web
  cli -->|POST /scenes| api
  web -.->|lecturas anon| SB
  api -->|inserta job| pg
  worker -->|jobs, archivos, eventos| SB
  worker --> anthropic
  worker --> meshy
```

*Vista general: 3 servicios en el VPS, 3 partes de Supabase. Supabase guarda y transmite; el VPS ejecuta todo el código.*

El navegador lee datos públicos de Supabase directamente (línea punteada); toda escritura y todo secreto pasan por el VPS. El panel de Deska no tiene flecha a propósito: no puede acceder a la red.

## Qué vive en Supabase y qué en el VPS

Regla: Supabase guarda y transmite, el VPS calcula. Los navegadores leen datos públicos directo de Supabase (filas de escenas, archivos .glb, la línea de tiempo en vivo) y solo escriben a través de la API del VPS.

| Tema | Supabase (hospedado) | VPS (EasyPanel) |
| --- | --- | --- |
| Catálogo de assets | Tabla `assets` y bucket `assets` (.glb normalizados, miniaturas) | Script de importación que se corre una vez |
| Escenas | Tabla `scenes` y bucket `scenes` (.glb web/AR/export, capturas) | El worker las escribe |
| Jobs y cola | Tabla `jobs` (se toman con `FOR UPDATE SKIP LOCKED`, sin Redis) | El worker los consulta y ejecuta |
| Línea de tiempo de agentes | Tabla `job_events`, publicada por Realtime | El harness inserta una fila por paso |
| Meshy | Tabla `meshy_tasks` (caché por prompt) | El worker crea tareas y las consulta cada 20 a 30 s |
| Costo del LLM | Tabla `llm_calls` (tokens, costo por escena) | El harness registra cada llamada |
| API y secretos | Solo la anon key, solo lectura vía RLS | Claves de Anthropic, Meshy y service role |
| Loop de agentes, acomodo, validación, armado del .glb | Nada | Contenedor worker |
| Capturas | Guarda los PNG | Chromium headless en el worker |
| Web app | Nada | Build estático servido con Caddy o nginx |
| Auth | Apagado en el MVP; las escenas son públicas con un slug difícil de adivinar | La API limita peticiones por IP |

RLS: anon puede hacer `select` en `scenes`, `job_events` y `assets` y leer los dos buckets públicos; todo insert o update usa la service role desde el VPS. No se necesitan Edge Functions: las esperas de Meshy viven en el worker, lo que evita los límites de tiempo de las Edge Functions. pgvector queda opcional; el MVP elige assets por etiquetas más una selección de Haiku sobre una lista corta.

## Componentes

Un monorepo con pnpm, todo en TypeScript, para compartir los tipos de la escena del motor al panel. Los paquetes marcados como **seguros para el sandbox** también deben correr dentro de un panel de Deska: sin APIs de Node, sin `fetch`, sin WASM, sin `eval` ni `new Function`, sin imports por CDN, sin `localStorage`.

| Paquete | Corre en | Seguro para sandbox | Responsabilidad |
| --- | --- | --- | --- |
| `packages/scene-core` | Node, navegador, Deska | Sí | Tipos y esquema de `SceneDoc` (el contrato del equipo), modelo de cuadrícula, cálculo de posiciones, validador (colisiones, objetos flotando, límites, entrada bloqueada), tipos del catálogo |
| `packages/scene-assembler` | Node | No | glTF-Transform: unir assets, renombrar nodos, armar las variantes web, AR y export, agregar cajas de colisión `-col` |
| `packages/viewer` | Navegador, Deska | Sí | `<SceneView>` de R3F, controles en primera persona, `screenshot()`; carga assets por una interfaz `AssetSource`, nunca por una URL fija |
| `packages/host` | Navegador, Deska | Sí | Interfaz `HostAdapter`: `loadScene`, `saveFile`, `copyText`, `openLink`, `onAgentAction`; implementaciones `webHost` y `deskaHost` |
| `apps/api` | VPS | No | Hono o Fastify: `POST /scenes`, `GET /scenes/:id`, `GET /scenes/:id/events`, límites de peticiones |
| `apps/worker` | VPS | No | Harness de agentes, pipeline del motor, poller de Meshy y capturas con Chromium |
| `apps/web` | VPS (estático) | Usa los paquetes seguros | Rutas `/` crear, `/s/:slug` recorrido y QR, `/ar/:slug` model-viewer, `/render/:id` para el worker |
| `apps/cli` | Máquina del usuario o del agente | No | CLI de Node, cliente delgado de la API (`create`, `status`, `get`); imprime JSON para agentes |
| `apps/deska-panel` | Deska | Sí | Se construye después; solo `deskaHost`, un paquete de assets incluido y los handlers de acciones |
| `skill/` | Agentes de Deska | n/a | `SKILL.md` que enseña a los agentes a correr el CLI y llamar las acciones del panel |

### Harness de agentes (en `apps/worker`)

- **Loop**: mensajes + llamadas a herramientas hasta que el modelo termina, con tope de turnos (8) y tope de costo por escena; sin LangChain.
- **Router de modelos**: Sonnet 5.5 para el plan y la revisión visual, Haiku 5.5 para elegir assets y corregir lo que marca el validador.
- **Herramientas** que el modelo puede llamar: `search_catalog(tags)`, `propose_layout(plan)`, `validate()`, `render_views()`, `request_meshy(prompt)`. Cada una es una capa delgada sobre `scene-core` o el worker.
- **Salida estructurada**: el plan y las correcciones son JSON validado contra el esquema de `SceneDoc`; una respuesta inválida regresa al modelo con los errores del esquema.
- **Prompt caching**: el resumen del catálogo (ids, etiquetas, huellas) va en un bloque de sistema en caché, porque es igual para todas las escenas.
- **Registro de eventos**: cada paso escribe una fila en `job_events` (planeó, rechazó, corrigió, revisó), que es la línea de tiempo del panel y de la web.
- **Medidor de costo**: tokens y dólares por llamada en `llm_calls`, para las cifras del cierre del video.

### Motor de procesamiento de escenas

El LLM elige celdas y assets; el código calcula cada coordenada. `scene-core` convierte un plan (tamaño de cuadrícula, muros, entrada, objetos con celda y rotación) en transformaciones exactas usando la huella de cada asset, y luego el validador devuelve problemas tipados (`overlap`, `floating`, `out_of_bounds`, `blocks_entrance`). Después `scene-assembler` escribe tres .glb con las mismas transformaciones. Los assets van sin comprimir (sin Draco, meshopt ni KTX2), porque el panel de Deska no puede decodificarlos sin WASM.

### Frontend

`apps/web` es una capa delgada sobre `packages/viewer` y `webHost`. Lee la fila de la escena y las URLs de los .glb desde Supabase, se suscribe a `job_events` por Realtime para la línea de tiempo en vivo y dibuja el QR en el navegador. La página de AR usa model-viewer con el .glb de AR; model-viewer genera solo el USDZ para iPhone. La ruta `/render/:id` no tiene interfaz y expone `window.renderReady` para que el worker sepa cuándo capturar.

## Modelo de datos

Seis tablas y dos buckets públicos cubren el MVP. `scenes.doc` guarda el JSON de `SceneDoc`, el contrato que comparte todo el equipo; los .glb siempre se reconstruyen a partir de él.

| Tabla | Columnas clave | Notas |
| --- | --- | --- |
| `assets` | `id` text (`kenney/altar_01`), `pack`, `name`, `tags` text[], `category`, `footprint_w`, `footprint_d` (celdas), `height_m`, `tri_count`, `glb_path`, `thumb_path`, `license`, `source_url`, `origin` (`library` o `meshy`) | 50 a 100 filas de Kenney; índice GIN en `tags` |
| `scenes` | `id` uuid, `slug` (corto, público), `prompt`, `title`, `status` (`queued`, `running`, `ready`, `failed`), `doc` jsonb, `version` int, `web_glb`, `ar_glb`, `export_glb`, `screenshot`, `cost_usd`, `created_at` | Anon puede leer; el slug es el enlace para compartir |
| `jobs` | `id`, `scene_id`, `kind` (`create_scene`, `meshy_asset`, `rebuild`), `status`, `attempt`, `run_after`, `locked_by`, `locked_at`, `payload` jsonb, `error` | El worker los toma con `FOR UPDATE SKIP LOCKED` |
| `job_events` | `id` bigserial, `job_id`, `scene_id`, `ts`, `agent` (`planner`, `placer`, `validator`, `reviewer`, `meshy`), `kind` (`plan`, `reject`, `fix`, `image`, `done`), `message`, `data` jsonb | En la publicación de Realtime; es la línea de tiempo |
| `meshy_tasks` | `id`, `meshy_task_id`, `prompt_norm`, `status`, `asset_id`, `credits`, `created_at` | Único por `prompt_norm`, así un prompt repetido reutiliza el asset |
| `llm_calls` | `id`, `scene_id`, `model`, `input_tokens`, `output_tokens`, `cache_read_tokens`, `cost_usd`, `ts` | Alimenta el costo por escena |

Buckets: `assets/{pack}/{id}.glb` y `.png`; `scenes/{scene_id}/v{n}/web.glb`, `ar.glb`, `export.glb`, `shot-overview.png`, `shot-fp.png`. Un bucket privado `meshy-raw` guarda las descargas originales de Meshy.

## Flujo de trabajo: create_scene

La API responde en menos de un segundo con un enlace para compartir; la escena se completa detrás mientras la línea de tiempo se transmite. Dos ciclos hacen visibles a los agentes: el ciclo del validador (el código rechaza, Haiku corrige, hasta 3 rondas) y el ciclo de revisión visual (Sonnet mira las capturas, hasta 2 rondas).

1. **Pedido.** La página web, el CLI o un agente de Deska llama `POST /scenes {prompt}`. La API inserta una fila en `scenes` (`queued`) y un job `create_scene`, y devuelve `{id, slug, url}`.
2. **Toma del job.** El worker toma el job y pone la escena en `running`.
3. **Plan (Sonnet).** Entra el prompt + el resumen del catálogo en caché; sale un plan: tamaño de cuadrícula, muros, entrada y objetos con necesidad, etiquetas y celda.
4. **Resolver assets (Haiku + SQL).** Cada necesidad recibe un asset del catálogo por etiquetas. A una pieza central que falta se le crea un job `meshy_asset` y una caja provisional; lo demás recibe el sustituto más cercano.
5. **Acomodar (código).** `scene-core` calcula las transformaciones a partir de celdas y huellas.
6. **Validar (código).** Los problemas regresan a Haiku como errores estructurados; mueve o cambia objetos y se repite el paso 5. Cada ronda escribe un evento `reject` y uno `fix`.
7. **Armar (glTF-Transform).** Tres .glb a partir de un solo `SceneDoc`: web (piso, muros), AR (un nodo raíz, sin piso ni muros, escala de mesa), export (nombres, jerarquía, cajas `-col`). Se suben a `scenes/{id}/v1/`.
8. **Capturar (Chromium).** El worker abre `/render/:id` con WebGL por SwiftShader y guarda un PNG general y uno en primera persona.
9. **Revisar (Sonnet, visión).** El modelo recibe las capturas y el plan; una lista de correcciones regresa el job al paso 5.
10. **Publicar.** Estado `ready`, evento `done`; la página para compartir cambia de la línea de tiempo al recorrido y el QR.
11. **Después: Meshy termina.** El poller descarga, normaliza e inserta el asset, y encola un job `rebuild` que sube `scenes.version` y repite los pasos 5 a 8 sin el LLM.

Reglas de fallo: cada paso se reintenta dos veces; después la escena queda `failed` con el último evento como motivo. Las escenas de la demo se generan antes y quedan en caché, así que un fallo en vivo nunca frena el video.

## Contenedores en EasyPanel

Tres servicios permanentes y un job que se corre una vez, todos del mismo repo con un Dockerfile por app. Supabase es externo, así que no hay contenedor de base de datos.

| Servicio | Imagen base | Expuesto | Variables de entorno | Notas |
| --- | --- | --- | --- | --- |
| `web` | `caddy:2-alpine` sirviendo `apps/web/dist` | `scenes.<domain>` (443) | URL de Supabase y anon key (en el build) | Fallback del SPA a `index.html` |
| `api` | `node:22-slim` | `api.<domain>` (443) | Service role key, ajustes de límite de peticiones | Sin estado; escalar a 2 si hace falta |
| `worker` | `mcr.microsoft.com/playwright` (Node y Chromium) | Nada | Claves de Anthropic, Meshy y service role; `WEB_URL` para `/render` | 2 jobs en paralelo; necesita unos 2 GB de RAM por Chromium |
| `import-assets` | La misma que `worker` | Nada | Service role key | Se corre una vez a mano: descarga paquetes, normaliza, sube e inserta filas en `assets` |

El worker llega a `/render/:id` por la URL pública de `web`, así que no hace falta configurar una red privada. Si falta memoria, Chromium se separa en su propio servicio `renderer` con un endpoint `POST /shot`; el código ya lo llama a través de una sola función.

## Preparación para panels de Deska

Los límites del sandbox del brief se confirman, y la documentación agrega uno más estricto: un paquete que alguna vez declara `agent` nunca puede declarar `network`, `embeds`, `account` ni `open-url`, en ninguna versión posterior de ese id. Por eso el panel de acciones y cualquier panel con red deben ser **dos ids de paquete**. Revisado contra [Panel SDK](https://deska.dev/es/docs/panel-sdk), [Panel manifest](https://deska.dev/docs/panel-manifest), [Panel sandbox](https://deska.dev/docs/panel-sandbox) y [Panel MCP](https://deska.dev/docs/panel-mcp).

| Restricción (según la documentación) | Regla de diseño desde ahora |
| --- | --- |
| Panels con agent: sin `network`, `embeds`, `account`, `open-url`; permanente por id | Paquete A `claudepeteros-scenes` (acciones para agentes, sin red). Paquete B `claudepeteros-live` (con red, sin agent), opcional |
| Scripts y hojas de estilo solo desde el paquete; sin CDN | Vite empaqueta three.js, R3F y las fuentes; nada se importa desde una URL |
| WebAssembly no disponible; `.wasm` rechazado como tipo de archivo | Nada de Draco, meshopt, KTX2/Basis, Rapier ni Havok en el pipeline; desactivar el loader de Draco que drei usa por defecto |
| `eval`, `new Function` y timers con strings rechazados | Sin validadores compilados en tiempo de ejecución (Ajv); validaciones escritas a mano o precompiladas en `scene-core` |
| `.glb` no es un tipo de archivo permitido; páginas y código con tope de 20 MB en total | El paquete de assets va como glTF JSON con buffers embebidos (`.json`) más texturas `.png`; presupuesto de unos 5 MB para 100 assets de Kenney |
| Origen opaco: `localStorage`, IndexedDB y cookies fallan | El almacenamiento del `HostAdapter` usa `deska.storage` (50 MB) y `deska.files` (32 MB por archivo) |
| Descargas y `navigator.clipboard` rechazados | Exportar usa `deska.files.save`; copiar usa `deska.clipboard.write` (requiere `clipboard-write`) |
| Sin iframes; embeds solo con `deska.embed` en hosts declarados, revisados en cada versión | El paquete B puede embeber `scenes.<domain>`; prever el tiempo de revisión |
| WebGL y canvas no aparecen en la documentación | Sin verificar: probar un cubo hoy, en un panel visible y en una página oculta |
| Acciones: máximo 16; 30 s para responder; los strings requieren `maxLength` de hasta 4,000; los arrays requieren `maxItems` de hasta 100; profundidad 4; salida de lectura de hasta 65,536 caracteres | `SceneDoc` tiene una forma compacta: máximo 100 objetos `{asset, x, z, rot}` que cabe en estos límites |
| Imágenes de salida: `format: deska-file`, recodificadas como PNG de hasta 2,048 px, 10 por respuesta | `get_screenshot` renderiza, `canvas.toBlob`, `deska.files.put` y devuelve el id |
| Página oculta (`place === 'connector'`) debe llamar `ready()` en 15 s y se cierra tras 60 s sin uso | El panel carga el visor de forma diferida; los handlers de acciones se registran antes de `ready()` |
| La página del manifest limita `sdk` a 6, pero `agent.summary` requiere 8 y los valores de 32 MB en storage requieren 7 | La documentación se contradice; empezar con `sdk: 6` y probar 8 en la prueba del cubo |

### Cómo un agente de Deska crea una escena

El paquete A no puede llamar a nuestra API, así que la generación ocurre fuera del panel y el panel recibe el resultado:

1. El skill le indica al agente de Deska correr `npx claudepeteros create "<lugar>" --json` en su terminal. El CLI llama a la API del VPS, espera `ready` e imprime el `SceneDoc` compacto, la URL para compartir y el título.
2. El agente llama la acción `create_scene` del panel con esa salida. El panel la guarda en `deska.storage` y la dibuja con el paquete de assets incluido.
3. El agente llama `get_screenshot` para ver el resultado y `get_share_link` para darle el enlace a la persona.

Los assets hechos con Meshy no están en el paquete incluido, así que el panel los dibuja como una caja provisional con etiqueta; el enlace para compartir muestra el modelo real.

### Contrato de acciones del paquete A

| Acción | Tipo | Entrada | Salida |
| --- | --- | --- | --- |
| `create_scene` | write | `title` (80), `prompt` (500), `share_url` (300), `objects[]` (máx. 100: `asset`, `x`, `z`, `rot`), `grid` (`w`, `d`) | `{ok, revision: id de escena}` |
| `get_scene` | read | `scene_id` (opcional, por defecto la última) | `title`, `prompt`, `objects[]`, `issues[]` (máx. 50) |
| `get_screenshot` | read | `scene_id`, `view` (`overview`, `first_person`, `top`) | `image` (`deska-file`) |
| `get_share_link` | read | `scene_id` | `url`, `qr` (`deska-file`) |

Los resultados de escritura solo pueden llevar `ok`, `revision` y un código de `error`, así que los mensajes del validador regresan por `get_scene.issues`, que `scene-core` calcula dentro del panel.

### Código que debe ser seguro para el sandbox desde el primer día

- `scene-core`, `viewer` y `host` nunca importan `node:*`, nunca llaman `fetch` directamente y nunca tocan `window.localStorage` ni crean enlaces `<a download>`.
- El visor obtiene los modelos con `AssetSource.get(assetId)`: `webHost` lo traduce a una URL de Supabase Storage y `deskaHost` al paquete incluido.
- Regla de lint: `no-restricted-imports` y `no-restricted-globals` en esos tres paquetes, para que un import que rompa Deska falle en CI ahora y no el día que se construya el panel.

## Decisiones abiertas y riesgos

- **Deno o Node: resuelto, Node.** Se acordó Node; glTF-Transform, Playwright y supabase-js están pensados primero para Node, y un solo runtime mantiene una sola cadena de herramientas. El "CLI en Deno" del brief pasa a ser `apps/cli` en Node, que se corre con `npx`. Hay que actualizar la tabla de stack del brief.
- **WebGL en un panel de Deska no está probado.** La documentación no dice nada. Si la prueba del cubo falla, el panel muestra la última captura más la línea de tiempo, y el recorrido queda en el enlace web (el respaldo del brief).
- **Línea de tiempo en vivo dentro de Deska.** El paquete A no tiene red, así que solo muestra la línea de tiempo que el CLI devuelve al final. Una línea de tiempo en vivo necesita el paquete B, cuyos hosts de Supabase deben responder CORS con `*` y cuyo websocket de Realtime debe pasar la política del sandbox; ambas cosas sin verificar.
- **Versión de `sdk`.** La página del manifest limita `sdk` a 6, mientras la página del SDK documenta 7 y 8. Confirmar en la prueba del cubo.
- **Pendiente desde el brief:** los 3 pedidos de la demo y los campos finales de `SceneDoc`. La forma compacta de arriba (máximo 100 objetos) es la propuesta.

## Fuentes

- [Brief del proyecto (v2)](https://claude.ai/artifact/D4th47zWQpjiz5bfWjqpAo)
- [Deska Panel SDK](https://deska.dev/es/docs/panel-sdk)
- [Deska panel manifest](https://deska.dev/docs/panel-manifest)
- [Deska panel sandbox](https://deska.dev/docs/panel-sandbox)
- [Deska panel MCP (acciones para agentes)](https://deska.dev/docs/panel-mcp)
- [Versión en inglés de este documento](https://claude.ai/artifact/CyGuGaz4L2NeURTshrz9SZ)
## Ajustes del equipo (10 de diciembre, 6:15 p.m.)

Estas respuestas mandan sobre lo escrito arriba.

- **Nombre: Zene.** Los ids de paquete y el CLI pasan a `zene` (`zene-scenes`,
  `zene-live`, `npx zene create`).
- **Sin Meshy ni fal.ai.** La pieza que falta en el catálogo la diseña Claude con
  figuras básicas (cajas, cilindros, conos, esferas) en JSON validado, y el worker la arma
  como .glb. La herramienta `request_meshy` pasa a `request_piece`, la tabla `meshy_tasks`
  pasa a `pieces` (caché por prompt normalizado) y el bucket `meshy-raw` sobra. La única
  clave externa es la de Anthropic. Los assets CC0 bajados están en
  `D:\hackaton-assets\deskathon-2026` (Poly Haven ya, Kenney a mano).
- **Dominios:** web en `zene.pluver.com`, API en `api-zene.pluver.com`. Registros A en
  Hostinger hacia el VPS (72.62.167.190). Faltan por crear.
- **VPS revisado** (2 núcleos, 7.8 GB de RAM, 3.7 GB disponibles, sin swap, 69 GB libres
  en disco, 21 contenedores de Pluver). Zene cabe, con estas reglas para no tumbar lo que
  ya corre ahí:
  - Límite de memoria en cada servicio: worker 1.5 GB, api 256 MB, web 64 MB.
  - El worker toma **un job a la vez**, no dos. Chromium con SwiftShader usa CPU y solo
    hay 2 núcleos.
  - Las escenas de la demo se generan antes y quedan en caché.
  - Zene usa su propio Supabase hospedado. No toca el Supabase de Pluver del VPS.
- **Monorepo con pnpm.** El `package.json` de la raíz lleva el script `revisar` (tipos,
  lint y pruebas de todos los paquetes), porque los hooks del repo lo usan.

## Borrador del contrato `SceneDoc`

Propuesta del 10 de diciembre para el bloque 1. Lo cierran Agente y Motor, y vive como
tipos en `packages/scene-core`. Cabe en los límites de las acciones de Deska.

| Campo | Tipo | Notas |
|---|---|---|
| `version` | `1` | Sube si el contrato cambia |
| `title` | texto, hasta 80 | Lo muestra la página y el panel |
| `prompt` | texto, hasta 500 | El pedido original |
| `grid` | `{ w, d, cell_m }` | Celdas a lo ancho y a lo hondo, metros por celda |
| `entrance` | `{ x, z, side }` | Celda de la entrada y lado (`n`, `s`, `e`, `o`) |
| `walls` | lista de `{ from: [x, z], to: [x, z], height_m }`, hasta 40 | Opcional en exteriores |
| `objects` | lista de `{ asset, x, z, rot }`, hasta 100 | `asset` es un id del catálogo o de `pieces`, `rot` es 0, 90, 180 o 270 |
| `notes` | texto, hasta 300 | Lo que el planeador quiso lograr, para la revisión visual |

El modelo solo llena estos campos. Las coordenadas exactas, la altura sobre el piso y la
validación las calcula `scene-core` a partir de las celdas y la huella de cada asset.

## Variables de entorno (sin valores)

| Variable | Servicio | Pública | Para qué |
|---|---|---|---|
| `VITE_SUPABASE_URL` | web (build) | sí | URL del Supabase de Zene |
| `VITE_SUPABASE_ANON_KEY` | web (build) | sí | Lectura pública protegida por RLS |
| `VITE_API_URL` | web (build) | sí | `https://api-zene.pluver.com` |
| `VITE_BUILD_ID` | web (build) | sí | Huella del código. Si falta, la calcula el build |
| `SUPABASE_URL` | api, worker | no | URL del Supabase de Zene |
| `SUPABASE_SERVICE_ROLE_KEY` | api, worker | **secreto** | Única forma de escribir en la base |
| `ANTHROPIC_API_KEY` | worker | **secreto** | Clave de Claude |
| `IA_MODELO_PLAN` | worker | no | `claude-sonnet-5-5` (plan, pieza y revisión visual) |
| `IA_MODELO_RAPIDO` | worker | no | `claude-haiku-5-5` (elegir assets y corregir) |
| `IA_TOPE_COSTO_ESCENA_USD` | worker | no | Corta el bucle de una escena |
| `IA_TOPE_DIARIO_USD` | api, worker | no | Al llegar, se sirven escenas de ejemplo |
| `WORKER_TRABAJOS_PARALELO` | worker | no | `1` en el VPS compartido |
| `WEB_URL` | worker | no | `https://zene.pluver.com`, para capturar `/render/:id` |
| `CORS_ORIGENES` | api | no | Orígenes permitidos, separados por comas |
| `LIMITE_POR_MINUTO` | api | no | Peticiones por IP a `POST /scenes` |
| `BUILD_ID` | api | no | Huella del código que devuelve `/api/salud` |
| `ZENE_API_URL` | cli | no | Por defecto `https://api-zene.pluver.com` |

## Reglas de oro

1. **Ningún secreto en el frontend.** Todo lo que empieza con `VITE_` termina en el
   navegador de cualquiera. Ahí solo van la URL y la anon key de Supabase. Las claves de
   IA viven en el servidor.
2. **Nada importante se activa desde la página de "gracias" ni desde el cliente.** Si hay
   pagos o webhooks, se activa desde el webhook con firma verificada.
3. **Toda operación es idempotente.** Repetir una petición no duplica nada (id de evento
   o de operación guardado y revisado).
4. **RLS cerrada por defecto.** Toda tabla nueva nace con RLS activo, políticas por
   `auth.uid()` y `revoke` explícito a `anon`. Revocar de `public` no basta.
5. **El servidor calcula lo que importa.** Montos, permisos y resultados se calculan en el
   servidor, nunca se confía en lo que manda el cliente.
6. **Los secretos requeridos fallan al arrancar, los opcionales nunca tumban nada.** Si
   falta la clave de IA, el servidor arranca en modo demo y lo dice en `/api/salud`.
7. **Una falla de red no es un dato inválido.** Se reintenta y se avisa. Nunca se le dice
   al usuario que su dato está mal porque la red falló.
