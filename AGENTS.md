# Instrucciones para agentes de código

Este archivo es para cualquier agente de código (Claude Code, Codex, Cursor u otro). La
versión completa está en `CLAUDE.md`. Lo esencial:

- Stack: monorepo pnpm en Node 22 y TypeScript. `apps/web` (Vite y React), `apps/api`
  (Fastify), `packages/scene-core` (contrato y validador). Arquitectura en `docs/arquitectura.md`.
- Los paquetes `scene-core`, `viewer` y `host` corren dentro del panel de Deska: sin APIs
  de Node, sin `fetch`, sin `eval` y sin `localStorage`. El lint lo vigila.
- Antes de terminar una tarea: `pnpm revisar` en verde.
- No toques archivos fuera de los que te asignaron.
- No hagas commit ni despliegues: lo hace el líder técnico.
- Nada de secretos en `src/` ni en variables `VITE_*`.
- Cada tabla nueva con RLS y su prueba de acceso negado.
- La IA del producto vivirá en `apps/worker` (harness de agentes). Sus prompts están versionados y cada cambio
  corre `npm run evals`.
- Registra lo que hiciste en `docs/agentes/bitacora.md`: hora, agente, tarea, resultado,
  commit (lo pone quien integra) y quién revisó.
