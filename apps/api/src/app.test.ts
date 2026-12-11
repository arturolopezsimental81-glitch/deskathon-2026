import { describe, expect, it } from 'vitest'
import { crearApp } from './app.ts'
import { leerConfig } from './config.ts'

const config = leerConfig({ CORS_ORIGENES: 'https://zene.pluver.com', LIMITE_POR_MINUTO: '3' }, 'abc12345')

describe('API de Zene', () => {
  it('GET /api/salud devuelve la huella del código', async () => {
    const app = await crearApp(config)
    const r = await app.inject({ method: 'GET', url: '/api/salud' })
    expect(r.statusCode).toBe(200)
    expect(r.json()).toMatchObject({ ok: true, build_id: 'abc12345', supabase: false })
  })

  it('POST /scenes rechaza un pedido vacío', async () => {
    const app = await crearApp(config)
    const r = await app.inject({ method: 'POST', url: '/scenes', payload: { prompt: '' } })
    expect(r.statusCode).toBe(400)
  })

  it('POST /scenes rechaza un pedido de más de 500 caracteres', async () => {
    const app = await crearApp(config)
    const r = await app.inject({ method: 'POST', url: '/scenes', payload: { prompt: 'a'.repeat(501) } })
    expect(r.statusCode).toBe(400)
  })

  it('POST /scenes limita las peticiones por IP', async () => {
    const app = await crearApp(config)
    const pedir = () => app.inject({ method: 'POST', url: '/scenes', payload: { prompt: 'un templo maya' } })
    const codigos = [(await pedir()).statusCode, (await pedir()).statusCode, (await pedir()).statusCode, (await pedir()).statusCode]
    expect(codigos.at(-1)).toBe(429)
  })

  it('solo permite CORS al origen configurado', async () => {
    const app = await crearApp(config)
    const bueno = await app.inject({ method: 'GET', url: '/api/salud', headers: { origin: 'https://zene.pluver.com' } })
    const malo = await app.inject({ method: 'GET', url: '/api/salud', headers: { origin: 'https://otro.com' } })
    expect(bueno.headers['access-control-allow-origin']).toBe('https://zene.pluver.com')
    expect(malo.headers['access-control-allow-origin']).toBeUndefined()
  })
})
