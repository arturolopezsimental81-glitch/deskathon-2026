# zene

Escenas 3D para el salón de clases. Describe un lugar y los agentes de [Zene](https://zene.pluver.com)
lo arman en 3D: se recorre en el celular, se ve en la mesa con realidad aumentada y se trae a
[Deska](https://deska.dev).

Necesita Node 22 o más nuevo.

## En Deska, en tres pasos

```bash
npx zene panel    # copia el panel a ./zene-panel
npx zene skill    # enseña a tu agente a usar Zene (~/.claude/skills/zene)
```

1. En Deska: Marketplace › Yours › My panels › Create a panel › Load a folder, y elige `zene-panel`.
2. Pídele a tu agente: «Crea con Zene un templo maya con su plaza y un altar».
3. El agente crea la escena, la muestra en el panel y te da el enlace y el QR.

## Desde la terminal

```bash
npx zene create "un mercado de la época colonial con puestos y una fuente"
npx zene edit <id o enlace de edición> "agrega dos árboles junto a la entrada"
```

Con `--json` imprime solo el JSON que reciben las acciones `create_scene` y `edit_scene` del panel.
El enlace secreto para editar se guarda en `~/.config/zene/keys.json`, solo en tu equipo.

| Comando | Qué hace |
|---|---|
| `zene create "<lugar>"` | Crea la escena y espera a que esté lista |
| `zene edit <id> "<cambio>"` | Pide un cambio a una escena que creaste |
| `zene panel [carpeta]` | Copia el panel de Deska |
| `zene skill [carpeta] [--print]` | Instala o imprime la skill para agentes |

Proyecto del equipo Claudepeteros Inc. para el Deskathon 2026.
