# Panel de zene para Deska (`zene-scenes`)

El panel muestra las escenas de zene dentro de Deska y le da a cualquier agente de Deska cinco
acciones: `create_scene`, `edit_scene`, `get_scene`, `get_screenshot` y `get_share_link`
(ADR-0006). No tiene red: los 97 modelos van dentro del paquete.

## Armar la carpeta que se carga en Deska

```bash
# Solo si cambió el catálogo (lee la tabla y el bucket públicos con la clave pública):
cd apps/deska-panel
node --env-file=../../.env.local --experimental-strip-types scripts/bundle-assets.ts

# Siempre:
pnpm --filter @zene/deska-panel build
```

Sale `apps/deska-panel/dist/` (unos 5 MB: html, js, css, `panel.json` y `screenshots/`). Esa es la carpeta.

## Prueba en Deska, paso a paso

1. **Marketplace › Yours › My panels › Create a panel › Load a folder** y elige
   `apps/deska-panel/dist`. Debe aparecer «Zene · Mis escenas». Si Deska lo rechaza, copia el
   mensaje tal cual.
2. Abre el panel. Sin escenas muestra su estado vacío.
3. En **Try an action**, corre las acciones en este orden y anota lo que pasa:

| # | Acción | Entrada | Qué debe pasar |
|---|---|---|---|
| 1 | `create_scene` | el contenido de `prueba/create_scene.json` | Responde `{ ok, revision }`. El panel muestra el templo de 4 niveles con piezas de Kenney, no cajas |
| 2 | `get_scene` | `{}` (la última) | Devuelve título, pedido, 37 objetos y `issues` vacío |
| 3 | `get_screenshot` | `{ "view": "overview" }`, luego `"first_person"` y `"top"` | Devuelve una imagen de cada vista. Pruébalo también con el panel cerrado |
| 4 | `get_share_link` | `{}` | Devuelve `https://zene.pluver.com/s/pffxi2w8` y el QR |
| 5 | `edit_scene` | el contenido de `prueba/edit_scene.json` | Versión 2 con una palmera menos (36 objetos) |

4. **Con un agente**: en una tarea de Deska, con un agente que tenga terminal (Claude Code),
   pídele algo como «Con zene, crea una escena de una plaza con bancos al centro». El agente pide
   la escena él mismo con la CLI, publicada en npm (`npx -y @rekdev/zene create "<lugar>" --json`),
   la guarda con `create_scene`, la mira con `get_screenshot` y entrega el enlace con
   `get_share_link`. Eso es lo que sale en el video (1:36 a 1:50). Ahí se ve `node …/zene.mjs`:
   es la misma CLI, corrida desde el build local en vez de npm. La herramienta fallida de 1:44
   es el primer `create_scene` con el id `zene-scenes`: cargado con Load a folder, el panel tiene
   un id `dev-…`. El agente lo sacó de `panels_connected` y repitió la llamada.
   **Plan B**, si el agente no tiene terminal: pídele «Usa el panel de zene: guarda esta escena
   con create_scene y dame su enlace con get_share_link», y pégale el JSON de la prueba 1.
5. Apunta los resultados en la tabla «Resultados de las pruebas» de
   `docs/adr/0006-integracion-deska.md` (fecha, versión de Deska y sistema).

Los JSON de prueba salen de la escena real `pffxi2w8` («Templo maya con pirámide escalonada»).
