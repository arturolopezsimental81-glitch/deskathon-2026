# Requerimientos funcionales y no funcionales

> Copia de la página «Requerimientos funcionales y no funcionales» del hub de Zene en Notion (10 de diciembre, 7:20 p.m.).
> En esta copia los dominios ya dicen `zene.pluver.com` y `api-zene.pluver.com`, y el CLI y los
> paneles se llaman `zene`, como decidió Arturo a las 6:55 p.m. Notion todavía dice
> `hackaton.pluver.com` y `claudepeteros`: hay que corregirlo allá.

Requerimientos de Zen por componente, cada uno con su prioridad para el sábado y el criterio de la rúbrica de Deskathon que ayuda a ganar. Todo sale del brief, de la arquitectura, de las decisiones del 2026-12-10 o de las páginas del evento; lo que inferimos nosotros está marcado con **I**. Al final están los criterios de la rúbrica que quedan débiles o sin cubrir.

## Cómo leer las tablas

- **ID:** `RF` = funcional, `RNF` = no funcional, más el componente (por ejemplo `RF-FE-01`).
- **Prioridad:** **MVP** = debe estar el sábado a las 12:00 p.m.; **Después** = fuera del alcance de la entrega.
- **Rúbrica** ([premios](https://deskathon.deska.dev/premios)): **R1** Resultado de punta a punta (30) · **R2** Los agentes hacen el trabajo (25) · **R3** Para el consumidor (20) · **R4** Originalidad (15) · **R5** Video y descripción (10) · **RX** Extra integrado a Deska (+10) · **REG** reglas del [reto](https://deskathon.deska.dev/en-vivo) (no dan puntos, pero son obligatorias).
- **Fuente:** **B** brief · **A** arquitectura · **D** decisiones del 2026-12-10 · **P** Preguntas para continuar · **E** página del evento · **I** inferido por nosotros, sin fuente.

## Frontend web (FE)

| ID | Requerimiento | Prioridad | Rúbrica | Fuente |
| --- | --- | --- | --- | --- |
| RF-FE-01 | La página `/` permite crear una escena escribiendo o dictando una frase. | MVP | R1, R3 | B, A |
| RF-FE-02 | `/c/:id?key=…` es el editor: solo quien tiene la clave puede enviar mensajes. | MVP | R3 | D |
| RF-FE-03 | `/s/:slug` muestra el recorrido y el QR; `/ar/:slug` muestra la AR. Ninguna muestra el chat. | MVP | R1, R3 | A |
| RF-FE-04 | La línea de tiempo de los agentes se actualiza en vivo por Realtime (`job_events`). | MVP | R2 | A |
| RF-FE-05 | `/render/:id` no tiene interfaz y expone `window.renderReady` para las capturas. | MVP | R2 | A |
| RF-FE-06 | El QR se dibuja en el navegador. | MVP | R1 | A |
| RNF-FE-01 | La web es un build estático de Vite + React Three Fiber, sin secretos; solo usa la anon key. | MVP | REG | A |
| RNF-FE-02 | La web solo lee de Supabase y solo escribe a través de `api-zene.pluver.com`. | MVP | n/a | A, D |
| RNF-FE-03 | Estilos con Tailwind CSS v4 y shadcn/ui compilados en el build de Vite, sin CDN, para que funcionen igual en la web y en los panels de Deska. La escena 3D sigue en React Three Fiber. | MVP | R3, RX | D |
| RF-FE-07 | Paquete `packages/ui` con los tokens del diseñador y los componentes base (Button, Input, Card, elemento de la línea de tiempo, tarjeta para compartir), compartido por la web y los panels. | MVP | R3, RX | D |

## UI/UX (UX)

| ID | Requerimiento | Prioridad | Rúbrica | Fuente |
| --- | --- | --- | --- | --- |
| RF-UX-01 | El editor muestra chat y vista 3D lado a lado: pedido y línea de tiempo a la izquierda, escena en vivo a la derecha. | MVP | R2, R3 | A |
| RF-UX-02 | La línea de tiempo nombra cada paso en lenguaje simple: planeó, el validador rechazó, corrigió, revisó. | MVP | R2, R5 | A, B |
| RF-UX-03 | Al terminar aparece una tarjeta con enlace, "Copiar enlace", QR, "Ver en AR" y "Exportar .glb". | MVP | R1, R3 | A |
| RF-UX-04 | Dictado con la Web Speech API del navegador. | MVP | R3 | D |
| RF-UX-05 | Mientras se arma una versión, la caja del chat queda desactivada y lo indica. | MVP | R3 | D |
| RF-UX-06 | Editar por conversación ("mueve el altar al centro") genera una versión nueva con el mismo enlace. | MVP | R1, R3 | A |
| RF-UX-07 | Exportar .glb es un botón secundario, no el centro de la pantalla. | MVP | R3 | B |
| RF-UX-08 | Editar arrastrando y soltando. | Después | R3 | A |
| RF-UX-09 | Restaurar una versión anterior desde la interfaz. | Después | n/a | D |
| RF-UX-11 | Los tokens del diseñador (colores, tipografía, espaciado, radios) se mapean a las variables de shadcn (`--primary`, `--background`, `--foreground`, `--muted`, `--border`, `--radius`) en `globals.css`, y las fuentes al tema de Tailwind. | MVP | R3 | D |
| RF-UX-12 | La web sale en español o en inglés según el navegador (si no es ninguno de los dos, en inglés), con un selector ES / EN en la barra superior que cambia el idioma sin recargar y se recuerda. La línea de tiempo, los nombres de los agentes, las fechas y los errores de la API también cambian de idioma. | MVP | R3 | Pedido del equipo (11 de diciembre) |
| RNF-UX-04 | El diseñador valida la app corriendo, en navegador y en celular, no en pantallas de Figma. | MVP | R3 | D |
| RF-UX-10 | Botón "Copiar enlace" que copia el enlace para compartir con un toque, sin usar el QR (en la web con `navigator.clipboard`; en el panel con `deska.clipboard.write`). | MVP | R1, R3 | Pedido del equipo, A |
| RNF-UX-01 | Se entiende sin explicación para alguien que no programa (una docente). | MVP | R3 | E, B |
| RNF-UX-02 | El visor funciona en celular (recorrido y AR) sin instalar nada. | MVP | R1, R3 | B |
| RNF-UX-03 | La interfaz está en español. | MVP | R3 | I |

## Visor 3D y AR (VIS)

| ID | Requerimiento | Prioridad | Rúbrica | Fuente |
| --- | --- | --- | --- | --- |
| RF-VIS-01 | `<SceneView>` permite recorrer la escena en primera persona. | MVP | R1, R3 | A, B |
| RF-VIS-02 | La AR usa model-viewer con el .glb de AR (sin piso ni muros, escala de mesa). | MVP | R1, R3 | A, B |
| RF-VIS-03 | El visor expone `screenshot()` para el panel y para las capturas del worker. | MVP | R2, RX | A |
| RF-VIS-04 | El visor carga los modelos solo a través de `AssetSource`, nunca de una URL fija. | MVP | RX | A |
| RNF-VIS-01 | La AR funciona en Android sobre HTTPS. | MVP | R1 | P, D |
| RNF-VIS-02 | La AR en iPhone (Quick Look) funciona. | MVP según el brief; sin prueba en el plan | R1 | B |
| RNF-VIS-03 | Sin Draco, meshopt ni KTX2: assets sin comprimir. | MVP | RX | A |
| RNF-VIS-04 | `viewer` es seguro para el sandbox: sin `node:*`, `fetch`, `localStorage`, `eval` ni CDN. | MVP | RX | A |

## Scene core: formato, acomodo y validador (CORE)

| ID | Requerimiento | Prioridad | Rúbrica | Fuente |
| --- | --- | --- | --- | --- |
| RF-CORE-01 | `SceneDoc` define cuadrícula `w`, `d` y objetos `{asset, x, y, z, rot, scale}`. | MVP | R1 | D |
| RF-CORE-02 | El código convierte celdas y huellas en transformaciones exactas; el LLM no calcula coordenadas. | MVP | R2, R4 | A, B |
| RF-CORE-03 | El validador devuelve problemas tipados: `overlap`, `floating`, `out_of_bounds`, `blocks_entrance`. | MVP | R2 | A |
| RF-CORE-04 | Un objeto con `y` mayor que 0 debe apoyarse sobre otro; si no, es `floating`. | MVP | R2 | D |
| RF-CORE-05 | El validador corre igual en el worker y dentro del panel (`get_scene.issues`). | MVP | RX | A |
| RNF-CORE-01 | Máximo 100 objetos por escena, para caber en los límites de acciones de Deska. | MVP | RX | A, D |
| RNF-CORE-02 | TypeScript puro y seguro para el sandbox; lint con `no-restricted-imports` y `no-restricted-globals`. | MVP | RX | A |
| RNF-CORE-03 | Validación escrita a mano o precompilada (sin Ajv en tiempo de ejecución). | MVP | RX | A |

## Ensamblado y exportación (ASM)

| ID | Requerimiento | Prioridad | Rúbrica | Fuente |
| --- | --- | --- | --- | --- |
| RF-ASM-01 | De un `SceneDoc` salen tres .glb: web (piso y muros), AR (nodo raíz, escala de mesa) y export. | MVP | R1 | A, B |
| RF-ASM-02 | El .glb de export lleva nombres, jerarquía y mallas `-col`, y se importa en Godot o Blender como glTF 2.0. | MVP (sin pruebas dedicadas) | R3 | B, A |
| RF-ASM-03 | Cada versión se sube a `scenes/{scene_id}/v{n}/` sin sobrescribir las anteriores. | MVP | n/a | A |
| RNF-ASM-01 | Se usa glTF-Transform en Node. | MVP | n/a | A |

## Harness de agentes (AG)

| ID | Requerimiento | Prioridad | Rúbrica | Fuente |
| --- | --- | --- | --- | --- |
| RF-AG-01 | Sonnet 5.5 planea la escena y revisa las capturas; Haiku 5.5 elige assets y corrige lo que marca el validador. | MVP | R2 | A |
| RF-AG-02 | Herramientas del modelo: `search_catalog`, `propose_layout`, `validate`, `render_views`, `request_meshy`. | MVP | R2 | A |
| RF-AG-03 | Ciclo del validador hasta 3 rondas. La revisión visual con capturas (hasta 2 rondas) se recortó el 11 dic: sin servicio que tome capturas en el servidor (D-5, A-7). | MVP | R2 | A |
| RF-AG-04 | `edit_scene`: el agente recibe el `SceneDoc` actual y el mensaje y cambia solo los objetos afectados. | MVP | R2, R3 | A |
| RF-AG-05 | Cada paso escribe una fila en `job_events` con el agente (`planner`, `placer`, `validator`, `reviewer`, `meshy`). | MVP | R2, R5 | A |
| RF-AG-06 | Cada llamada al LLM se registra en `llm_calls` con tokens y costo. | MVP | R5 | A |
| RNF-AG-01 | Tope de 0.25 USD de LLM por escena y tope de 8 turnos. | MVP | n/a | D, A |
| RNF-AG-02 | Salida estructurada validada contra el esquema de `SceneDoc`; una respuesta inválida regresa al modelo con los errores. | MVP | R2 | A |
| RNF-AG-03 | El resumen del catálogo va en un bloque de sistema en caché. | MVP | n/a | A |
| RNF-AG-04 | Loop propio sobre `@anthropic-ai/sdk` con créditos oficiales, sin LangChain. | MVP | n/a | A, P |
| RF-AG-07 | El agente contesta en el chat en el idioma en que le escriben, español o inglés. | MVP | R3 | D (10 de diciembre, 7:55 p.m.) |
| RNF-AG-05 | Una escena queda lista "en minutos"; no hay una cifra acordada. | MVP | R1, R3 | B |

## API (API)

| ID | Requerimiento | Prioridad | Rúbrica | Fuente |
| --- | --- | --- | --- | --- |
| RF-API-01 | `POST /scenes {prompt}` crea la escena y el job, y devuelve `{id, slug, url}` y la clave de edición. | MVP | R1 | A, D |
| RF-API-02 | `GET /scenes/:id` y `GET /scenes/:id/events`. | MVP | R1 | A |
| RF-API-03 | `POST /scenes/:id/messages {text}` exige la clave de edición, guarda el mensaje y encola `edit_scene`. | MVP | R3 | A, D |
| RF-API-04 | `GET /scenes/:id/versions` lista las versiones. | MVP | n/a | A |
| RF-API-05 | Rechaza un mensaje nuevo si ya hay una edición en curso. | MVP | n/a | D, I |
| RNF-API-01 | Responde en menos de un segundo con el enlace; la escena se completa en segundo plano. | MVP | R1 | A |
| RNF-API-02 | Fastify en Node, sin estado, con límite de peticiones por IP. | MVP | n/a | D, A |
| RNF-API-03 | CORS permite solo `zene.pluver.com`. | MVP | n/a | D |

## Worker, jobs y renderer (WRK)

| ID | Requerimiento | Prioridad | Rúbrica | Fuente |
| --- | --- | --- | --- | --- |
| RF-WRK-01 | El worker toma jobs `create_scene`, `edit_scene`, `meshy_asset` y `rebuild` con `FOR UPDATE SKIP LOCKED`. | MVP | R2 | A |
| RF-WRK-02 | El servicio `renderer` (Chromium + SwiftShader) toma una captura general y una en primera persona con `POST /shot`. | MVP | R2 | A, D |
| RF-WRK-03 | Cuando Meshy termina, un job `rebuild` sube la versión y repite el acomodo y el armado sin el LLM. | MVP | R2 | A |
| RNF-WRK-01 | 1 job a la vez (VPS con menos de 4 GB de RAM). | MVP | n/a | D |
| RNF-WRK-02 | Cada paso se reintenta dos veces; después la escena queda `failed` con el último evento como motivo. | MVP | R1 | A |
| RNF-WRK-03 | Las capturas tardan unos pocos segundos por vista. | MVP | n/a | I (prueba pendiente) |

## Datos en Supabase (DAT)

| ID | Requerimiento | Prioridad | Rúbrica | Fuente |
| --- | --- | --- | --- | --- |
| RF-DAT-01 | Tablas `assets`, `scenes`, `jobs`, `job_events`, `meshy_tasks`, `llm_calls`, `scene_messages`, `scene_versions`. | MVP | n/a | A |
| RF-DAT-02 | Buckets públicos `assets` y `scenes`; bucket privado `meshy-raw`. | MVP | n/a | A |
| RF-DAT-03 | `job_events` está en la publicación de Realtime. | MVP | R2 | A |
| RNF-DAT-01 | RLS: anon solo lee `scenes`, `job_events` y `assets`; toda escritura usa la service role desde el VPS. | MVP | n/a | A |
| RNF-DAT-02 | Proyecto de Supabase alojado y propio del hackatón; sin Edge Functions. | MVP | n/a | A, P |
| RNF-DAT-03 | pgvector queda fuera del MVP; la búsqueda es por etiquetas. | MVP | n/a | A |

## Catálogo de assets (CAT)

| ID | Requerimiento | Prioridad | Rúbrica | Fuente |
| --- | --- | --- | --- | --- |
| RF-CAT-01 | 50 a 100 assets de Kenney etiquetados, con huella en celdas, altura y miniatura. | MVP | R1, R3 | B, A |
| RF-CAT-02 | `import-assets` se corre una vez: descarga, normaliza con glTF-Transform (`@gltf-transform/core` y `@gltf-transform/functions`), sube e inserta filas. | MVP | n/a | A |
| RF-CAT-03 | El catálogo cubre los 3 pedidos de la demo: templo maya, castillo de cuento y cuarto de museo. | MVP | R1 | P, D |
| RF-CAT-04 | `CREDITS.md` con las fuentes y licencias de los assets. | MVP | REG | B |
| RNF-CAT-01 | Un solo estilo por escena (Kenney); no mezclar estilos realistas y caricaturescos. | MVP | R3 | B |
| RNF-CAT-02 | Solo assets CC0 o con atribución registrada. | MVP | REG | B |

## Meshy (MSH)

| ID | Requerimiento | Prioridad | Rúbrica | Fuente |
| --- | --- | --- | --- | --- |
| RF-MSH-01 | Solo se pide a Meshy la pieza central que falta; mientras tanto va una caja provisional. | MVP | R2, R4 | A, B |
| RF-MSH-02 | `meshy_tasks` guarda un resultado por prompt normalizado y lo reutiliza. | MVP | n/a | A |
| RNF-MSH-01 | API de Meshy directa, con cuenta propia del equipo y tope de gasto. | MVP | n/a | D, P |
| RNF-MSH-02 | Se consulta el estado cada 20 a 30 s desde el worker. | MVP | n/a | A |

## CLI y skill (CLI)

| ID | Requerimiento | Prioridad | Rúbrica | Fuente |
| --- | --- | --- | --- | --- |
| RF-CLI-01 | `npx @rekdev/zene create "<lugar>" --json` espera `ready` e imprime el `SceneDoc`, el enlace y el título. | MVP | RX | A |
| RF-CLI-02 | `npx @rekdev/zene edit <slug> "<mensaje>" --json` imprime el `SceneDoc` nuevo. | MVP | RX | A |
| RF-CLI-03 | Un `SKILL.md` enseña a los agentes de Deska a correr el CLI y a llamar las acciones del panel. | MVP | RX | A, B |
| RNF-CLI-01 | El CLI es un cliente delgado de la API en Node; no tiene secretos. | MVP | n/a | A |

## Panels de Deska y acciones (DSK)

| ID | Requerimiento | Prioridad | Rúbrica | Fuente |
| --- | --- | --- | --- | --- |
| RF-DSK-01 | Paquete A `zene-scenes` (sin red): dibuja la escena con el paquete de assets incluido. | MVP | RX (hasta 7) | A |
| RF-DSK-02 | Acciones del paquete A: `create_scene`, `edit_scene`, `get_scene`, `get_screenshot`, `get_share_link`. | MVP | RX (3) | A |
| RF-DSK-03 | `get_screenshot` y el QR de `get_share_link` regresan como `deska-file`. | MVP | RX, R2 | A |
| RF-DSK-04 | Paquete B `zene-live` (con red, sin agent): línea de tiempo en vivo. | MVP | RX, R2 | D |
| RF-DSK-05 | El panel reutiliza el diseño de chat y vista 3D de la web. | MVP | RX | A |
| RF-DSK-06 | Los assets de Meshy se dibujan como caja provisional con etiqueta dentro del panel. | MVP | n/a | A |
| RNF-DSK-01 | Paquete con tope de 20 MB; assets como glTF JSON (`.json`) y `.png`, unos 5 MB. | MVP | RX | A |
| RNF-DSK-02 | Las acciones responden en menos de 30 s; strings con `maxLength` hasta 4,000; arrays con `maxItems` hasta 100. | MVP | RX | A |
| RNF-DSK-03 | La página oculta llama `ready()` en menos de 15 s; los handlers se registran antes. | MVP | RX | A |
| RNF-DSK-04 | Guardar y exportar usan `deska.storage`, `deska.files` y `deska.clipboard`, nunca `localStorage` ni descargas. | MVP | RX | A |

## Deploy e infraestructura (INF)

| ID | Requerimiento | Prioridad | Rúbrica | Fuente |
| --- | --- | --- | --- | --- |
| RF-INF-01 | Servicios en EasyPanel con Docker: `web` (nginx), `api`, `worker`, `renderer` y el job `import-assets`. | MVP | R1 | A, D |
| RF-INF-02 | Web en `zene.pluver.com` y API en `api-zene.pluver.com`. | MVP | R1 | D, P |
| RF-INF-03 | Vercel como respaldo solo para la web. | Respaldo | n/a | P |
| RNF-INF-01 | HTTPS en ambos dominios, desde el proxy de EasyPanel (lo necesita la AR). | MVP | R1 | D |
| RNF-INF-02 | Las claves de Anthropic, Meshy y service role viven solo en los contenedores del VPS, nunca en el repo ni en el chat. | MVP | REG | A, P |
| RNF-INF-03 | Las escenas de la demo se generan antes y quedan en caché. | MVP | R1, R5 | A, B |

## Entrega (ENT)

| ID | Requerimiento | Prioridad | Rúbrica | Fuente |
| --- | --- | --- | --- | --- |
| RF-ENT-01 | Repositorio público en GitHub o GitLab, revisado para que no tenga secretos. | MVP | REG | E, P |
| RF-ENT-02 | Video de hasta 2 minutos que se vea sin cuenta (YouTube, Loom, Google Drive o Vimeo). | MVP | R5, REG | E |
| RF-ENT-03 | El video muestra a una persona pidiendo y recibiendo la escena terminada en una corrida real. | MVP | R1 | E, B |
| RF-ENT-04 | El video muestra el panel de Deska y a otro agente usando sus acciones. | MVP | RX | E, B |
| RF-ENT-05 | La descripción dice qué problema resuelve, cómo se usa y cómo usamos agentes de IA. | MVP | R5 | E |
| RF-ENT-06 | El README explica cómo instalar el panel. | MVP | RX | E |
| RNF-ENT-01 | Todo el código se escribe durante el evento (desde el jueves 10 a la 1:00 p.m.). | MVP | REG | E |
| RNF-ENT-02 | Cuenta la última versión guardada antes del sábado 12 a las 12:00 p.m. (UTC−6). | MVP | REG | E |

## Cobertura de la rúbrica

| Criterio | Puntos | Requerimientos que lo cubren | Qué falta o está débil |
| --- | --- | --- | --- |
| R1 Resultado de punta a punta | 30 | FE-01, FE-03, UX-03, VIS-01/02, ASM-01, API-01, INF-02, ENT-03 | No hay un tiempo máximo acordado por escena (RNF-AG-05). La AR en iPhone está en el alcance del brief pero no tiene prueba en el plan. |
| R2 Los agentes hacen el trabajo | 25 | AG-01 a AG-05, CORE-02/03, UX-02, WRK-02, DSK-04 | Bien cubierto. Depende de que el video muestre un rechazo real del validador. |
| R3 Para el consumidor | 20 | UX-01 a UX-07, VIS-02, CAT-01, RNF-CAT-01 | "Se ve bien" no tiene un criterio medible (iluminación, cielo, cámara inicial). No hay ejemplos de pedidos ni ayuda para el primer uso. El idioma de la interfaz es una inferencia. |
| R4 Originalidad | 15 | CORE-02, MSH-01 | Ningún requerimiento busca la originalidad directamente; depende de cómo se cuente el ciclo del validador y el enlace con AR. |
| R5 Video y descripción | 10 | ENT-02, ENT-05, AG-05/06 | No hay requerimiento para el diagrama de "cómo funciona por dentro" ni para las cifras de costo y tiempo del cierre del video. |
| RX Extra Deska | +10 | DSK-01 a DSK-06, CLI-01 a CLI-03, ENT-04, ENT-06 | Todo depende de la prueba del cubo con WebGL; si falla, el plan es mostrar captura y enlace, que podría dar menos de 7. |
| REG Reglas | 0 | ENT-01, ENT-02, RNF-ENT-01/02, CAT-04, INF-02 | Cubiertas. |

## Diferencias con el brief que hay que tener presentes

- El brief lista pgvector en el stack; la arquitectura lo deja fuera del MVP (RNF-DAT-03).
- El brief pone "Vercel o EasyPanel"; la decisión es EasyPanel con Vercel solo de respaldo (RF-INF-03).
- El brief incluye la AR en iPhone; el plan de pruebas solo cubre Android (RNF-VIS-02).

## Fuentes

- [Brief del proyecto (v2)](https://claude.ai/artifact/D4th47zWQpjiz5bfWjqpAo)
- [Premios y criterios del jurado](https://deskathon.deska.dev/premios)
- [Reto y reglas](https://deskathon.deska.dev/en-vivo)
- Páginas hermanas en este hub: Arquitectura y Preguntas para continuar