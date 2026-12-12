# zene

[![revisar](https://github.com/arturolopezsimental81-glitch/deskathon-2026/actions/workflows/revisar.yml/badge.svg)](https://github.com/arturolopezsimental81-glitch/deskathon-2026/actions/workflows/revisar.yml)

Describe un lugar en una frase y zene lo arma en 3D: una escena que se recorre en el
celular, se comparte con un enlace o un QR, se pone sobre la mesa en realidad aumentada y
se descarga como `.glb`. Para docentes que mañana tienen que mostrar un lugar que sus
alumnos nunca han visto.

**Pruébalo**: https://zene.pluver.com (sin cuenta) · **Video (2 min)**: https://youtu.be/oLO8WL694mc ·
**Equipo**: Claudepeteros Inc. (Arturo, René y Miguel) · Deskathon 2026, tema «Agentes para todos»

**Sobre «cuatro agentes» en el video:** en la línea de tiempo se ven cuatro papeles
(Planificador, Buscador, Revisor y Constructor). Dos son agentes de IA: Claude Sonnet 5.5 planea
y elige las piezas, y Claude Haiku 5.5 corrige. Los otros dos son código: busca las piezas en el
catálogo y valida 5 reglas. Detalle en [Cómo usamos agentes](#cómo-usamos-agentes).

## El problema

Una docente de primaria o secundaria en México prepara de noche, sola y sin saber 3D, la
clase de mañana sobre un templo maya, una plaza colonial o el salón de un museo. Solo
tiene fotos planas y videos de otros. Una escena 3D a la medida le tomaría a un artista
horas o días, y los generadores con IA crean un objeto a la vez, sin decidir qué lleva la
escena ni dónde va cada cosa.

> En educación básica hay 1,237,782 docentes y 23,358,341 alumnos
> ([SEP vía UnoTV](https://www.unotv.com/nacional/mexico-con-mas-de-2-millones-de-maestros-para-mas-de-32-millones-de-alumnos-son-suficientes/), ciclo 2024-2025).
> El 75.4 % de los docentes usó recursos diseñados por ellos mismos
> ([encuesta de Mejoredu, resumen Edomex](https://subeducacionbasica.edomex.gob.mx/sites/subeducacionbasica.edomex.gob.mx/files/files/Publicaciones/ResumenE-E.pdf)).

Detalle y evidencia en [docs/problema.md](docs/problema.md).

Empezamos por docentes porque es donde más falta hace, pero zene sirve a cualquiera que tenga que
mostrar un lugar sin saber 3D: un guía que explica un sitio antes de la visita, una familia que le
enseña a sus hijos un mercado de otro país o alguien que quiere ver cómo quedaría el acomodo de un
salón.

## Pruébalo en 1 minuto

1. Abre https://zene.pluver.com. La página de inicio (`/`) explica zene. Escribe tu lugar
   ahí o entra directo al creador en https://zene.pluver.com/crear.
2. Toca el ejemplo **Templo maya**: es el más confiable, porque es el caso que corren nuestras
   evals. También puedes escribir tu propio lugar, por ejemplo: `Un templo maya escalonado con su plaza, un altar al frente, estelas y palmeras alrededor`.
3. En alrededor de un minuto ves la escena armada. Mientras tanto, la línea de tiempo muestra lo que hace cada agente.
4. Lo que puedes esperar: la escena se arma con un catálogo de 97 piezas libres (CC0), así que
   sale la forma del lugar (edificios, plaza, caminos, árboles y mobiliario), pero no siempre los
   detalles chicos (la fruta de un mercado, por ejemplo) ni estatuas exactas. Si nombras una pieza
   principal que no está en el catálogo, Meshy la modela: primero aparece una caja en su lugar y
   unos 30 s después la página cambia sola a la versión con el modelo. La pieza se queda en el
   catálogo para las siguientes escenas (así pasó con el Chac Mool). Meshy hace una pieza por
   escena y tiene un tope de 60 piezas en 24 horas. Si ya se acabó, la línea de tiempo lo dice y usa la
   pieza más parecida del catálogo.
5. Pide un cambio con otra frase, como `Agrega una fuente frente al altar`. Sale una versión nueva y el enlace no cambia.
6. Comparte el enlace o el QR, ábrelo en el celular y toca **Ver en AR** para ponerlo sobre la mesa.

## Cómo usamos agentes

### Dentro del producto

Cada escena pasa por dos agentes de IA y dos pasos de código. Los cuatro se ven en la línea
de tiempo con su nombre:

| En la línea de tiempo | Qué es | Qué hace |
|---|---|---|
| **Planificador** | Agente de IA: Claude Sonnet 5.5 | Lee la frase, elige las piezas del catálogo y decide en qué celda va cada una |
| **Buscador** | Código | Comprueba que cada pieza del plan exista en el catálogo |
| **Revisor** | Código: `validateScene` | Revisa las 5 reglas y rechaza el acomodo si alguna falla. Quien decide si la escena es válida es el código, no un modelo |
| **Constructor** | Agente de IA: Claude Haiku 5.5, y código | Haiku corrige lo que rechazó el Revisor, hasta 3 rondas. Después el código arma los tres `.glb` |

En el video, en 0:29, la voz dice «cuatro agentes» y que el Buscador elige las piezas. Las
elige el Planificador: el Buscador solo las encuentra en el catálogo, y de los cuatro, dos son
agentes de IA.

| Qué | Cómo |
|---|---|
| Plan | Claude Sonnet 5.5 convierte la frase en un `SceneDoc`: qué piezas del catálogo lleva la escena y en qué celda va cada una. La salida se valida con `parseSceneDoc`, y si falla vuelve al modelo con los errores. Es el planeador v1, el de por defecto porque en las evals pasó 5 de 5 casos por 0.10 USD. El v2, con herramientas (`ZENE_PLANNER=v2`), pasó 4 de 5 por 0.14 USD y sigue siendo experimental ([`evals/historial.json`](evals/historial.json), una corrida completa de cada uno) |
| Revisión | Un validador en código (`validateScene`) rechaza piezas encimadas, flotando, fuera de la cuadrícula, que tapan la entrada o que no existen en el catálogo. Claude Haiku 5.5 corrige lo que encontró, hasta 3 rondas. El rechazo y la corrección se ven en la línea de tiempo |
| Edición | Sonnet 5.5 recibe la escena y el mensaje y devuelve un parche que solo toca las piezas pedidas. El parche pasa por el mismo validador |
| Ensamble | El motor (`scene-core` y `scene-assembler`) calcula posiciones exactas y arma tres `.glb` por versión: web, AR y exportación |
| Catálogo | 97 modelos CC0 de Kenney, medidos y normalizados al importarlos. El agente solo puede usar piezas que existen |
| Pieza que falta | Si el lugar necesita una pieza importante que el catálogo no tiene, como el Chac Mool de un templo maya, el Planificador la pide (una por escena). La escena sale enseguida con una caja en su lugar, un trabajo aparte la genera con [Meshy](https://www.meshy.ai) (unos 25 s, 5 créditos) y la versión 2 trae el modelo real en el mismo lugar. El modelo se queda en el catálogo y otras escenas lo reutilizan: si la frase lo nombra y el plan no lo usa, el código le regresa el plan al Planificador una vez para que lo ponga. Hay un tope de 300 créditos en 24 horas (60 piezas): al llegar al tope, el Planificador ya no la pide, usa la pieza más cercana del catálogo y la línea de tiempo lo dice ([D-6](docs/bitacora.md)) |
| Confiabilidad | Tope de 0.25 USD por escena, costo de cada llamada guardado en `llm_calls`, un trabajo a la vez con `claim_job` (`FOR UPDATE SKIP LOCKED`), 2 reintentos y después estado `failed` con su evento de error |
| Decisión | [ADR-0002](docs/adr/0002-agentes-en-el-producto.md) |

### Para construirlo

Todo el código se escribió durante el evento con Claude Code. Los commits hechos con
agentes llevan `Co-Authored-By`. Cada commit pasa por un hook que corre tipos, lint y
pruebas (`pnpm revisar`). El diseño se trabajó con agentes en paralelo: maquetas, revisión
de accesibilidad y revisión de apego al sistema de diseño. Bitácora en
[docs/agentes/bitacora.md](docs/agentes/bitacora.md) y tablero en
[docs/bitacora.md](docs/bitacora.md).

## Instalar en Deska

zene llega a Deska en dos piezas que trabajan juntas:

- El panel **Zene · Mis escenas** (id `zene-scenes`, [`apps/deska-panel`](apps/deska-panel)):
  muestra las escenas, deja recorrerlas en 3D y da a cualquier agente de Deska cinco acciones.
  No usa red: los 97 modelos del catálogo van dentro del panel.
- La CLI **`@rekdev/zene`** ([`apps/cli`](apps/cli), [en npm](https://www.npmjs.com/package/@rekdev/zene)):
  así un agente, en Deska o en cualquier terminal, le pide a zene que cree o edite una
  escena. Su salida con `--json` es justo la entrada de `create_scene` y `edit_scene`.

### Instalar el panel

El panel `zene-scenes` 0.1.0 ya se envió a revisión del Marketplace de Deska. Cuando lo
aprueben, se instalará desde **Discover**. Mientras tanto, se carga a mano en un paso:

1. Descarga [`zene-mis-escenas-panel.zip`](https://github.com/arturolopezsimental81-glitch/deskathon-2026/releases/download/panel-v1/zene-mis-escenas-panel.zip)
   del [release `panel-v1`](https://github.com/arturolopezsimental81-glitch/deskathon-2026/releases/tag/panel-v1)
   (2.5 MB, sin sesión) y descomprímelo.
2. En Deska: **Marketplace › Yours › My panels › Create a panel › Load a folder** y elige la
   carpeta descomprimida, la que tiene `panel.json`. Aparece «Zene · Mis escenas». Ábrelo y
   acepta sus permisos (`agent` y `clipboard-write`).

Si prefieres armar la carpeta tú (Node 22 o más nuevo y pnpm), el zip es el resultado de:

```bash
pnpm install
NODE_OPTIONS=--experimental-strip-types pnpm --filter @zene/deska-panel build
```

Sale `apps/deska-panel/dist/` (unos 5 MB, con `panel.json`, `index.html`, `assets/` y
`screenshots/`), y esa carpeta es la que se carga en Deska.

Para probar las acciones sin agente, usa **Try an action** con los JSON de
[`apps/deska-panel/prueba/`](apps/deska-panel/prueba). Los pasos completos están en
[`apps/deska-panel/LEEME.md`](apps/deska-panel/LEEME.md).

### Usarlo con un agente de Deska

Hace falta un agente con terminal, como Claude Code en Deska, porque corre la CLI. Pídele, por
ejemplo: «Crea con Zene un templo maya con su plaza y un altar, y dame el enlace». El agente:

1. Corre `npx -y @rekdev/zene create "<lugar>" --json`. La primera vez, la CLI instala la
   skill que le explica el flujo en `~/.claude/skills/zene`. Si la escena tarda más de unos
   100 s, la CLI dice qué comando correr para seguir esperando (`zene wait <id>`).
2. Busca el id del panel con `panels_connected` (cargado desde una carpeta es `dev-…`, no
   `zene-scenes`), guarda el resultado con `create_scene` y la escena aparece en el panel.
3. La revisa con `get_scene` y `get_screenshot`, y entrega el enlace y el QR con `get_share_link`.

Para un cambio corre `npx -y @rekdev/zene edit <id> "<cambio>" --json` y lo guarda con `edit_scene`.

En el video (1:36 a 1:50) el agente pide «una plaza con bancos al centro» y corre
`node …/zene.mjs`: es la misma CLI que `npx @rekdev/zene`, desde el build local. En 1:44 se lee
«Usó 4 herramientas, 1 fallida». La primera llamada `create_scene` usó el id `zene-scenes` y
Deska respondió `not_installed`, porque un panel cargado desde una carpeta recibe un id de
desarrollo (`dev-…`). El agente preguntó con `panels_connected`, repitió la llamada con ese id
y siguió con `get_screenshot` y `get_share_link`. Deska pide aprobar `panel_action` la primera vez.

### Acciones del panel

Son las cinco que declara `panel.json`, todas probadas en `apps/deska-panel/src/actions.test.ts`:

| Acción | Tipo | Qué hace |
|---|---|---|
| `create_scene` | escritura | Guarda en el panel una escena hecha con `zene create --json` y la muestra |
| `edit_scene` | escritura | Reemplaza una escena guardada con la salida de `zene edit --json`. Si la versión no es más nueva, responde conflicto |
| `get_scene` | lectura | Devuelve título, pedido, objetos y los problemas que encuentra el validador (piezas encimadas, flotando, entrada tapada) |
| `get_screenshot` | lectura | Dibuja la escena y devuelve la imagen: vista general, desde la entrada o desde arriba |
| `get_share_link` | lectura | Devuelve el enlace para recorrerla en el celular y verla en AR, con su QR |

En Deska 2.10.0 probamos que el 3D se dibuja en el panel abierto y también en la página
oculta, donde corren las acciones cuando el panel está cerrado. También probamos la AR en
Android. La integración y esos resultados están en [ADR-0006](docs/adr/0006-integracion-deska.md).

## Arquitectura

```mermaid
flowchart LR
  user(["Docente, alumnos<br/>o agente de Deska"]) --> web["web<br/>Vite + React Three Fiber<br/>visor y AR con model-viewer"]
  web -->|crea, edita, consulta| api["api<br/>Fastify"]
  api -->|encola trabajos| pg[("Supabase<br/>Postgres y Storage")]
  worker["worker<br/>agentes + motor de escenas"] -->|toma trabajos, sube .glb,<br/>escribe la línea de tiempo| pg
  worker --> anthropic[("API de Anthropic<br/>Sonnet 5.5, Haiku 5.5")]
  worker -->|pieza que falta| meshy[("Meshy")]
  agent(["Agente de Deska"]) -->|npx @rekdev/zene| api
  agent -->|create_scene, get_share_link…| panel["panel zene-scenes<br/>en Deska"]
  web -->|descarga los .glb públicos| pg
```

La web, la API y el worker corren en contenedores en un VPS (EasyPanel). Supabase solo
guarda datos y archivos, con RLS: el público lee escenas, eventos y catálogo, y nada más.
Las claves de Anthropic y de Supabase viven solo en los contenedores del servidor, nunca
en el navegador. Detalle en [docs/arquitectura.md](docs/arquitectura.md) y decisiones en
los [ADRs](docs/adr/README.md).

| Pieza | Dónde |
|---|---|
| Web (inicio, editor, vista pública, AR) | [`apps/web`](apps/web) |
| API (`POST /scenes`, mensajes, versiones, captura) | [`apps/api`](apps/api) |
| Worker (agentes, cola de trabajos, Meshy, importador del catálogo) | [`apps/worker`](apps/worker) |
| CLI `@rekdev/zene` para otros agentes (`create`, `edit`, `wait`, `skill`) | [`apps/cli`](apps/cli) |
| Panel de Deska `zene-scenes` con sus cinco acciones | [`apps/deska-panel`](apps/deska-panel) |
| Adaptador del anfitrión: el mismo visor en la web y en Deska | [`packages/host`](packages/host) |
| Formato de escena, cuadrícula y validador | [`packages/scene-core`](packages/scene-core) |
| Armado de los `.glb` con glTF-Transform | [`packages/scene-assembler`](packages/scene-assembler) |
| Visor 3D con recorrido en primera persona | [`packages/viewer`](packages/viewer) |
| Sistema de diseño `@zene/ui` | [`packages/ui`](packages/ui), [DESIGN.md](DESIGN.md) |

## Correrlo en local

Necesitas Node 22 y pnpm.

```bash
pnpm install
cp .env.example .env.local   # llena las variables que vas a usar
pnpm dev
```

La web y la API leen `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`, `SUPABASE_URL` y
`SUPABASE_SERVICE_ROLE_KEY`. El worker además necesita `ANTHROPIC_API_KEY`. El catálogo se
llena una vez con `apps/worker/scripts/import-assets.ts` (instrucciones en el propio
archivo).

## Calidad

| Qué | Resultado |
|---|---|
| Pruebas unitarias | 297 en verde en CI (12 dic, 01:06, corrida 48945092304): worker 93, ui 54, web 39, scene-core 28, api 20, deska-panel 17, cli 17, viewer 13, scene-assembler 11, host 5 |
| Seguridad de datos | 38 pruebas de RLS contra la base real: el público no puede escribir ni leer tablas privadas. Corren solo con `SUPABASE_URL` y la clave pública; sin ellas se saltan, y así corren en CI |
| CI | [GitHub Actions](.github/workflows/revisar.yml) corre `pnpm revisar` (tipos, lint y pruebas) en cada push y PR a `main` |
| Contraste | La prueba de `@zene/ui` mide texto (4.5:1) y bordes y foco (3:1) en los dos temas |
| Prueba completa en producción | Templo maya listo en 27 s con 59 piezas de Kenney, edición a la versión 2 en 11 s |
| Evals del agente | **5 de 5** en la primera corrida real (11 dic, 0.10 USD en total): los 3 pedidos de la demo (templo, castillo, museo), 1 trampa con piezas apiladas y 1 de alucinación (un acuario, que no está en el catálogo). En los 5, ninguna pieza inventada y ningún problema sin corregir. El Revisor rechazó y se corrigió en 4 de los 5 (la trampa, 2 veces). Cada escena tardó de 13 a 53 s y costó de 1 a 4 centavos de dólar ([`evals/`](evals/), historial en [`evals/historial.json`](evals/historial.json), se corren con `apps/worker/scripts/run-evals.ts`) |
| Gate completo | [docs/calidad.md](docs/calidad.md) |

## Limitaciones

- Las escenas se arman con un catálogo de 97 modelos low-poly. Meshy agrega solo una pieza por escena y tiene un tope de 60 piezas en 24 horas. Lo demás que falte, o la pieza principal cuando ya se llegó al tope, sale con la pieza más cercana del catálogo o se omite.
- Funciona mejor con lugares que el catálogo cubre. El 12 de diciembre probamos 12 lugares con la
  CLI, y todos se armaron y pasaron el validador:

  | Resultado | Lugares |
  |---|---|
  | Se reconoce bien | Salón de clases (el pizarrón lo hizo Meshy), plaza colonial con kiosco y fuente, biblioteca, castillo con murallas y torres |
  | Se reconoce a medias | Templo maya y pirámides de Egipto (las pirámides salen como bloques bajos, sin la Esfinge), mercado (puestos sin fruta), base en la Luna (cohete de Meshy, pero los módulos son torres) |
  | Falta lo principal | Campamento (sin tiendas de campaña), granja (sin establo ni gallinero), parque (sin resbaladilla ni columpios), playa (sin palapas ni lanchas) |
- La escena es una plaza en cuadrícula: no hace interiores de varios pisos ni terrenos con relieve.
- Los modelos de Kenney tienen un solo estilo, caricaturesco. No pretende ser una reconstrucción histórica exacta.
- Cualquiera con el enlace puede ver una escena. Solo quien la creó puede editarla, con su enlace privado.

## Créditos

- Modelos 3D de [Kenney](https://kenney.nl), licencia CC0. Detalle en [CREDITS.md](CREDITS.md).
- Tipografías Inter y Bricolage Grotesque, licencia SIL Open Font License.

## Qué traíamos preparado antes del evento

Ningún código del producto. Llegamos con un método de trabajo con agentes de Claude Code:
las instrucciones de `CLAUDE.md` y `AGENTS.md`, los formatos vacíos de los documentos
(`docs/`, `entrega/`), cuatro subagentes revisores (`.claude/agents/`) y tres scripts de
herramientas en `.claude/hooks/` (revisar antes de cada commit, anotar la bitácora de
agentes y mostrar las notas del equipo al abrir una sesión). Todo el código del producto
se escribió durante el Deskathon, como se ve en el historial de commits y en la
[bitácora de agentes](docs/agentes/bitacora.md).

## Cómo lo hicimos

Problema elegido con una matriz ponderada y evidencia pública ([problema](docs/problema.md)).
Todavía no entrevistamos a docentes: el guion está listo en [entrevistas](docs/entrevistas.md)
y es la tarea E-2 del tablero. Alcance
congelado con el guion del video primero ([PRD](docs/prd.md)), requisitos con "Hecho
cuando" ([requisitos](docs/requisitos.md)), riesgos ([riesgos](docs/riesgos.md)) y
runbook ([runbook](docs/runbook.md)).
