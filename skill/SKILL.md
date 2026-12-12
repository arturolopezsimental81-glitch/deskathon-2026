---
name: zene
description: Make a 3D scene of a place (a Mayan temple, a classroom, a market) for a teacher with the zene CLI, show it in the "Zene · Mis escenas" Deska panel, check it, picture it and share its link and QR for phones and AR. Use when someone asks to create, show, change or share a 3D scene, place or setting with Zene.
---

# Zene: 3D scenes for class

Zene's agents build a walkable 3D scene from a description. You run the `zene` CLI, then hand its JSON
to the actions of the Deska panel "Zene · Mis escenas" (`zene-scenes`). Answer the person in the
language they write in.

**Do the whole job yourself, in this conversation.** Do not start subagents, background tasks or
monitors, and do not poll on your own: the CLI waits for Zene's agents. Run each command in the
foreground, in one shell call, with `--quiet` so only the JSON comes back. One call waits about 100
seconds. If the scene is not ready by then, the CLI exits with code 3 and prints
`{"status":"working", "next": "<command>"}`: run that `next` command the same way, and repeat until
you get the scene. When you have given the link, you are done.

## Find the panel first

Before the first panel action, call `panels_connected` and use the `panel` id of the one named
"Zene · Mis escenas". Installed from Deska's Discover it is `zene-scenes`, but loaded from a folder
(Load a folder, or the zip from the GitHub Release) it gets a development id like `dev-815025a78d7f`,
and `zene-scenes` answers `not_installed`.

## Make a scene

1. Run, with the person's description in their own words:
   ```bash
   npx -y @rekdev/zene create "<place, as the person described it>" --json --quiet
   ```
   A scene takes one to three minutes. You get one line of JSON: the scene, or `"status":"working"`
   with the `next` command to keep waiting.
2. Call the panel action `create_scene` with the scene JSON exactly as printed (`scene_id`, `version`,
   `title`, `prompt`, `share_url`, `grid`, `entrance`, `walls`, `objects`). It answers
   `{ ok: true, revision: <scene_id> }`.
3. Call `get_screenshot` once with `view: "overview"` and look at the picture.
4. Call `get_share_link` and give the person the `url` and the QR picture: they open it on a phone to
   walk the scene and tap "Ver en tu mesa" for AR.

## Change a scene

1. Run `npx -y @rekdev/zene edit <scene_id> "<the change, in the person's words>" --json --quiet`, in the
   foreground like create, following `next` the same way. It works for scenes
   made on this computer (the CLI keeps their edit keys). For others, pass the secret edit link
   (`https://zene.pluver.com/c/<id>?key=…`) instead of the id.
2. Call `edit_scene` with that JSON. `conflict` means the panel already has that version or a newer one.

## Check a scene

`get_scene` answers the objects and `issues` from the validator: `overlap`, `floating`,
`out_of_bounds`, `blocks_entrance`. `unknown_asset` only means the panel draws that piece as a box
(it was made just for this scene); the shared link shows it in full. To fix real issues, ask for a
change with `zene edit`; never edit coordinates by hand.

## When something fails

- `create_scene` answers `invalid`: pass the CLI JSON unchanged, with no extra fields.
- The CLI exits with an error: tell the person its message. If it says the agents could not finish,
  suggest describing the place with other words.
- A panel action answers `not_installed`: call `panels_connected` and repeat it with the id of
  "Zene · Mis escenas" (see "Find the panel first").
- No panel named "Zene · Mis escenas" in `panels_connected`: the person installs "Zene · Mis escenas" from Deska's Discover
  (deska.dev/panels) and turns on its permissions.
