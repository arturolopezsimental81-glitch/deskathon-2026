# Unirse al vault del equipo

Instrucciones para el agente de Claude Code de cada integrante. La persona solo escribe:
**"lee UNIRSE-AL-VAULT.md y hazlo"**.

El vault es un repo **privado aparte** con el contexto compartido del equipo: nota de
estado, diario, decisiones menores, candidatos de problema y jurados simulados. Se clona
dentro de este repo en `vault/`, que este repo ignora (`.gitignore`), así que el jurado
nunca lo ve. Los ADRs siguen en `docs/adr/`. El vault solo los indexa.

## Datos del equipo

| Qué | Valor |
|---|---|
| Repo del equipo | `arturolopezsimental81-glitch/deskathon-2026` |
| Vault | `arturolopezsimental81-glitch/deskathon-2026-vault` |
| Kit de hackatón | `arturolopezsimental81-glitch/kit-hackaton` |

## Instrucciones para el agente

Hazlo en orden. Narra cada paso en una línea con ✓ o ✗ y el comando que lo demuestra. Si
un paso falla, detente, di qué falta y cómo se arregla. No sigas adivinando. Nunca pidas
ni escribas claves en el chat ni en el vault.

1. **Herramientas.** `git --version`, `gh auth status` y `node -v` (22 o más). Si `gh` no
   tiene sesión, pide a la persona que corra `gh auth login` en su terminal y espera.
2. **Acceso.** `gh repo view <vault> --json name`. Si responde que no existe o no hay
   permiso, detente y di: "Pide al líder que te invite a los tres repos con tu usuario de
   GitHub (Settings › Collaborators) y acepta la invitación en github.com/notifications".
3. **Repo del equipo.** Si la carpeta actual no es el repo del equipo
   (`git rev-parse --show-toplevel` y `git remote get-url origin`), pregunta dónde
   clonarlo y clónalo con `gh repo clone <repo del equipo> <carpeta>`. La carpeta **nunca**
   va dentro de OneDrive, Dropbox ni Google Drive. Si git se queja de "dubious ownership",
   pide su «sí» y corre `git config --global --add safe.directory <carpeta>`.
4. **Clonar el vault.** Desde la raíz del repo del equipo: `gh repo clone <vault> vault`.
   Si `vault/` ya existe y es un repo git, solo `git -C vault pull`.
5. **Que no se suba.** `git check-ignore vault` debe imprimir `vault`. Si no imprime nada,
   agrega la línea `vault/` al `.gitignore` y avisa al líder, porque falta en el repo.
6. **Dependencias.** El repo es un monorepo con pnpm: `corepack enable`, `pnpm install` y luego
   `pnpm revisar`. Las claves de `.env.local` las
   pasa el líder por un canal privado: crea `.env.local` desde `.env.example` y deja que la
   persona pegue sus valores.
7. **El kit como plugin.** Si `claude plugin list` no muestra `kit-hackaton`, clona el kit
   fuera de este repo (`gh repo clone <kit> <carpeta>/kit-hackaton`) y corre
   `node herramientas/instalar-plugin.mjs` dentro de esa carpeta. Avisa que hay que abrir
   una sesión nueva de Claude Code para ver los comandos `/kit-hackaton:*`.
8. **Evento activo.** En la carpeta del kit, escribe `.claude/evento-activo.json` con rutas
   absolutas y barras `/`:
   `{"evento": "deskathon-2026", "repo": "<ruta del repo>", "vault": "<ruta del repo>/vault"}`.
9. **Primer diario.** Pregunta el nombre corto de la persona (por ejemplo `ana`) y crea
   `vault/diario/<AAAA-MM-DD>-<nombre>.md` con la fecha local:

   ```markdown
   ---
   fecha: AAAA-MM-DD
   persona: <nombre>
   ---
   ## En qué se trabajó
   - Me uní al vault del equipo.
   ## Qué aprendí
   ## Qué se decidió
   ## Qué queda abierto
   ```

   Luego `git -C vault add diario`, `git -C vault commit -m "diario: <nombre> se une"` y,
   con su «sí», `git -C vault push`.
10. **Ponerse al día.** Lee `vault/00_LEEME.md` y `vault/estado.md`, y resume en tres
    líneas qué toca ahora y quién tiene cada cosa.

## Trabajar desde Deska

- En Deska usa **Open a folder** sobre **este repo** (no sobre la carpeta del kit).
- Corre `claude` en una terminal del lienzo, o usa el modo tarea con la **cuenta por
  defecto** de Claude Code. Con una cuenta extra de Deska el plugin no aparece, porque
  Deska le da otra carpeta de plugins.
- Para varias tareas en paralelo, el modo tarea de Deska crea un worktree por tarea. Cada
  tarea igual deja su fila en `docs/agentes/bitacora.md`.
- Las notas de Deska no se comparten entre personas. Lo compartido es el vault (git).
- Programar con Deska no da puntos. Lo que da puntos es el producto como panel
  (`panel/LEEME.md`).

## Reglas del vault

- Antes de trabajar: `git pull` aquí y `git -C vault pull`.
- Al terminar algo que importe: 2 a 6 líneas en tu diario de hoy, poda `vault/estado.md`
  si cambió, y commit y push del vault.
- Cada quien escribe solo su diario. `estado.md` y `estado.json` los reescribe sobre todo
  el líder. Si hay conflicto, conserva lo más reciente de cada módulo.
- Nada de secretos, contraseñas, tokens ni datos personales de usuarios entrevistados.
