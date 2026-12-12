# Zene

Una docente describe un lugar y un equipo de agentes lo arma en 3D, lo revisa y se lo
entrega con un enlace, un QR y realidad aumentada. Proyecto del equipo Claudepeteros Inc.
para el Deskathon 2026. Arquitectura en `docs/arquitectura.md`.

Habla en el idioma de `CLAUDE.local.md` (personal, no se sube). Si no existe, en español
de México. Lo que ve el jurado (README, `docs/`, `entrega/`, textos de la app) va en
español. Antes de decir que algo está hecho, pruébalo.

## Regla del evento: todo el código se escribe aquí

"El código empieza en el Deskathon: no se vale llegar con código hecho." Este repo nació
el 10 de diciembre después de la 1:00 p.m. y no trae código del producto. Todo el código
(front, servidor, IA, panel de Deska, pruebas, CI, Dockerfile) se escribe durante el
evento, con los generadores oficiales (`npm create vite@latest`) y las referencias
del kit como guía de método. **Nunca copies archivos de código de la plantilla del kit
ni del repo `deskathon-2026-plantilla`.**

## Al empezar

- Si existe `vault/` (el vault compartido del equipo, un repo privado aparte): haz `git pull`
  aquí y en `vault/`, y lee `vault/00_LEEME.md`, `vault/estado.md` y los diarios de hoy y de
  ayer en `vault/diario/`. Al terminar algo que importe, apunta 2 a 6 líneas en
  `vault/diario/<fecha>-<tu-nombre>.md`, poda `vault/estado.md` si cambió y haz commit y push
  del vault (`git -C vault ...`).
- Si no existe `vault/`: sigue `UNIRSE-AL-VAULT.md` antes de trabajar.
- El vault nunca guarda secretos. Las claves viven en `.env.local`.

## Comandos

Monorepo con pnpm (`apps/` y `packages/`). Node 22 o más nuevo.

| Comando | Qué hace |
|---|---|
| `pnpm install` | Instala todo el monorepo |
| `pnpm dev` | Web (Vite) y API (Fastify) en local |
| `pnpm revisar` | Tipos, lint y pruebas de todos los paquetes (el hook lo corre antes de cada commit) |
| `pnpm build` | Build de producción |
| `pnpm --filter @zene/api test` | Pruebas de un solo paquete |
| `node scripts/build-id.mjs` | La huella del código que debe publicarse |
| `pnpm verificar-deploy` | Confirma que `zene.pluver.com` y `api-zene.pluver.com` tienen esa huella |

Paquetes: `packages/scene-core` (contrato `SceneDoc`, validador, transformaciones y
parche, seguro para el panel de Deska), `packages/scene-assembler` (los tres .glb con
glTF-Transform), `apps/api` (Fastify), `apps/web` (Vite y React) y `apps/worker` (agentes:
planeador, corrector, edición y `runCreateScene`, más el ciclo de jobs
`runJob` con su `Dockerfile`, y el job `meshy_asset`), `apps/cli` (CLI `@rekdev/zene` en npm),
`apps/deska-panel` (panel `zene-scenes`), `packages/host`, `packages/viewer` y `packages/ui`.
No hay `renderer`: las capturas las toma el editor web (D-5). Cada app tiene
su `Dockerfile` con la raíz del repo como contexto de build.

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
8. El código va en inglés: nombres, comentarios, mensajes internos y nombres de pruebas
   (con el ID del RF al inicio). Lo que ven el usuario y el jurado sigue en español:
   textos de la app, README, `docs/` y `entrega/`. El agente del producto contesta en el
   idioma en que le escriben, español o inglés.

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
