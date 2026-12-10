# Gate de calidad

Corrido el [[fecha y hora]] sobre el BUILD_ID [[...]].

| # | Punto | Resultado | Evidencia |
|---|---|---|---|
| 1 | Tipos, lint, pruebas (`npm run revisar`) | [[✓/✗]] | [[N pruebas, 0 fallos]] |
| 2 | Build de producción | [[✓/✗]] | |
| 3 | CI en verde | [[✓/✗]] | [[enlace a la corrida]] |
| 4 | URL viva con el BUILD_ID esperado | [[✓/✗]] | [[salida de verificar-deploy]] |
| 5 | Smoke e2e contra la URL | [[✓/✗]] | |
| 6 | Evals del agente | [[✓/✗]] | [[aciertos/total por grupo]] |
| 7 | Sin secretos en árbol e historial | [[✓/✗]] | |
| 8 | Ninguna `VITE_*` con clave privada | [[✓/✗]] | |
| 9 | RLS en toda tabla | [[✓/✗]] | |
| 10 | Revisión de código (CRÍTICO y ALTO cerrados) | [[✓/✗]] | [[hallazgos y arreglos]] |
| 11 | Revisión de seguridad (CRÍTICO y ALTO cerrados) | [[✓/✗]] | |
| 12 | Accesibilidad básica | [[✓/✗]] | |
| 12b | Jerarquía y contra el look de IA | [[✓/✗]] | |
| 13 | README seguido desde cero por alguien que no construyó | [[✓/✗]] | |
| 14 | Video dentro del tiempo máximo | [[✓/✗]] | [[segundos según ffprobe]] |

## Definición de hecho por requisito

| RF | Prueba | Pasa | En la URL | Eval | Bitácora |
|---|---|---|---|---|---|
| RF-01 | [[...]] | [[✓/✗]] | [[✓/✗]] | [[✓/✗/no aplica]] | [[✓/✗]] |
