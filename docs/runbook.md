# Runbook

## URLs

| Qué | URL |
|---|---|
| Principal (EasyPanel) | [[https://...]] |
| Respaldo (Vercel) | [[https://...]] |
| Salud | `<url>/api/health` |

## Desplegar

1. `npm run revisar` y `npm run build` en verde, árbol limpio, `git push`.
2. `node scripts/build-id.mjs` dice la huella que debe publicarse. Nadie la escribe: el
   build la calcula de los archivos fuente.
3. **EasyPanel**: dar "Implementar" en el servicio (si no arrancó solo con el push).
   Esperar a que el contenedor quede sano.
4. **Vercel**: `npx vercel --prod` (o el deploy automático del push si está conectado a
   GitHub).
5. Verificar las dos:
   `npm run verificar-deploy -- <url>` y `BASE_URL=<url> npx playwright test`.
6. Anotar en `docs/bitacora.md` la hora y la huella.

## Variables que importan en producción

| Variable | Valor en la URL del jurado |
|---|---|
| `IA_MODO` | `auto` o `real`, con `IA_API_KEY`. Nunca `demo` |
| `VITE_ENTRADA_LIBRE` | `true` (argumento de build) |
| `CONFIAR_PROXY` | `ultimo` en EasyPanel y Vercel, `cloudflare` si hay Cloudflare delante |
| `IA_TOPE_DIARIO_TOKENS` | [[tope acordado en el ADR-0002]] |
| `MESHY_ACTIVO` | `true` para que el worker pida la pieza que falta. Para apagar Meshy: `false` y reiniciar el worker. Las escenas siguen como antes y la pieza sale de catálogo |
| `MESHY_API_KEY` | La clave dedicada a Zene, solo en el servicio del worker |
| `MESHY_TOPE_CREDITOS_DIA` | `300` en producción (60 piezas en 24 h). Vacío vale 30. Al llegar, la pieza se queda como caja y la línea de tiempo lo dice |

## Antes del congelamiento de código

- `npm run grabar-respaldo` con la clave real: guarda respuestas reales de los casos de los
  evals en `evals/respaldo-grabado.json`. Commit y deploy. `/api/health` debe mostrar
  `respaldoGrabado` mayor que 0.
- El respaldo cubre `/api/ia`. El agente de `/api/agente` no tiene respaldo: si el
  proveedor falla, responde con un error amable. Si el agente es lo que sale en el video,
  graba también una toma de respaldo del video con la IA real funcionando.
- Después de `grabar-respaldo` hay que volver a construir y desplegar: el archivo va
  dentro del build del servidor.

## Regresar a la versión anterior

- **EasyPanel**: volver a desplegar el commit anterior y verificar que la huella sea la
  de ese commit (`git checkout <commit> && node scripts/build-id.mjs`).
- **Vercel**: `npx vercel rollback` o promover el despliegue anterior desde el panel.

## Ventana sin deploys

Del congelamiento `sin-deploys` hasta que termina la revisión del jurado no se despliega
nada. Un monitor externo hace ping a `/api/health` cada 5 minutos.

## Si algo sale mal

| Qué pasa | Qué hacer |
|---|---|
| La URL principal no responde | Cambiar en el README la URL al respaldo de Vercel y avisar al equipo |
| La IA falla o se acabaron los créditos | La app usa sola el respaldo grabado. No hay proveedor alterno: el equipo decidió usar solo la API oficial de Anthropic (10 dic) |
| Supabase no responde | Quitar `VITE_SUPABASE_*` y reconstruir: la app pasa a datos semilla |
| Una función nueva rompe la demo | Apagar su bandera en `src/config.ts` y redesplegar |
| [[propio del proyecto]] | [[...]] |
