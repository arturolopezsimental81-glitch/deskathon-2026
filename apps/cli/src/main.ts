// `zene`: make 3D scenes from the terminal and bring them into Deska.
//   zene create "<place>" [--json]         asks Zene's agents for a scene and waits for it
//   zene edit <id | edit link> "<change>"  asks for a change to a scene you made
//   zene panel [folder]                    copies the Deska panel, ready for "Load a folder"
//   zene skill [folder] [--print]          installs the skill that teaches agents to use all this
// With --json, stdout is only the input of the panel's create_scene / edit_scene actions.

import { readFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { parseArgs } from 'node:util'
import { ApiError, createClient, type Client, type PublicScene, type SceneEvent } from './api.ts'
import { defaultSkillDir, installPanel, installSkill, keysPath, parseEditUrl, readKeys, saveKey } from './files.ts'
import { toPanelInput } from './panel-input.ts'

declare const ZENE_VERSION: string

const HELP = `zene · escenas 3D para el salón de clases

Uso:
  zene create "<lugar>" [--json]            Crea una escena y espera a que esté lista
  zene edit <id o enlace> "<cambio>" [--json] Pide un cambio a una escena que creaste
  zene panel [carpeta]                      Copia el panel de Deska (por defecto ./zene-panel)
  zene skill [carpeta] [--print]            Instala la skill para agentes (~/.claude/skills/zene)

Opciones:
  --json        Solo imprime el JSON para las acciones create_scene y edit_scene del panel
  --timeout <s> Segundos máximos de espera (300)
  --key <clave> Clave de edición, si no la guardó este equipo
  --quiet       Sin avance en stderr

Variables: ZENE_API_URL (https://api-zene.pluver.com) y ZENE_WEB_URL (https://zene.pluver.com)
`

const DEFAULT_WEB_URL = 'https://zene.pluver.com'

const here = path.dirname(fileURLToPath(import.meta.url))
// In the published package: dist/zene.mjs, panel/ and skill/SKILL.md side by side.
const packageRoot = path.resolve(here, '..')

const AGENT_NAMES: Record<string, string> = {
  planner: 'Planificador',
  placer: 'Buscador',
  validator: 'Revisor',
  reviewer: 'Revisor',
  meshy: 'Escultor',
}

function progress(quiet: boolean) {
  return quiet ? undefined : (e: SceneEvent) => process.stderr.write(`· ${AGENT_NAMES[e.agent] ?? e.agent}: ${e.message}\n`)
}

function needDoc(scene: PublicScene) {
  if (!scene.doc) throw new ApiError('La escena está lista, pero la API todavía no entrega su contenido (doc). Hay que desplegar la versión nueva de la API.', 'no_doc')
  return scene.doc
}

function printResult(scene: PublicScene, shareUrl: string, json: boolean, editUrl?: string) {
  const input = toPanelInput(scene.id, shareUrl, needDoc(scene))
  if (json) {
    process.stdout.write(JSON.stringify(input) + '\n')
    return
  }
  process.stdout.write(`${input.title} (versión ${input.version}, ${input.objects.length} objetos)\nRecorrerla y verla en AR: ${shareUrl}\n`)
  if (editUrl) process.stdout.write(`Enlace secreto para editar (guárdalo): ${editUrl}\n`)
}

async function create(client: Client, prompt: string, opts: { json: boolean; quiet: boolean; timeoutMs: number }) {
  const created = await client.create(prompt)
  const key = new URL(created.edit_url).searchParams.get('key')
  if (key) await saveKey(keysPath(), created.id, key)
  if (!opts.quiet) process.stderr.write(`Escena ${created.id} en camino. Los agentes ya están trabajando…\n`)
  const scene = await client.waitReady(created.id, { timeoutMs: opts.timeoutMs, onEvent: progress(opts.quiet) })
  printResult(scene, created.url, opts.json, opts.json ? undefined : created.edit_url)
  if (opts.json && !opts.quiet) process.stderr.write(`Enlace secreto para editar: ${created.edit_url}\n`)
}

async function edit(client: Client, target: string, text: string, opts: { json: boolean; quiet: boolean; timeoutMs: number; key?: string }) {
  const fromUrl = parseEditUrl(target)
  const id = fromUrl?.id ?? target
  const key = opts.key ?? fromUrl?.key ?? (await readKeys(keysPath()))[id]
  if (!key) throw new ApiError(`No tengo la clave de edición de ${id}. Pasa el enlace secreto de edición o --key.`, 'no_key')
  if (fromUrl) await saveKey(keysPath(), id, key)
  const { version } = await client.edit(id, text, key)
  if (!opts.quiet) process.stderr.write(`Cambio pedido: versión ${version} en camino…\n`)
  const scene = await client.waitReady(id, { minVersion: version, timeoutMs: opts.timeoutMs, onEvent: progress(opts.quiet) })
  const webUrl = (process.env['ZENE_WEB_URL'] || DEFAULT_WEB_URL).replace(/\/+$/, '')
  printResult(scene, `${webUrl}/s/${scene.slug}`, opts.json)
}

export async function main(argv: string[]): Promise<number> {
  const { values, positionals } = parseArgs({
    args: argv,
    allowPositionals: true,
    options: {
      json: { type: 'boolean', default: false },
      quiet: { type: 'boolean', default: false },
      print: { type: 'boolean', default: false },
      timeout: { type: 'string' },
      key: { type: 'string' },
      help: { type: 'boolean', short: 'h', default: false },
      version: { type: 'boolean', short: 'v', default: false },
    },
  })
  const [command, ...rest] = positionals
  if (values.version) return (process.stdout.write(`${ZENE_VERSION}\n`), 0)
  if (values.help || !command) return (process.stdout.write(HELP), values.help ? 0 : 2)

  const timeoutS = values.timeout === undefined ? 300 : Number(values.timeout)
  if (!Number.isFinite(timeoutS) || timeoutS <= 0) return (process.stderr.write('--timeout necesita un número de segundos.\n'), 2)
  const opts = { json: values.json, quiet: values.quiet, timeoutMs: timeoutS * 1000, key: values.key }
  const client = createClient({ baseUrl: process.env['ZENE_API_URL'] || undefined })

  try {
    switch (command) {
      case 'create': {
        const prompt = rest.join(' ').trim()
        if (!prompt) return (process.stderr.write('Describe el lugar: zene create "un templo maya con su plaza"\n'), 2)
        await create(client, prompt, opts)
        return 0
      }
      case 'edit': {
        const [target, ...words] = rest
        const text = words.join(' ').trim()
        if (!target || !text) return (process.stderr.write('Uso: zene edit <id o enlace de edición> "<cambio>"\n'), 2)
        await edit(client, target, text, opts)
        return 0
      }
      case 'panel': {
        const dest = path.resolve(rest[0] ?? 'zene-panel')
        await installPanel(path.join(packageRoot, 'panel'), dest)
        process.stdout.write(`Panel listo en ${dest}\nEn Deska: Marketplace › Yours › My panels › Create a panel › Load a folder, y elige esa carpeta.\n`)
        return 0
      }
      case 'skill': {
        const source = path.join(packageRoot, 'skill', 'SKILL.md')
        if (values.print) return (process.stdout.write(await readFile(source, 'utf8')), 0)
        const target = await installSkill(source, path.resolve(rest[0] ?? defaultSkillDir()))
        process.stdout.write(`Skill instalada en ${target}\n`)
        return 0
      }
      default:
        process.stderr.write(`No conozco el comando «${command}».\n\n${HELP}`)
        return 2
    }
  } catch (error) {
    process.stderr.write(`${error instanceof Error ? error.message : String(error)}\n`)
    return 1
  }
}

process.exitCode = await main(process.argv.slice(2))
