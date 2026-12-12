import { describe, expect, it } from 'vitest'
import { MESHY_MODEL, MeshyError, meshyClient, readTask } from './meshy-client.ts'

type Call = { url: string; init: RequestInit | undefined }

function fakeFetch(answers: Response[]) {
  const calls: Call[] = []
  const fn = (async (url: string | URL | Request, init?: RequestInit) => {
    calls.push({ url: String(url), init })
    const res = answers.shift()
    if (!res) throw new Error('no answer')
    return res
  }) as typeof fetch
  return { fn, calls }
}

const json = (body: unknown, status = 200, headers: Record<string, string> = {}) =>
  new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json', ...headers } })

describe('RF-MSH-01 meshyClient', () => {
  it('RF-MSH-01 creates a mesh-only task with the Bearer key and returns its id', async () => {
    const { fn, calls } = fakeFetch([json({ id: 'task-9' }, 202, { 'retry-after': '7' })])
    const client = meshyClient('secret-key', fn)
    expect(await client.createTask('a stone statue')).toBe('task-9')
    expect(calls[0]?.url).toBe('https://api.meshy.ai/openapi/v2/text-to-3d')
    expect(calls[0]?.init?.method).toBe('POST')
    const headers = (calls[0]?.init?.headers ?? {}) as Record<string, string>
    expect(headers['Authorization']).toBe('Bearer secret-key')
    expect(JSON.parse(String(calls[0]?.init?.body))).toMatchObject({
      prompt: 'a stone statue',
      ai_model: MESHY_MODEL,
      should_texture: false,
      target_formats: ['glb'],
      moderation: true,
    })
    expect(client.pollDelayMs()).toBe(7000)
  })

  it('RF-MSH-01 reads a finished task from /tasks/{id}', async () => {
    const body = { id: 't', status: 'SUCCEEDED', progress: 100, consumed_credits: 5, output: { model_urls: { glb: 'https://assets.meshy.ai/m.glb' } } }
    const { fn, calls } = fakeFetch([json(body)])
    const task = await meshyClient('k', fn).getTask('t 1')
    expect(calls[0]?.url).toBe('https://api.meshy.ai/openapi/v2/tasks/t%201')
    expect(task).toEqual({ status: 'SUCCEEDED', progress: 100, glbUrl: 'https://assets.meshy.ai/m.glb', credits: 5, error: null })
  })

  it('RF-MSH-01 marks no credits (402) as permanent and a rate limit (429) as worth retrying', async () => {
    const { fn } = fakeFetch([json({ code: 'insufficient_credits', message: 'no credits' }, 402), json({ code: 'rate_limit_exceeded' }, 429)])
    const client = meshyClient('k', fn)
    const first = await client.createTask('x').catch((e: unknown) => e)
    expect(first).toBeInstanceOf(MeshyError)
    expect((first as MeshyError).permanent).toBe(true)
    expect((first as MeshyError).message).not.toContain('k ')
    const second = await client.getTask('t').catch((e: unknown) => e)
    expect((second as MeshyError).permanent).toBe(false)
  })

  it('RF-MSH-01 rejects a model URL that is not https', async () => {
    const { fn } = fakeFetch([])
    await expect(meshyClient('k', fn).download('http://evil.test/m.glb')).rejects.toThrow('not https')
  })

  it('RF-MSH-01 readTask keeps only https URLs and the failure message', () => {
    expect(readTask({ status: 'FAILED', task_error: { message: 'blocked' } })).toMatchObject({ status: 'FAILED', error: 'blocked', glbUrl: null })
    expect(readTask({ status: 'SUCCEEDED', output: { model_urls: { glb: 'file:///etc/passwd' } } }).glbUrl).toBeNull()
    expect(() => readTask({ status: 'WEIRD' })).toThrow(MeshyError)
  })
})
