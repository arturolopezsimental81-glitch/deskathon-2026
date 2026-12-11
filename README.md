# zene

Describe un lugar en una frase y zene lo arma en 3D: una escena que se recorre en el
celular, se comparte con un enlace o un QR, se pone sobre la mesa en realidad aumentada y
se descarga como `.glb`. Para docentes que mañana tienen que mostrar un lugar que sus
alumnos nunca han visto.

**Pruébalo**: https://zene.pluver.com (sin cuenta) · **Video**: _pendiente, se publica el sábado 12 de diciembre_ ·
**Equipo**: Claudepeteros Inc. (Arturo, René y Miguel) · Deskathon 2026, tema «Agentes para todos»

<!-- PENDIENTE antes de entregar (sáb 11:30): enlace del video, sección de Deska con la carpeta
real del panel y la revisión de secretos antes de hacer público el repo. -->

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

## Pruébalo en 1 minuto

1. Abre https://zene.pluver.com.
2. Escribe, por ejemplo: `Un templo maya escalonado con su plaza, un altar al frente, estelas y palmeras alrededor`.
3. En menos de un minuto ves la escena armada. Mientras tanto, la línea de tiempo muestra lo que hace cada agente.
4. Pide un cambio con otra frase, como `Agrega una fuente frente al altar`. Sale una versión nueva y el enlace no cambia.
5. Comparte el enlace o el QR, ábrelo en el celular y toca **Ver en AR** para ponerlo sobre la mesa.

## Cómo usamos agentes

### Dentro del producto

Cada escena pasa por cuatro agentes que se ven en la línea de tiempo: **Planificador**,
**Buscador**, **Constructor** y **Revisor**.

| Qué | Cómo |
|---|---|
| Plan | Claude Sonnet 5.5 convierte la frase en un `SceneDoc`: qué piezas del catálogo lleva la escena y en qué celda va cada una. La salida se valida con `parseSceneDoc`, y si falla vuelve al modelo con los errores |
| Revisión | Un validador en código (`validateScene`) rechaza piezas encimadas, flotando, fuera de la cuadrícula, que tapan la entrada o que no existen en el catálogo. Claude Haiku 5.5 corrige lo que encontró, hasta 3 rondas. El rechazo y la corrección se ven en la línea de tiempo |
| Edición | Sonnet 5.5 recibe la escena y el mensaje y devuelve un parche que solo toca las piezas pedidas. El parche pasa por el mismo validador |
| Ensamble | El motor (`scene-core` y `scene-assembler`) calcula posiciones exactas y arma tres `.glb` por versión: web, AR y exportación |
| Catálogo | 97 modelos CC0 de Kenney, medidos y normalizados al importarlos. El agente solo puede usar piezas que existen |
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

_Pendiente: el panel está en construcción (tareas V-3 y V-4 del [tablero](docs/bitacora.md))._
Las acciones previstas para que otros agentes de Deska usen zene:

| Acción | Tipo | Qué hace |
|---|---|---|
| `create_scene` | escritura | Crea una escena a partir de una frase |
| `edit_scene` | escritura | Pide un cambio a una escena existente |
| `get_scene` | lectura | Devuelve el estado y los archivos de una escena |
| `get_screenshot` | lectura | Devuelve la captura de la versión actual |
| `get_share_link` | lectura | Devuelve el enlace público y el QR |

Integración con Deska: [ADR-0006](docs/adr/0006-integracion-deska.md).

## Arquitectura

```mermaid
flowchart LR
  user(["Docente, alumnos<br/>o agente de Deska"]) --> web["web<br/>Vite + React Three Fiber<br/>visor y AR con model-viewer"]
  web -->|crea, edita, consulta| api["api<br/>Fastify"]
  api -->|encola trabajos| pg[("Supabase<br/>Postgres y Storage")]
  worker["worker<br/>agentes + motor de escenas"] -->|toma trabajos, sube .glb,<br/>escribe la línea de tiempo| pg
  worker --> anthropic[("API de Anthropic<br/>Sonnet 5.5, Haiku 5.5")]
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
| Worker (agentes, cola de trabajos, importador del catálogo) | [`apps/worker`](apps/worker) |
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
| Pruebas unitarias | 155 en verde: scene-core 28, ui 47, scene-assembler 8, viewer 8, api 17, worker 41, web 6 |
| Seguridad de datos | 38 pruebas de RLS contra la base real: el público no puede escribir ni leer tablas privadas |
| Contraste | La prueba de `@zene/ui` mide texto (4.5:1) y bordes y foco (3:1) en los dos temas |
| Prueba completa en producción | Templo maya listo en 27 s con 59 piezas de Kenney, edición a la versión 2 en 11 s |
| Evals del agente | **5 de 5** en la primera corrida real (11 dic, 0.10 USD en total): los 3 pedidos de la demo (templo, castillo, museo), 1 trampa con piezas apiladas y 1 de alucinación (un acuario, que no está en el catálogo). En los 5, ninguna pieza inventada y ningún problema sin corregir. El Revisor rechazó y se corrigió en 4 de los 5 (la trampa, 2 veces). Cada escena tardó de 13 a 53 s y costó de 1 a 4 centavos de dólar ([`evals/`](evals/), historial en [`evals/historial.json`](evals/historial.json), se corren con `apps/worker/scripts/run-evals.ts`) |
| Gate completo | [docs/calidad.md](docs/calidad.md) |

## Limitaciones

- Las escenas se arman con piezas de un catálogo fijo de 97 modelos low-poly. Un lugar que necesita una pieza que no existe sale con la más cercana.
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

Problema elegido con una matriz ponderada ([problema](docs/problema.md)) y entrevistas
con usuarios ([entrevistas](docs/entrevistas.md)), alcance
congelado con el guion del video primero ([PRD](docs/prd.md)), requisitos con "Hecho
cuando" ([requisitos](docs/requisitos.md)), riesgos ([riesgos](docs/riesgos.md)) y
runbook ([runbook](docs/runbook.md)).
