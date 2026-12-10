# Instrucciones para agentes de código

Este archivo es para cualquier agente de código (Claude Code, Codex, Cursor u otro). La
versión completa está en `CLAUDE.md`. Lo esencial:

- Stack: React + Vite + TypeScript, servidor Hono en `server/`, Supabase opcional.
- Antes de terminar una tarea: `npm run revisar` en verde.
- No toques archivos fuera de los que te asignaron.
- No hagas commit ni despliegues: lo hace el líder técnico.
- Nada de secretos en `src/` ni en variables `VITE_*`.
- Cada tabla nueva con RLS y su prueba de acceso negado.
- La IA del producto vive en `server/ia/`. Sus prompts están versionados y cada cambio
  corre `npm run evals`.
- Registra lo que hiciste en `docs/agentes/bitacora.md`: hora, agente, tarea, resultado,
  commit (lo pone quien integra) y quién revisó.
