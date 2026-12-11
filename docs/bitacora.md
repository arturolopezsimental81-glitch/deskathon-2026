# Tablero y bitácora

## Tablero

| Tarea | RF | Dueño (persona o agente) | Estado | Hecho cuando |
|---|---|---|---|---|
| M-1 · Transformaciones exactas desde celdas y huellas | RF-CORE-02, RF-01 | René (Motor) | hecho | `computeTransforms(doc, footprints)` da posición en metros, giro en radianes y escala de cada objeto, con pruebas de giro a 90 grados y de objeto apilado. `pnpm revisar` en verde |
| A-1 · Planeador: pedido a `SceneDoc` validado | RF-AG-01, RF-AG-07, RNF-AG-02, RNF-AG-04, RF-01 | René (Agente) | hecho (2 corridas reales: español 1.4 centavos, inglés 0.7 centavos) | `apps/worker` llama a Sonnet 5.5 con `@anthropic-ai/sdk`. La salida pasa por `parseSceneDoc`, y si falla regresa al modelo con los errores. El agente contesta en el idioma en que le escriben (español o inglés). Prueba con el cliente simulado |
| A-2 · Ciclo del validador, hasta 3 rondas | RF-AG-03, RF-02 | René (Agente) | hecho (con cliente simulado; falta una corrida real con clave) | Haiku 5.5 recibe los problemas de `validateScene` y corrige. Prueba con escena trampa: rechazado y después corregido en 2 rondas o menos |
| A-3 · Herramientas del modelo y prompts versionados | RF-AG-02, RNF-AG-03 | René (Agente) | pendiente | `search_catalog`, `propose_layout` y `validate` existen como herramientas. El resumen del catálogo va en un bloque de sistema en caché. Los prompts viven en archivos con versión |
| A-4 · Línea de tiempo, costo y topes | RF-AG-05, RF-AG-06, RNF-AG-01 | René (Agente) | en parte: el worker ya escribe `job_events` y `llm_calls` y corta a 0.25 USD; falta el tope de 8 turnos y que los eventos salgan en vivo | Cada paso escribe en `job_events` con su agente. Cada llamada escribe tokens y dólares en `llm_calls`. El harness corta a 0.25 USD o a 8 turnos, con prueba |
| A-5 · Evals del agente | RF-AG-01, RF-02 | René (Agente) | pendiente | `evals/casos.json` con los 3 pedidos de la demo, 1 trampa y 1 de alucinación. La corrida guarda el resultado en `evals/historial.json` |
| M-2 · Parche de edición en `scene-core` | RF-08, RF-AG-04 | René (Motor) | hecho | `applyPatch(doc, patch)` cambia solo los objetos pedidos y sube `version`. Prueba: "mueve el altar al centro" deja los demás objetos iguales |
| A-6 · `edit_scene` en el harness | RF-AG-04, RF-08 | René (Agente) | hecho (1 corrida real: 0.0088 USD) | Sonnet recibe el `SceneDoc` y el mensaje y devuelve un parche, que pasa por el validador. Prueba con el cliente simulado |
| M-3 · `scene-assembler`: tres .glb por versión | RF-ASM-01, RF-ASM-03, RNF-ASM-01, RNF-VIS-03 | René (Motor) | hecho (probado con cajas; falta con los .glb reales de Kenney) | Con glTF-Transform salen `web.glb` (piso y muros), `ar.glb` (sin piso, escala de mesa) y `export.glb`, sin compresión, en la ruta `scenes/{id}/v{n}/`. Prueba que abre cada .glb y cuenta los nodos |
| M-4 · Export limpio para Godot y Blender | RF-ASM-02 | René (Motor) | pendiente | `export.glb` lleva nombres, jerarquía y mallas `-col`. Se revisa abriéndolo en Blender una vez |
| M-5 · Estructuras generadas por código | RF-06 | René (Motor) | pendiente (Should) | Pirámide escalonada, muros y plaza salen de parámetros. Prueba del número de escalones, la altura y la base |
| A-7 · Revisión visual con capturas, hasta 2 rondas | RF-AG-03 | René (Agente) | pendiente (depende del renderer) | Sonnet ve la captura general y la de primera persona, y pide ajustes que quedan en la línea de tiempo |
| W-1 · Ciclo de jobs del worker y `Dockerfile` | RF-WRK-01, RF-WRK-03, RNF-WRK-01, RNF-WRK-02 | René (Agente) | hecho (9 pruebas; `claim_job` aplicada; 1 corrida real contra Supabase: escena `ready` en 10.9 s, 0.0087 USD, 3 .glb públicos con HTTP 200). Falta el servicio en EasyPanel | El worker toma 1 job a la vez con `claim_job` (`FOR UPDATE SKIP LOCKED`), corre `create_scene`, `edit_scene` o `rebuild`, sube los tres .glb a `scenes/{id}/v{n}/`, guarda la versión, los mensajes, `job_events` y `llm_calls`, y deja la escena `ready`. Reintenta 2 veces y después deja la escena `failed` con un evento `error` |

## Despliegues

| Hora | BUILD_ID | Dónde | Verificado |
|---|---|---|---|

## Bitácora por bloque

### [[Bloque 1 · jue 15:00 a 18:00]]
- **Hecho**: [[...]]
- **Decisiones**: [[...]] (si es importante, va a un ADR)
- **Problemas**: [[...]]
- **Siguiente**: [[...]]
