# ADR-0004 · ¿Dónde y cómo se despliega y verifica Zene?

- **Estado**: aceptado por el equipo el 2026-12-10 (opción B). Revisado a las 6:45 p.m. con la arquitectura de Notion de las 6:33
- **Fecha**: 2026-12-10 18:35
- **Alcance**: Dockerfiles, EasyPanel, DNS, verificación de cada deploy

## Contexto

Zene necesita un servicio que corra minutos con Chromium (el worker), una API pública y
una web estática con HTTPS (la realidad aumentada lo exige). El VPS disponible tiene 2
núcleos, 7.8 GB de RAM con 3.7 GB libres y sin swap, y ya corre 21 contenedores de otro
proyecto. El primer deploy es el jueves a las 10:00 p.m. y no se despliega desde el
sábado a las 11:30 a.m.

## Opciones consideradas

### A · Todo en Vercel
- A favor: deploy en un comando y HTTPS solo.
- En contra: las funciones tienen límite de tiempo y no hay dónde correr Chromium por
  minutos ni un worker que espere trabajos.
- **Por qué se rechazó**: el worker no cabe. Vercel queda solo como respaldo de la web.

### B · EasyPanel en el VPS con cuatro servicios y límites de memoria
- `web`: nginx con el build de Vite, HTTPS del proxy de EasyPanel, límite de 64 MB.
- `api`: Node 22 con Fastify, límite de 256 MB.
- `worker`: Node 22 con el harness y el motor, sin dominio, límite de 512 MB y **un
  trabajo a la vez**.
- `renderer`: imagen de Playwright (Chromium) con `POST /shot`, sin dominio, límite de
  1.5 GB.
- `import-assets`: se corre una vez a mano para subir el catálogo.
- A favor: sin costo extra, Docker igual que en desarrollo, y el worker sin límite de
  tiempo.
- En contra: comparte VPS con otro proyecto. Sin límites, Zene podría dejarlo sin memoria.

### C · Un VPS o un servicio nuevo (Fly, Render)
- A favor: aislado del todo.
- En contra: cuentas nuevas, costo y tiempo de configuración el mismo día.
- **Por qué se rechazó**: con límites de memoria, el VPS actual alcanza.

### D · Correr el worker en una laptop del equipo
- **Por qué se rechazó**: el jurado prueba cuando quiere. La laptop no estará prendida.

## Decisión

Opción B, con Vercel como respaldo solo de `web`. Dominios por confirmar: Notion dice
`hackaton.pluver.com` y `api.hackaton.pluver.com`, y Arturo dijo `zene.pluver.com` y
`api-zene.pluver.com`. Los registros A van en Hostinger hacia el VPS (72.62.167.190).

**Verificación**: cada build lleva la huella del código (`BUILD_ID`), que la web muestra
y `GET /api/salud` devuelve junto con el estado de Supabase y de la IA. Un deploy cuenta
como hecho solo si `npm run verificar-deploy -- <url de la web>` da ✓. Uno
verificado por bloque, y el último antes del sábado a las 11:30 a.m.

## Consecuencias

- (+) Sin costo de infraestructura y el mismo Docker en local y en el VPS.
- (+) Los límites de memoria protegen los servicios que ya corren en el VPS.
- (−) Un trabajo a la vez: si dos personas piden escenas, la segunda espera. Las escenas
  de la demo se generan antes y quedan en caché.
- (−) Vigilar la RAM del VPS durante el jurado. Chromium ya va aparte en `renderer`, así
  que si falta memoria se apaga primero ese servicio y las escenas salen sin captura nueva.

## Evidencia frente a supuestos

| Afirmación | ¿Evidencia o supuesto? | Fuente o cómo se comprobará |
|---|---|---|
| El VPS tiene 3.7 GB de RAM disponibles y 2 núcleos | Evidencia | `free -h` y `nproc` por SSH, 10 dic 18:15 |
| Chromium con SwiftShader captura una escena en menos de 30 s con 1.5 GB | Supuesto | Medir en el primer deploy |
| La realidad aumentada pide HTTPS | Evidencia | Documentación de `<model-viewer>` y de Scene Viewer |

## Pendientes

- Confirmar los dominios y crear los registros A en Hostinger.
- Tokens de EasyPanel y Vercel en `.env.local` del kit para desplegar desde aquí.
