import cors from '@fastify/cors'
import rateLimit from '@fastify/rate-limit'
import Fastify, { type FastifyInstance } from 'fastify'
import { LIMITES } from '@zene/scene-core'
import type { Config } from './config.ts'

const UN_MINUTO_MS = 60_000

export async function crearApp(config: Config): Promise<FastifyInstance> {
  const app = Fastify({ logger: false, bodyLimit: 16 * 1024 })

  await app.register(cors, {
    origin: config.corsOrigenes.length > 0 ? config.corsOrigenes : false,
    methods: ['GET', 'POST'],
  })
  await app.register(rateLimit, {
    global: false,
    max: config.limitePorMinuto,
    timeWindow: UN_MINUTO_MS,
  })

  app.get('/api/salud', async () => ({
    ok: true,
    servicio: 'api',
    build_id: config.buildId,
    supabase: config.supabaseUrl !== null && config.supabaseServiceRole !== null,
  }))

  app.post(
    '/scenes',
    {
      config: { rateLimit: { max: config.limitePorMinuto, timeWindow: UN_MINUTO_MS } },
      schema: {
        body: {
          type: 'object',
          required: ['prompt'],
          additionalProperties: false,
          properties: { prompt: { type: 'string', minLength: 3, maxLength: LIMITES.prompt } },
        },
      },
    },
    async (_req, reply) => {
      // El worker que arma la escena llega en el siguiente bloque. Hasta entonces se dice claro.
      return reply.code(503).send({
        ok: false,
        error: 'en_construccion',
        mensaje: 'Zene todavía no arma escenas desde esta URL. Vuelve pronto.',
      })
    },
  )

  return app
}
