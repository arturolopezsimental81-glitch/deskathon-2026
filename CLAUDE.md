# [[Nombre del proyecto]]

[[Una línea: qué es, para quién y qué problema resuelve.]] Proyecto del equipo
[[equipo]] para [[evento]].

Habla en el idioma de `CLAUDE.local.md` (personal, no se sube). Si no existe, en español
de México. Lo que ve el jurado (README, `docs/`, `entrega/`, textos de la app) va en
español. Antes de decir que algo está hecho, pruébalo.

## Regla del evento: todo el código se escribe aquí

"El código empieza en el Deskathon: no se vale llegar con código hecho." Este repo nació
el 10 de diciembre después de la 1:00 p.m. y no trae código del producto. Todo el código
(front, servidor, IA, panel de Deska, pruebas, CI, Dockerfile) se escribe durante el
evento, con los generadores oficiales (`npm create vite@latest`, Hono) y las referencias
del kit como guía de método. **Nunca copies archivos de código de la plantilla del kit
ni del repo `deskathon-2026-plantilla`.** Los comandos `npm run …` de abajo existen
cuando se crea `package.json`. Hasta entonces el hook de commit no corre nada.

## Al empezar

- Si existe `vault/` (el vault compartido del equipo, un repo privado aparte): haz `git pull`
  aquí y en `vault/`, y lee `vault/00_LEEME.md`, `vault/estado.md` y los diarios de hoy y de
  ayer en `vault/diario/`. Al terminar algo que importe, apunta 2 a 6 líneas en
  `vault/diario/<fecha>-<tu-nombre>.md`, poda `vault/estado.md` si cambió y haz commit y push
  del vault (`git -C vault ...`).
- Si no existe `vault/`: sigue `UNIRSE-AL-VAULT.md` antes de trabajar.
- El vault nunca guarda secretos. Las claves viven en `.env.local`.

## Comandos

| Comando | Qué hace |
|---|---|
| `npm run dev` | Front y servidor en local |
| `npm run revisar` | Tipos, lint y pruebas (lo corre el hook antes de cada commit) |
| `npm run build` | Build de producción (front y servidor) |
| `npm start` | Sirve el build de producción en `PORT` (3000) |
| `npm run test:e2e` | Playwright. Con `BASE_URL` prueba la URL pública |
| `npm run evals` | Evals del agente contra `BASE_URL/api/ia` |
| `node scripts/build-id.mjs` | La huella del código que debe publicarse |
| `npm run verificar-deploy -- <url>` | Confirma que la URL pública tiene esa huella |
| `npm run grabar-respaldo` | Guarda respuestas reales de la IA para cuando el proveedor falle |
| `node scripts/grabar-tomas.mjs` | Graba las tomas de `entrega/tomas.json` en 1920×1080 (con `BASE_URL`) |

## Dónde está cada cosa

- Problema y evidencia: `docs/problema.md`
- Alcance: `docs/prd.md`, `docs/requisitos.md`, `docs/riesgos.md`
- Decisiones: `docs/adr/` (índice en `docs/adr/README.md`). Las decisiones menores y el
  índice de trabajo están en `vault/decisiones.md`
- Estado del equipo, diario, candidatos y jurados simulados: `vault/` (privado, no se entrega)
- Arquitectura: `docs/arquitectura.md`
- Diseño: `DESIGN.md` y `src/estilos/tokens.css`
- Tablero y bitácora: `docs/bitacora.md`
- Bitácora de agentes: `docs/agentes/bitacora.md`
- Operación: `docs/runbook.md` · Calidad: `docs/calidad.md`
- IA del producto: `server/ia/` (proveedor, agente de ejemplo, prompts) y `evals/`
- Entrevistas con usuarios: `docs/entrevistas.md`

## Reglas de oro

1. Ningún secreto en el frontend. Las `VITE_*` son públicas.
2. Toda tabla con RLS y su prueba de acceso negado. Nunca se edita una migración aplicada.
3. La IA responde con contrato validado. Lo que no tiene fuente es `sin_datos`.
4. Un push no es producción: se verifica la huella en la URL pública.
5. Cada RF tiene su prueba con su ID en el nombre.
6. Lo que no sale en el guion del video no entra después del congelamiento de funciones.
7. La URL del jurado nunca corre con `IA_MODO=demo`.

## Cómo trabajan los agentes aquí

- Subagentes en `.claude/agents/`: `revisor`, `seguridad`, `qa-e2e`, `diseno`.
- Cada subagente recibe una tarea con su RF, los archivos que puede tocar y su "Hecho
  cuando". No hace commit: integra el líder técnico.
- **Toda intervención de un agente deja su fila en `docs/agentes/bitacora.md`.** El hook
  `bitacora-agentes.mjs` la crea al terminar cada subagente. Quien integra completa
  resultado, commit y revisor.
- El hook `.claude/hooks/antes-de-commit.mjs` bloquea el commit si `npm run revisar`
  falla.
- Escribe archivos con la herramienta de edición, no con heredoc ni reemplazos masivos
  (borran barras invertidas y rompen la codificación).
