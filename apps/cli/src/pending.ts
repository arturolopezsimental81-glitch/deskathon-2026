// What `zene create`, `edit` and `wait` answer when the agents are still working after one call's wait.
// Each call stays under two minutes, the default limit of an agent's shell command (Claude Code in
// Deska), so the agent never loses the answer: it reads `next` and runs it.

/** Seconds one call waits by default: two minutes minus room for the API calls around the wait. */
export const DEFAULT_WAIT_S = 100

/** Exit code of "still working": not an error, but not the scene yet either. */
export const EXIT_WORKING = 3

export interface Pending {
  status: 'working'
  scene_id: string
  version: number
  next: string
  message: string
}

/** The command that reruns this CLI the way it was started: `npx -y @rekdev/zene` or `node <path>`. */
export function selfCommand(script: string | undefined): string {
  if (!script || /[\\/]_npx[\\/]/.test(script)) return 'npx -y @rekdev/zene'
  return `node ${/\s/.test(script) ? JSON.stringify(script) : script}`
}

export function pending(self: string, sceneId: string, minVersion: number, flags: { json: boolean; quiet: boolean }): Pending {
  const extra = [minVersion > 1 ? `--min-version ${minVersion}` : '', flags.json ? '--json' : '', flags.quiet ? '--quiet' : '']
  const next = [self, 'wait', sceneId, ...extra].filter(Boolean).join(' ')
  return {
    status: 'working',
    scene_id: sceneId,
    version: minVersion,
    next,
    message: `Los agentes siguen trabajando en la escena. Corre «${next}» para seguir esperando.`,
  }
}
