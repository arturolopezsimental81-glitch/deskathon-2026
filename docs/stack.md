# Stack del MVP

> Copia de la página «Stack del MVP» del hub de Zene en Notion (10 de diciembre, 7:20 p.m.).
> En esta copia los dominios ya dicen `zene.pluver.com` y `api-zene.pluver.com`, y el CLI y los
> paneles se llaman `zene`, como decidió Arturo a las 6:55 p.m. Notion todavía dice
> `hackaton.pluver.com` y `claudepeteros`: hay que corregirlo allá.

Todo lo que el MVP necesita para la entrega del sábado, por capa: tecnología, paquete exacto, para qué sirve, quién necesita cuenta o clave, y costo. Todo es TypeScript sobre Node 22 en un monorepo con pnpm. Sale de la arquitectura, las decisiones del 2026-12-10 y los requerimientos; lo marcado con **I** es una elección nuestra sin decisión del equipo, y se puede cambiar.

## Resumen de cuentas y costos

| Cuenta o servicio | Quién la abre | Clave que se guarda en el VPS | Costo |
| --- | --- | --- | --- |
| Anthropic Console (API) | Agente y prompts | `ANTHROPIC_API_KEY` (worker) | Por uso; tope de 0.25 USD por escena |
| Meshy (API directa) | Datos y deploy | `MESHY_API_KEY` (worker), con `MESHY_ACTIVO=true` | Plan Pro 20 USD al mes, 1,000 créditos; 5 créditos por pieza y tope de 300 créditos en 24 horas en producción, 60 piezas (`MESHY_TOPE_CREDITOS_DIA`) |
| Supabase (proyecto alojado, nuevo para el hackatón) | Datos y deploy | Service role key (api, worker, import-assets); URL y anon key en el build de web | Plan gratuito (I) |
| VPS con EasyPanel | Ya existe | n/a | Ya pagado |
| DNS de `pluver.com` en Hostinger | Arturo | n/a | Ya pagado |
| GitHub (repo público) | Ya existe | n/a | Gratis |
| Deska (para el panel) | Visor y Deska | n/a | Sin costo conocido (I) |
| Vercel (solo respaldo de la web) | Datos y deploy | n/a | Plan gratuito (I) |

Ninguna clave va al repo ni al chat: solo a `.env.local` y a las variables de EasyPanel.

## Frontend web, visor y AR (`apps/web`, `packages/viewer`, `packages/host`)

| Tecnología | Paquete | Para qué | Costo |
| --- | --- | --- | --- |
| React | `react`, `react-dom` | Interfaz de crear, editar, compartir y AR | Gratis |
| Vite | `vite`, `@vitejs/plugin-react` | Build estático de la web y del panel | Gratis |
| Tailwind CSS v4 | `tailwindcss`, `@tailwindcss/vite` | Estilos compilados en el build, sin CDN, iguales en la web y en los panels | Gratis |
| shadcn/ui | CLI `shadcn`; los componentes se copian a `packages/ui/components/ui` | Componentes base (Button, Input, Card y más) ajustados a los tokens del diseñador | Gratis |
| Dependencias de shadcn/ui | `@radix-ui/*`, `class-variance-authority`, `clsx`, `tailwind-merge`, `lucide-react` | Las instala el CLI de shadcn con cada componente | Gratis |
| three.js | `three` | Motor 3D del visor | Gratis |
| React Three Fiber | `@react-three/fiber` | `<SceneView>` y recorrido | Gratis |
| drei | `@react-three/drei` | Controles en primera persona y carga de glTF, con el loader de Draco desactivado | Gratis |
| model-viewer | `@google/model-viewer` | AR en Android (y USDZ para iPhone) | Gratis |
| Supabase JS | `@supabase/supabase-js` | Leer escenas y suscribirse a `job_events` por Realtime, solo con la anon key | Gratis |
| QR | `qrcode` (I) | Dibujar el QR en el navegador | Gratis |
| Web Speech API | Del navegador, sin paquete | Dictado | Gratis |
| Clipboard API | `navigator.clipboard`, sin paquete | Botón "Copiar enlace" | Gratis |

## Sistema de diseño (`packages/ui`)

- `globals.css` mapea los tokens del diseñador a las variables de shadcn: `--primary`, `--background`, `--foreground`, `--muted`, `--border`, `--radius`. Las fuentes van en el tema de Tailwind y empaquetadas (sin Google Fonts por CDN, por el panel de Deska).
- Componentes base: Button, Input, Card, elemento de la línea de tiempo y tarjeta para compartir. Los componentes propios usan los mismos tokens.
- Entrada del diseñador: tokens exportados (Figma Variables en JSON o una lista escrita) y especificaciones de los componentes base. No hay pantallas en Figma: las pantallas se construyen con Claude Code a partir de la Especificación de UI recomendada, y el diseñador revisa la app corriendo.
- Claude Design es opcional, solo para explorar estados que falten; no se regresa nada a Figma.

## API (`apps/api`)

| Tecnología | Paquete | Para qué | Costo |
| --- | --- | --- | --- |
| Fastify | `fastify` | `POST /scenes`, mensajes, versiones, eventos | Gratis |
| CORS | `@fastify/cors` | Permitir solo `zene.pluver.com` | Gratis |
| Límite de peticiones | `@fastify/rate-limit` | Límite por IP | Gratis |
| Supabase JS | `@supabase/supabase-js` | Insertar escenas, mensajes y jobs con la service role | Gratis |

## Worker y harness de agentes (`apps/worker`)

| Tecnología | Paquete | Para qué | Costo |
| --- | --- | --- | --- |
| Anthropic SDK | `@anthropic-ai/sdk` | Loop propio con Sonnet 5.5 (plan y edición) y Haiku 5.5 (correcciones), salida estructurada y prompt caching. La revisión visual (A-7) quedó fuera el 11 dic | Por uso |
| Función `claim_job` en Postgres | `supabase.rpc('claim_job')`, sin paquete extra | Tomar jobs con `FOR UPDATE SKIP LOCKED`, que supabase-js no hace solo; la función vive en `supabase/migrations/` | Gratis |
| Supabase JS | `@supabase/supabase-js` | Subir .glb y capturas a Storage, escribir `job_events` y `llm_calls` | Gratis |
| Meshy API | HTTP directo con `fetch` de Node | Job `meshy_asset`: crea la tarea y la consulta cada 10 s regresándose a la cola, sin bloquearla | Ver cuentas |

## Capturas de escena

Sin servicio `renderer` (descartado el 11 dic en D-5: un navegador sin pantalla pesa demasiado para el VPS compartido). El editor web toma la captura de cada versión lista y la manda a `POST /scenes/:id/screenshot`, que la guarda en `scenes/{id}/v{n}/shot.<ext>`.

## Motor de escenas y ensamblado (`packages/scene-core`, `packages/scene-assembler`)

| Tecnología | Paquete | Para qué | Costo |
| --- | --- | --- | --- |
| TypeScript puro | Sin dependencias | `SceneDoc`, cuadrícula, acomodo y validador; seguro para el sandbox de Deska | Gratis |
| glTF-Transform | `@gltf-transform/core`, `@gltf-transform/functions` | Unir assets, renombrar nodos y armar los .glb web, AR y export con mallas `-col`; también normaliza el catálogo | Gratis |

## Datos (Supabase)

| Pieza | Para qué |
| --- | --- |
| Postgres | Tablas `assets`, `scenes`, `jobs`, `job_events`, `meshy_tasks`, `llm_calls`, `scene_messages`, `scene_versions`, con RLS de solo lectura para anon |
| Storage | Buckets públicos `assets` y `scenes`; bucket privado `meshy-raw` |
| Realtime | Publicación de `job_events` para la línea de tiempo en vivo |
| Supabase CLI (`supabase`, I) | Migraciones del esquema desde el repo |

Sin Edge Functions ni pgvector en el MVP.

## Assets

| Fuente | Para qué | Costo |
| --- | --- | --- |
| [Kenney](https://kenney.nl) | Paquete principal: 97 modelos de 5 paquetes (nature, furniture, castle, graveyard, fantasy-town), importados el 11 dic | Gratis (CC0) |
| Script `import-assets` con glTF-Transform | Descargar, normalizar, subir y registrar en `assets`; se corre una vez | Gratis |
| `CREDITS.md` | Fuentes y licencias de los assets | Gratis |

## Infraestructura y deploy

| Pieza | Imagen o herramienta | Para qué |
| --- | --- | --- |
| `web` | `nginx:alpine` sirviendo `apps/web/dist` en `zene.pluver.com` | Web estática con fallback del SPA a `index.html` |
| `api` | `node:22-slim` en `api-zene.pluver.com` | API sin estado |
| `worker` | `node:22-slim` (`apps/worker/Dockerfile`; sin Chromium, las capturas las toma el editor web) | Harness, motor y jobs de Meshy; 1 job a la vez |
| `import-assets` | La misma imagen que `worker` | Job que se corre una vez a mano |
| EasyPanel | Proxy con HTTPS automático | Certificados para los dos dominios (la AR los necesita) |
| Docker | Un Dockerfile por app | Imágenes que EasyPanel construye desde el repo |
| Registros A en Hostinger | `zene` y `api-zene` apuntando al VPS | Dominios |

## CLI, skill y panels de Deska

| Pieza | Paquete o archivo | Para qué |
| --- | --- | --- |
| CLI | `apps/cli`, publicado en npm como `@rekdev/zene` (npm rechazó `zene`); se corre con `npx @rekdev/zene` | `create`, `edit` y `wait` contra la API, con salida JSON; instala la skill sola la primera vez |
| Skill | `skill/SKILL.md` | Enseña a los agentes de Deska a usar el CLI y las acciones |
| Paquete A `zene-scenes` | Build de Vite con `viewer`, `host` (`deskaHost`) y `scene-core`; assets como glTF JSON y `.png` | Panel sin red con las acciones `create_scene`, `edit_scene`, `get_scene`, `get_screenshot`, `get_share_link` |
| Paquete B `zene-live` | El mismo build, con red y sin agent | Recortado (11 dic, V-4): solo si sobra tiempo |
| SDK de Deska | `window.deska` (`storage`, `files`, `clipboard`) | Guardar, exportar y copiar dentro del panel; `sdk` 8, confirmado en la prueba del cubo (ADR-0006) |

## Herramientas de desarrollo

| Herramienta | Paquete | Para qué |
| --- | --- | --- |
| Node 22 | Runtime | Todo el código |
| pnpm workspaces | `pnpm` | Monorepo con tipos compartidos |
| TypeScript | `typescript` | Todo el código |
| oxlint | `oxlint` (lo trae el generador oficial de Vite) | `no-restricted-imports`, `no-restricted-globals` y `no-eval` en `scene-core`, `viewer` y `host`, configurados en `.oxlintrc.json` |
| Ejecutar TS en desarrollo | `node --experimental-strip-types` | Correr api, worker y scripts sin compilar y sin `tsx` |
| Pruebas del motor | `vitest` (I) | Probar el acomodo y el validador |

## Fuera del MVP

Caddy, Hono, [fal.ai](http://fal.ai), pgvector, Edge Functions, Draco, meshopt, KTX2, Ajv en tiempo de ejecución, LangChain, Redis y ViroReact.

## Fuentes

- Páginas hermanas en este hub: Arquitectura, Requerimientos funcionales y no funcionales, Preguntas para continuar
- [Brief del proyecto (v2)](https://claude.ai/artifact/D4th47zWQpjiz5bfWjqpAo)