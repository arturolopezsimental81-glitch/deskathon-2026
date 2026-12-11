# Tablero y bitácora

## Tablero

| Tarea | RF | Dueño (persona o agente) | Estado | Hecho cuando |
|---|---|---|---|---|
| M-1 · Transformaciones exactas desde celdas y huellas | RF-CORE-02, RF-01 | René (Motor) | hecho | `computeTransforms(doc, footprints)` da posición en metros, giro en radianes y escala de cada objeto, con pruebas de giro a 90 grados y de objeto apilado. `pnpm revisar` en verde |
| A-1 · Planeador: pedido a `SceneDoc` validado | RF-AG-01, RF-AG-07, RNF-AG-02, RNF-AG-04, RF-01 | René (Agente) | hecho (2 corridas reales: español 1.4 centavos, inglés 0.7 centavos) | `apps/worker` llama a Sonnet 5.5 con `@anthropic-ai/sdk`. La salida pasa por `parseSceneDoc`, y si falla regresa al modelo con los errores. El agente contesta en el idioma en que le escriben (español o inglés). Prueba con el cliente simulado |
| A-2 · Ciclo del validador, hasta 3 rondas | RF-AG-03, RF-02 | René (Agente) | hecho (con cliente simulado; falta una corrida real con clave) | Haiku 5.5 recibe los problemas de `validateScene` y corrige. Prueba con escena trampa: rechazado y después corregido en 2 rondas o menos |
| A-3 · Herramientas del modelo y prompts versionados | RF-AG-02, RNF-AG-03 | René (Agente) | pendiente | `search_catalog`, `propose_layout` y `validate` existen como herramientas. El resumen del catálogo va en un bloque de sistema en caché. Los prompts viven en archivos con versión |
| A-4 · Línea de tiempo, costo y topes | RF-AG-05, RF-AG-06, RNF-AG-01 | René (Agente) | en parte: el worker ya escribe `job_events` y `llm_calls` y corta a 0.25 USD; falta el tope de 8 turnos y que los eventos salgan en vivo | Cada paso escribe en `job_events` con su agente. Cada llamada escribe tokens y dólares en `llm_calls`. El harness corta a 0.25 USD o a 8 turnos, con prueba |
| A-5 · Evals del agente | RF-AG-01, RF-02 | René (Agente) | pendiente | `evals/casos.json` con los 3 pedidos de la demo, 1 trampa y 1 de alucinación. La corrida guarda el resultado en `evals/historial.json` |
| M-2 · Parche de edición en `scene-core` | RF-08, RF-AG-04 | René (Motor) | hecho | `applyPatch(doc, patch)` cambia solo los objetos pedidos y sube `version`. Prueba: "mueve el altar al centro" deja los demás objetos iguales |
| A-6 · `edit_scene` en el harness | RF-AG-04, RF-08 | René (Agente) | hecho (1 corrida real: 0.0088 USD) | Sonnet recibe el `SceneDoc` y el mensaje y devuelve un parche, que pasa por el validador. Prueba con el cliente simulado |
| M-3 · `scene-assembler`: tres .glb por versión | RF-ASM-01, RF-ASM-03, RNF-ASM-01, RNF-VIS-03 | René (Motor) | hecho (probado con cajas y con 8 .glb reales de Kenney: unos 100 KB por variante, texturas incrustadas; `dedup()` quita la textura repetida de cada kit) | Con glTF-Transform salen `web.glb` (piso y muros), `ar.glb` (sin piso, escala de mesa) y `export.glb`, sin compresión, en la ruta `scenes/{id}/v{n}/`. Prueba que abre cada .glb y cuenta los nodos |
| M-4 · Export limpio para Godot y Blender | RF-ASM-02 | René (Motor) | pendiente | `export.glb` lleva nombres, jerarquía y mallas `-col`. Se revisa abriéndolo en Blender una vez |
| M-5 · Estructuras generadas por código | RF-06 | René (Motor) | pendiente (Should) | Pirámide escalonada, muros y plaza salen de parámetros. Prueba del número de escalones, la altura y la base |
| W-3 · Escena por defecto en los .glb | RF-ASM-01 | René (Motor) | pendiente (menor, visto el 11 dic en `7im9tgi2`) | `web.glb`, `ar.glb` y `export.glb` marcan su escena con `setDefaultScene`. Hoy no la marcan: three.js y model-viewer toman la primera, pero otros visores pueden no mostrar nada |
| A-8 · Los 4 agentes en la línea de tiempo | RF-AG-05, RF-UX-03 | René (Agente) | pendiente (visto en la prueba del 10 dic, escena `e38bg4zs`) | En una corrida normal solo llegan eventos de `planner` y `reviewer`. `placer` y `validator` solo aparecen cuando el fixer corrige. La línea de tiempo del diseño (`AgentTimeline`) muestra Planificador, Buscador, Constructor y Revisor: acordar con Miguel qué valor del esquema (`planner`, `placer`, `validator`, `reviewer`, `meshy`) va con cada nombre y que cada corrida deje al menos un evento de cada uno. Prueba que cuenta los agentes distintos de una corrida |
| W-2 · Captura de la escena en `scenes.screenshot` | RF-WRK-02, RF-UX-10 | René (Agente) | pendiente (en la prueba del 10 dic quedó vacío) | Cada versión lista deja una imagen pública en `scenes.screenshot`. La vista pública la usa de respaldo si falla el visor y el panel de Deska la pide con `get_screenshot`. Depende del renderer (D-5) o del `screenshot()` del visor (V-1): acordar cuál con Arturo y Miguel |
| A-7 · Revisión visual con capturas, hasta 2 rondas | RF-AG-03 | René (Agente) | pendiente (depende del renderer) | Sonnet ve la captura general y la de primera persona, y pide ajustes que quedan en la línea de tiempo |
| W-1 · Ciclo de jobs del worker y `Dockerfile` | RF-WRK-01, RF-WRK-03, RNF-WRK-01, RNF-WRK-02 | René (Agente) | hecho (9 pruebas; `claim_job` aplicada; 1 corrida real contra Supabase: escena `ready` en 10.9 s, 0.0087 USD, 3 .glb públicos con HTTP 200). Corre en EasyPanel | El worker toma 1 job a la vez con `claim_job` (`FOR UPDATE SKIP LOCKED`), corre `create_scene`, `edit_scene` o `rebuild`, sube los tres .glb a `scenes/{id}/v{n}/`, guarda la versión, los mensajes, `job_events` y `llm_calls`, y deja la escena `ready`. Reintenta 2 veces y después deja la escena `failed` con un evento `error` |
| D-1 · Supabase: tablas, RLS, buckets y Realtime | RF-DAT-01, RF-DAT-02, RF-DAT-03, RNF-DAT-01 | Arturo (Datos) | hecho | 8 tablas con RLS, 3 buckets, `job_events` en Realtime; 38 de 38 pruebas de acceso negado |
| D-2 · Primer deploy de web y API | RF-INF-01, RF-INF-02 | Arturo (Deploy) | hecho | `zene.pluver.com` y `api-zene.pluver.com` con la huella `f137bb30` |
| API-1 · Rutas de la API: crear, leer, editar y versiones | RF-API-01 a RF-API-05 | Arturo (API) | hecho: desplegada (`e6a27ddc`) y probada con el worker real. Escena lista en 14.5 s, edición a v2 en 7.7 s, clave mala 403, segundo mensaje mientras edita 409 | `POST /scenes` encola `create_scene` y devuelve enlace público y de edición; `GET` de escena, eventos y versiones; `POST /scenes/:id/messages` encola `edit_scene` |
| D-3a · Descargar modelos de Kenney | RF-CAT-01, RF-CAT-03, RF-CAT-04, RNF-CAT-01, RNF-CAT-02 | René (Datos) | hecho (5 paquetes CC0, 803 .glb, 97 útiles: maya 44, castillo 52, museo 36; sin Draco, meshopt ni KTX2) | Los paquetes están fuera del repo, con `inventario.json` para Arturo y `CREDITS.md` en la raíz |
| D-3 · Catálogo de modelos en Supabase (`import-assets`) | RF-CAT-01 a RF-CAT-04 | Arturo (Datos) | hecho (11 dic): 97 modelos en el bucket `assets` y en la tabla (nature 30, furniture 21, castle 19, graveyard 17, fantasy-town 10), todos con miniatura. Escala a metros por paquete, metal en 0, paleta maya en nature-kit (`--keep-colors` la quita) y huella con margen de 0.15. Selección en `apps/worker/catalog/selection.json`. Prueba: la escena `7im9tgi2` (templo maya) sale lista en 27 s con 59 piezas de Kenney y ninguna caja | Cada modelo en el bucket `assets` con su fila, con el origen en el centro de su base |
| D-4 · Servicio worker en EasyPanel | RF-INF-01, RNF-WRK-01 | Arturo (Deploy) | hecho | Corre con `apps/worker/Dockerfile` y sus 3 variables |
| D-5 · Servicio renderer de capturas | RF-WRK-02, RNF-WRK-03 | Arturo (Deploy) | pendiente | `POST /shot` devuelve la captura general y la de primera persona |
| D-6 · Meshy para la pieza que falta | RF-MSH-01, RF-MSH-02, RNF-MSH-01 | Arturo (Datos) | pendiente | Un job `meshy_asset` crea el modelo y encola `rebuild` |
| D-7 · Decidir si Vercel queda de respaldo | RF-INF-03 | Arturo (Deploy) | pendiente | Notion y el repo dicen lo mismo |
| D-8 · Integrar la rama `diseno/zene-ui` a `main` | RF-FE-07, RF-UX-11 | Arturo (Diseño) | hecho: PR #1 en `main` (75dfeaa), `DESIGN.md` en v1.0 | `packages/ui` en `main`, con el `DESIGN.md` igual a Notion |
| V-0 · Prueba del cubo con WebGL en Deska | RF-DSK-01, RNF-DSK-03 | Miguel (Deska) | en curso: paquete listo en `panel-pruebas/cubo/` (sdk 6 y 8, acción `probe_webgl` para la página oculta), falta correrlo en Deska | El cubo se ve en panel visible y oculto, con sdk 6 y 8; resultado en el ADR-0006 |
| V-0b · AR en Android con model-viewer | RF-VIS-02, RNF-VIS-01 | Miguel (Visor) | en curso: paquete en `panel-pruebas/ar/`; en escritorio el .glb carga (23:20). Falta una URL con HTTPS y un Android | Un .glb se pone sobre la mesa en un Android con HTTPS |
| V-1 · `packages/viewer`: recorrido y captura | RF-VIS-01, RF-VIS-03, RF-VIS-04 | Miguel (Visor) | en curso: `SceneView` (desde `SceneDoc`) y `ModelView` (desde `web.glb`) con `screenshot()`, 8 pruebas en verde. **Falta subirlo a GitHub** (W-2 espera su `screenshot()`) | `SceneView` con primera persona, `screenshot()` y modelos solo por `AssetSource`, en `main` |
| V-2 · Páginas web: inicio, editor, compartir y AR | RF-FE-01 a RF-FE-06, RF-UX-01 a RF-UX-07, RF-UX-10 | Miguel (Visor) | en curso: inicio conectado a `POST /scenes`, editor (línea de tiempo, progreso, tarjeta de compartir con QR) y `/s/:slug` mínima, probados con una API simulada y, solo lectura, con la escena real `e38bg4zs` (23:47: el editor y la vista pública muestran la plaza); 5 pruebas. `/ar/:slug` con model-viewer (QR en escritorio, «Poner en mi mesa» en celular), revisada con la escena real en escritorio y en un Android emulado. Falta crear una escena desde la web desplegada y Realtime (hoy sondea cada 2 s). Sin subir | `/`, `/c/:id`, `/s/:slug` y `/ar/:slug` funcionan contra la API real |
| V-3 · Panel A de Deska (acciones, sin red) | RF-DSK-01 a RF-DSK-03, RF-DSK-05 | Miguel (Deska) | pendiente (depende de V-0) | Acciones `create_scene`, `edit_scene`, `get_scene`, `get_screenshot` y `get_share_link` |
| V-4 · Panel B de Deska (línea de tiempo en vivo) | RF-DSK-04 | Miguel (Deska) | pendiente | El panel con red muestra `job_events` en vivo |
| C-1 · CLI `npx zene` y `SKILL.md` | RF-CLI-01 a RF-CLI-03 | sin dueño | pendiente | `npx zene create` y `edit` imprimen JSON; el skill enseña a usarlo |
| E-1 · Guion y video de 2 minutos | RF-ENT-02 a RF-ENT-04 | Miguel (Demo) | pendiente (límite: sáb 10:30) | Video sin cuenta con una corrida real, un rechazo del validador y el panel de Deska |
| E-2 · Entrevista con una docente | docs/entrevistas.md | Miguel (Demo) | pendiente | 5 minutos por WhatsApp anotados en `docs/entrevistas.md` |
| E-3 · README, descripción y repo público | RF-ENT-01, RF-ENT-05, RF-ENT-06 | Arturo (Demo) | pendiente (límite: sáb 11:30) | README para el jurado con instalación del panel; repo público sin secretos |

## Despliegues

| Hora | BUILD_ID | Dónde | Verificado |
|---|---|---|---|
| 10 dic 23:40 | `e6a27ddc` | `api-zene.pluver.com` (API real) | `/api/health` y prueba completa con el worker |

## Bitácora por bloque

### [[Bloque 1 · jue 15:00 a 18:00]]
- **Hecho**: [[...]]
- **Decisiones**: [[...]] (si es importante, va a un ADR)
- **Problemas**: [[...]]
- **Siguiente**: [[...]]
