import { describe, expect, it } from 'vitest'
import { createApp } from './app.ts'
import { readConfig } from './config.ts'

const config = readConfig({ CORS_ORIGINS: 'https://zene.pluver.com', RATE_LIMIT_PER_MINUTE: '3' }, 'abc12345')

describe('Zene API', () => {
  it('RF-INF-01 GET /api/health returns the build id', async () => {
    const app = await createApp(config)
    const r = await app.inject({ method: 'GET', url: '/api/health' })
    expect(r.statusCode).toBe(200)
    expect(r.json()).toMatchObject({ ok: true, service: 'api', build_id: 'abc12345', supabase: false })
  })

  it('RF-INF-01 keeps the old /api/salud path for the first deploy', async () => {
    const app = await createApp(config)
    const r = await app.inject({ method: 'GET', url: '/api/salud' })
    expect(r.json()).toMatchObject({ build_id: 'abc12345' })
  })

  it('RF-API-01 POST /scenes rejects an empty prompt', async () => {
    const app = await createApp(config)
    const r = await app.inject({ method: 'POST', url: '/scenes', payload: { prompt: '' } })
    expect(r.statusCode).toBe(400)
  })

  it('RF-API-01 POST /scenes rejects a prompt longer than 500 characters', async () => {
    const app = await createApp(config)
    const r = await app.inject({ method: 'POST', url: '/scenes', payload: { prompt: 'a'.repeat(501) } })
    expect(r.statusCode).toBe(400)
  })

  it('RNF-API-02 POST /scenes rate limits by IP', async () => {
    const app = await createApp(config)
    const send = () => app.inject({ method: 'POST', url: '/scenes', payload: { prompt: 'un templo maya' } })
    const codes = [(await send()).statusCode, (await send()).statusCode, (await send()).statusCode, (await send()).statusCode]
    expect(codes.at(-1)).toBe(429)
  })

  it('RNF-API-03 allows CORS only for the configured origin', async () => {
    const app = await createApp(config)
    const allowed = await app.inject({ method: 'GET', url: '/api/health', headers: { origin: 'https://zene.pluver.com' } })
    const blocked = await app.inject({ method: 'GET', url: '/api/health', headers: { origin: 'https://otro.com' } })
    expect(allowed.headers['access-control-allow-origin']).toBe('https://zene.pluver.com')
    expect(blocked.headers['access-control-allow-origin']).toBeUndefined()
  })

  it('RF-INF-01 still reads the Spanish variable names of the first deploy', () => {
    const old = readConfig({ CORS_ORIGENES: 'https://zene.pluver.com', LIMITE_POR_MINUTO: '7' }, 'x')
    expect(old.corsOrigins).toEqual(['https://zene.pluver.com'])
    expect(old.rateLimitPerMinute).toBe(7)
  })
})
