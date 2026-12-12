// `zene`: make 3D scenes from the terminal and bring them into Deska.
//   zene create "<place>" [--json]         asks Zene's agents for a scene and waits for it
//   zene edit <id | edit link> "<change>"  asks for a change to a scene you made
//   zene wait <id> [--min-version n]       keeps waiting for a scene that was not ready yet
//   zene skill [folder] [--print]          installs the skill that teaches agents to use all this
//                                          (create and edit also install it the first time)
// With --json, stdout is only the input of the panel's create_scene / edit_scene actions.

import { readFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { parseArgs } from 'node:util'
import { ApiError, createClient, type Client, type PublicScene, type SceneEvent } from './api.ts'
import { defaultSkillDir, ensureSkill, installSkill, keysPath, parseEditUrl, readKeys, saveKey } from './files.ts'
import { DEFAULT_WAIT_S, EXIT_WORKING, pending, selfCommand } from './pending.ts'
import { toPanelInput } from './panel-input.ts'

declare const ZENE_VERSION: string

const HELP = `zene · escenas 3D para el salón de clases

Uso:
  zene create "<lugar>" [--json]            Crea una escena y espera a que esté lista
  zene edit <id o enlace> "<cambio>" [--json] Pide un cambio a una escena que creaste
  zene wait <id> [--json]                   Sigue esperando una escena que aún no está lista
  zene skill [carpeta] [--print]            Instala la skill para agentes (~/.claude/skills/zene).
                                            create y edit la instalan solos la primera vez

Opciones:
  --json        Solo imprime el JSON para las acciones create_scene y edit_scene del panel
  --timeout <s> Segundos de espera por llamada (100). Si la escena no está, sale con código 3
                y dice qué comando correr para seguir esperando
  --key <clave> Clave de edición, si no la guardó este equipo
  --quiet       Sin avance en stderr

Variables: ZENE_API_URL (https://api-zene.pluver.com), ZENE_WEB_URL (https://zene.pluver.com)
y ZENE_NO_SKILL=1 (no instalar la skill sola)
`

const DEFAULT_WEB_URL = 'https://zene.pluver.com'

const here = path.dirname(fileURLToPath(import.meta.url))
// In the published package: dist/zene.mjs and skill/SKILL.md side by side. The Deska panel is not
// here: it is published in Deska's Marketplace as "Zene · Mis escenas" (ADR-0006).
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

type WaitOpts = { json: boolean; quiet: boolean; timeoutMs: number }

/** Waits one call's time. Ready → prints the scene and answers 0; still working → prints `next` and answers 3. */
async function waitAndPrint(client: Client, id: string, minVersion: number, afterEventId: number, opts: WaitOpts, shareUrl?: string, editUrl?: string): Promise<number> {
  let scene: PublicScene
  try {
    scene = await client.waitReady(id, { minVersion, afterEventId, timeoutMs: opts.timeoutMs, onEvent: progress(opts.quiet) })
  } catch (error) {
    if (!(error instanceof ApiError && error.code === 'timeout')) throw error
    const result = pending(selfCommand(process.argv[1]), id, minVersion, opts)
    process.stdout.write(opts.json ? JSON.stringify(result) + '\n' : `${result.message}\n`)
    return EXIT_WORKING
  }
  printResult(scene, shareUrl ?? `${webUrl()}/s/${scene.slug}`, opts.json, editUrl)
  return 0
}

const webUrl = () => (process.env['ZENE_WEB_URL'] || DEFAULT_WEB_URL).replace(/\/+$/, '')

/** The newest timeline event, so a wait shows only what comes after it. */
const lastEventId = async (client: Client, id: string) => (await client.events(id).catch(() => [])).reduce((max, e) => Math.max(max, e.id), 0)

function printResult(scene: PublicScene, shareUrl: string, json: boolean, editUrl?: string) {
  const input = toPanelInput(scene.id, shareUrl, needDoc(scene))
  if (json) {
    process.stdout.write(JSON.stringify(input) + '\n')
    return
  }
  process.stdout.write(`${input.title} (versión ${input.version}, ${input.objects.length} objetos)\nRecorrerla y verla en AR: ${shareUrl}\n`)
  if (editUrl) process.stdout.write(`Enlace secreto para editar (guárdalo): ${editUrl}\n`)
}

async function create(client: Client, prompt: string, opts: WaitOpts): Promise<number> {
  const created = await client.create(prompt)
  const key = new URL(created.edit_url).searchParams.get('key')
  if (key) await saveKey(keysPath(), created.id, key)
  if (!opts.quiet) process.stderr.write(`Escena ${created.id} en camino. Los agentes ya están trabajando…\n`)
  if (opts.json && !opts.quiet) process.stderr.write(`Enlace secreto para editar: ${created.edit_url}\n`)
  return waitAndPrint(client, created.id, 1, 0, opts, created.url, opts.json ? undefined : created.edit_url)
}

async function edit(client: Client, target: string, text: string, opts: WaitOpts & { key?: string }): Promise<number> {
  const fromUrl = parseEditUrl(target)
  const id = fromUrl?.id ?? target
  const key = opts.key ?? fromUrl?.key ?? (await readKeys(keysPath()))[id]
  if (!key) throw new ApiError(`No tengo la clave de edición de ${id}. Pasa el enlace secreto de edición o --key.`, 'no_key')
  if (fromUrl) await saveKey(keysPath(), id, key)
  // The timeline keeps earlier versions' events; show only what this change adds.
  const afterEventId = await lastEventId(client, id)
  const { version } = await client.edit(id, text, key)
  if (!opts.quiet) process.stderr.write(`Cambio pedido: versión ${version} en camino…\n`)
  return waitAndPrint(client, id, version, afterEventId, opts)
}

const skillSource = () => path.join(packageRoot, 'skill', 'SKILL.md')

/**
 * The first time an agent runs `zene create` or `zene edit`, the skill goes in by itself, so a teacher
 * who only installed the Deska panel never opens a terminal. ZENE_NO_SKILL=1 turns this off. Never fails
 * the command: the scene matters more than the skill.
 */
async function autoInstallSkill(quiet: boolean) {
  if (process.env['ZENE_NO_SKILL'] === '1') return
  try {
    const result = await ensureSkill(skillSource(), defaultSkillDir(), ZENE_VERSION)
    if (result !== 'kept' && !quiet) {
      const verb = result === 'installed' ? 'instalada' : 'actualizada'
      process.stderr.write(`Skill de Zene ${verb} en ${defaultSkillDir()} (para no instalarla: ZENE_NO_SKILL=1).\n`)
    }
  } catch {
    // A read-only home or a missing file only means no skill this time.
  }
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
      'min-version': { type: 'string' },
      help: { type: 'boolean', short: 'h', default: false },
      version: { type: 'boolean', short: 'v', default: false },
    },
  })
  const [command, ...rest] = positionals
  if (values.version) return (process.stdout.write(`${ZENE_VERSION}\n`), 0)
  if (values.help || !command) return (process.stdout.write(HELP), values.help ? 0 : 2)

  const timeoutS = values.timeout === undefined ? DEFAULT_WAIT_S : Number(values.timeout)
  if (!Number.isFinite(timeoutS) || timeoutS <= 0) return (process.stderr.write('--timeout necesita un número de segundos.\n'), 2)
  const opts = { json: values.json, quiet: values.quiet, timeoutMs: timeoutS * 1000, key: values.key }
  const client = createClient({ baseUrl: process.env['ZENE_API_URL'] || undefined })

  try {
    switch (command) {
      case 'create': {
        const prompt = rest.join(' ').trim()
        if (!prompt) return (process.stderr.write('Describe el lugar: zene create "un templo maya con su plaza"\n'), 2)
        await autoInstallSkill(opts.quiet)
        return await create(client, prompt, opts)
      }
      case 'edit': {
        const [target, ...words] = rest
        const text = words.join(' ').trim()
        if (!target || !text) return (process.stderr.write('Uso: zene edit <id o enlace de edición> "<cambio>"\n'), 2)
        await autoInstallSkill(opts.quiet)
        return await edit(client, target, text, opts)
      }
      case 'wait': {
        const [id] = rest
        const minVersion = values['min-version'] === undefined ? 1 : Number(values['min-version'])
        if (!id || !Number.isInteger(minVersion) || minVersion < 1) return (process.stderr.write('Uso: zene wait <id> [--min-version n]\n'), 2)
        return await waitAndPrint(client, id, minVersion, await lastEventId(client, id), opts)
      }
      case 'skill': {
        const source = skillSource()
        if (values.print) return (process.stdout.write(await readFile(source, 'utf8')), 0)
        const target = await installSkill(source, path.resolve(rest[0] ?? defaultSkillDir()), ZENE_VERSION)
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
