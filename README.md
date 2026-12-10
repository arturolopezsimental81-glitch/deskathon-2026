# [[Nombre del proyecto]]

[[Una línea: qué hace y para quién.]]

**Pruébalo**: [[URL pública]] (modo demo, sin cuenta) · **Video**: [[enlace]] ·
**Equipo**: [[nombres]]

## El problema

[[Usuario concreto y su dolor, en 3 líneas, con la evidencia citada.]]

> [[Dato o testimonio]] ([[fuente con enlace]], [[fecha]])

## Pruébalo en 1 minuto

1. Abre [[URL]].
2. [[Lo que hay que escribir o tocar, con un ejemplo listo para copiar]].
3. Vas a ver [[el resultado]] y, abajo, [[cómo lo pensó el agente]].

## Instalar en Deska

[[Quita esta sección si el evento no da puntos por Deska.]]

El producto también funciona como community panel de Deska, y otros agentes de Deska
pueden usar sus acciones.

1. Clona este repo o descarga la carpeta `panel/`.
2. En Deska: *Marketplace › Yours › My panels › Create a panel › Load a folder*, y elige
   `panel/app`. Ese panel pide y muestra el resultado usando [[URL]].
3. Repite con `panel/acciones` y permite su MCP cuando Deska lo pregunte.
4. En una tarea de Deska, pide a un agente: "[[ejemplo de pedido que usa
   guardar_resultado o leer_resultados]]".

| Acción | Tipo | Qué hace |
|---|---|---|
| `guardar_resultado` | escritura | [[Guarda un resultado terminado en la bandeja del panel]] |
| `leer_resultados` | lectura | [[Devuelve los últimos resultados guardados]] |

## Cómo usamos agentes

### Dentro del producto

| Qué | Cómo |
|---|---|
| Patrón | [[p. ej. dos IAs con compuerta: una investiga con herramientas, el código descarta lo que no trae fuente, otra redacta]] |
| Contrato | [[JSON validado con zod, fuente obligatoria por dato, `sin_datos` en lugar de inventar]] |
| Evals | [[N casos en 3 grupos (normal, trampa, alucinación). De X/N en la primera versión a Y/N hoy]] ([`evals/`](evals/), historial en [`evals/historial.json`](evals/historial.json)) |
| Traza visible | En la app, "Cómo lo pensó" muestra cada paso del agente y lo que la compuerta descartó |
| Confiabilidad | [[tope de tokens, timeout, reintento, modo demo, rate limit]] |
| Decisión | [ADR-0002](docs/adr/0002-agentes-en-el-producto.md) |

### Para construirlo

| Qué | Cómo |
|---|---|
| Subagentes | [[revisor, seguridad, qa-e2e, diseño, y subagentes por superficie en paralelo]] ([`.claude/agents/`](.claude/agents/)) |
| Intervenciones | [[N intervenciones, N de M commits]] ([bitácora de agentes](docs/agentes/bitacora.md)) |
| Guardas | Hook que bloquea el commit si fallan tipos, lint o pruebas · CI en cada push |
| Historial | Los commits hechos con agentes llevan su atribución (`Co-Authored-By`) |

## Arquitectura

[[Diagrama de contenedores (Mermaid) o enlace a `docs/arquitectura.md`.]]

Decisiones: [ADRs](docs/adr/README.md).

## Correrlo en local

```bash
npm ci && npm run dev
```

Sin clave la IA responde en modo demo (textos fijos, solo para desarrollar). Para la IA
real, copia `.env.example` a `.env.local` y pon `IA_API_KEY`.

## Calidad

| Qué | Resultado |
|---|---|
| Pruebas unitarias | [[N, todas en verde]] |
| e2e (una por requisito) | [[N]] |
| Evals del agente | [[Y/N]] |
| CI | [[badge o enlace]] |
| Gate completo | [docs/calidad.md](docs/calidad.md) |

## Limitaciones

[[Lo que no hace y lo que es ilustrativo, dicho con honestidad. El jurado lo agradece más
que descubrirlo solo.]]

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
