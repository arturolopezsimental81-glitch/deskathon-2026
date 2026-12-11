# Pruebas de hoy para Deska y AR

Dos pruebas que no se pueden automatizar: necesitan la app de Deska y un Android.
Apunta el resultado en `docs/adr/0006-integracion-deska.md` (tabla "Resultados de las pruebas").

## 1. Cubo con WebGL en un panel de Deska

```bash
pnpm install
pnpm --filter @zene/panel-pruebas build:cubo
```

Salen dos carpetas: `panel-pruebas/cubo/dist/cubo-sdk6` y `cubo-sdk8`.

1. En Deska: Marketplace › Yours › My panels › Create a panel › Load a folder. Carga `cubo-sdk6`.
2. **Visible**: el cubo gira y el texto de abajo dice `webgl=true` con un `pixel=` distinto de `0,0,0,0`. Apunta el `ready=` en ms.
3. **Página oculta**: con el panel cerrado, en "Try an action" corre `probe_webgl`. Debe responder `webgl: true` y `place: "connector"`. Si dice `webgl: false`, copia el texto de `renderer` (trae el error).
4. Repite con `cubo-sdk8`. Si Deska rechaza `sdk: 6` o `sdk: 8`, copia el mensaje literal.

## 2. `<model-viewer>` con un .glb en AR (Android, HTTPS)

```bash
pnpm --filter @zene/panel-pruebas build:ar
pnpm --filter @zene/panel-pruebas serve:ar   # http://localhost:8099
```

La AR de Android pide HTTPS. El servidor local solo sirve los archivos, así que hace falta
un túnel o un host con HTTPS. Publicar la página en un túnel público es decisión de quien
la corra: la carpeta `panel-pruebas/ar/dist/` solo tiene una caja de prueba.

En el Android, abre la URL HTTPS. La página escribe sola: `HTTPS: true`, `modelo cargado ✓`
y `canActivateAR: true`. Toca "Poner en mi mesa" y confirma que la caja de 30 cm aparece
sobre la mesa. Apunta el modelo del teléfono, la versión de Android y el navegador.
