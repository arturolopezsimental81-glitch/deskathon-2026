# Bitácora de agentes

Cada intervención de un agente de IA en la construcción de este proyecto, escrita en el
momento. Es la evidencia de cómo usamos agentes para construir. Lo que hacen los agentes
dentro del producto está en `docs/adr/0002-agentes-en-el-producto.md` y en `evals/`.

| Hora | Agente | Tarea | Resultado | Commit | Revisó |
|---|---|---|---|---|---|
| [[jue 19:40]] | [[subagente front en worktree]] | [[RF-01 formulario]] | [[✓ prueba e2e verde]] | [[a1b2c3d]] | [[persona]] |
| jue 13:13 | web-fetch | Releer criterios y temática Deskathon | terminó, falta revisar |  |  |
| jue 19:35 | Claude Code (sesión de René) | M-1 transformaciones exactas en `scene-core` (RF-CORE-02) | ✓ 7 pruebas nuevas, `pnpm revisar` en verde | 281d9ce | René |
| jue 19:50 | Claude Code (sesión de René) | A-1 planeador en `apps/worker` (RF-AG-01, RF-AG-07, RNF-AG-02, RNF-AG-03) | ✓ 8 pruebas con cliente simulado, `pnpm revisar` en verde. Sin corrida real todavía | ver git log | René |
| jue 19:56 | Claude Code (sesión de René) | A-2 ciclo del validador con Haiku 5.5 en `apps/worker` (RF-AG-03, RF-02) | ✓ 5 pruebas con cliente simulado, `pnpm revisar` en verde. Sin corrida real todavía | ver git log | René |
| jue 20:02 | Claude Code (sesión de René) | Primera corrida real del planeador y el corrector (`scripts/try-plan.ts`, catálogo de prueba) | ✓ español: 22 objetos, 0 problemas, 0.0142 USD, 7 s. ✓ inglés: 14 objetos, respuesta en inglés, 0.0066 USD, 10.8 s. El validador no rechazó nada en ninguna de las dos | ver git log | René |
| jue 20:03 | Claude Code (sesión de René) | M-2 `applyPatch` en `scene-core` (RF-08) | ✓ 8 pruebas, `pnpm revisar` en verde | ver git log | René |
| jue 20:07 | Claude Code (sesión de René) | `runCreateScene` en `apps/worker`: planeador, validador, corrector y transformaciones en una función, con costo y tope de 0.25 USD (RF-01, RF-02, RF-AG-06, RNF-AG-01) | ✓ 4 pruebas, `pnpm revisar` en verde | ver git log | René |
| jue 20:09 | Claude Code (sesión de René) | A-6 `editScene` en `apps/worker` (RF-AG-04, RF-08) | ✓ 6 pruebas. Corrida real: "mueve el altar al centro de la plaza y agrega dos palmeras junto a la entrada" cambió 1 objeto, agregó 2 y dejó 25 de 26 iguales, versión 1 a 2, 0.0088 USD, 10 s | ver git log | René |
| jue 20:16 | Claude Code (sesión de René) | M-3 `packages/scene-assembler`: web, AR y export con glTF-Transform (RF-ASM-01, RF-ASM-03, RNF-VIS-03) | ✓ 7 pruebas con assets de cajas, `pnpm revisar` en verde. Sin probar con los .glb de Kenney | ver git log | René |
| jue 21:53 | Claude Code (sesión de René) | W-1 ciclo de jobs del worker: migración `claim_job`, `runJob`, reintentos, `supabase-store` y `Dockerfile` (RF-WRK-01, RF-WRK-03, RNF-WRK-01, RNF-WRK-02) | ✓ 8 pruebas con la base en memoria, `pnpm revisar` en verde, el arranque sin variables falla con mensaje claro. Sin construir la imagen (no hay Docker en esta PC) ni correr contra Supabase | ver git log | René |
| jue 22:40 | Claude Code (sesión de René) | Revisión de Supabase por MCP, `claim_job` aplicada y primera corrida real del worker (`scripts/try-job.ts`) | ✓ escena `ready` en 10.9 s, 19 objetos, 0.0087 USD, mensajes, línea de tiempo y `llm_calls` guardados, 3 .glb con HTTP 200. Hallazgo: la ruta repetía `scenes/scenes/`; corregido con prueba | ver git log | René |
| vie 22:57 | seguridad | Revisión de secretos antes de hacer público el repo: árbol, 124 commits publicables y 155 en todos los objetos de git | ✓ LIMPIO: ninguna clave de Anthropic, service_role, Meshy ni token. BAJO: `.gitignore` no cubría `.env.*` (corregido) y al publicar se ven los correos de autor (decide el equipo) | 71e093e | René |
| vie 22:59 | general-purpose | Jurado simulado 2, juez de Agentes (independiente) | 62/100: el código muestra que Buscador y Revisor son código y que v2 está apagado | — (vault/jurado-2.md) | René |
| vie 22:59 | general-purpose | Jurado simulado 2, juez de Consumidor (Playwright en escritorio y celular, escena `15744c68`) | 58/100: jerga en pantalla, espera sin avance y ninguna docente real | — (vault/jurado-2.md) | René |
| vie 22:59 | general-purpose | Jurado simulado 2, juez de Video y descripción (sobre guion) | 60/100: `entrega/descripcion.md` y `README-jurado.md` siguen siendo plantilla | — (vault/jurado-2.md) | René |
| vie 22:59 | general-purpose | Jurado simulado 2, juez de Originalidad | 60/100: Holodeck y SceneCraft ya publicaron el método; ADR-0005 sin estado del arte | — (vault/jurado-2.md) | René |
| vie 22:59 | general-purpose | Jurado simulado 2, juez de Punta a punta (escena `t43p5cxq` con rechazo y corrección reales) | 72/100: CI en verde, pero `verificar-deploy` falla por la huella | — (vault/jurado-2.md) | René |
| vie 22:59 | general-purpose | Jurado simulado 2, juez del extra de Deska | 7.5/10 (panel 5, acciones 2.5): faltan las 5 acciones probadas dentro de Deska y el video. Pidió corregir `LEEME.md` | 5e62527 | René |
| vie 23:48 | general-purpose | Juez 2 diseñador UI/UX | terminó, falta revisar |  |  |
| sáb 00:30 | Claude Code (sesión de René) | Arreglo 2 del jurado 3: el avance de la CLI firma el build como «Constructor» y sale todo en español (RF-05) | ✓ 3 pruebas nuevas en `progress.test.ts`, `pnpm revisar` en verde | ver git log | René |

## Resumen (se llena al cerrar)

| Métrica | Valor |
|---|---|
| Intervenciones de agentes | [[N]] |
| Commits con participación de agentes | [[N de M]] |
| Hallazgos de revisión cerrados (CRÍTICO / ALTO) | [[N / N]] |
| Evals: primera corrida contra la última | [[aciertos/total]] contra [[aciertos/total]] |
