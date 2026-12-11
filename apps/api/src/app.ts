import cors from '@fastify/cors'
import rateLimit from '@fastify/rate-limit'
import Fastify, { type FastifyInstance } from 'fastify'
import { LIMITS } from '@zene/scene-core'
import type { Config } from './config.ts'

const ONE_MINUTE_MS = 60_000
const BODY_LIMIT_BYTES = 16 * 1024

export async function createApp(config: Config): Promise<FastifyInstance> {
  const app = Fastify({ logger: false, bodyLimit: BODY_LIMIT_BYTES })

  await app.register(cors, {
    origin: config.corsOrigins.length > 0 ? config.corsOrigins : false,
    methods: ['GET', 'POST'],
  })
  await app.register(rateLimit, {
    global: false,
    max: config.rateLimitPerMinute,
    timeWindow: ONE_MINUTE_MS,
  })

  const health = async () => ({
    ok: true,
    service: 'api',
    build_id: config.buildId,
    supabase: config.supabaseUrl !== null && config.supabaseServiceRole !== null,
  })
  app.get('/api/health', health)
  // Old path from the first deploy. Remove once nothing calls it.
  app.get('/api/salud', health)

  app.post(
    '/scenes',
    {
      config: { rateLimit: { max: config.rateLimitPerMinute, timeWindow: ONE_MINUTE_MS } },
      schema: {
        body: {
          type: 'object',
          required: ['prompt'],
          additionalProperties: false,
          properties: { prompt: { type: 'string', minLength: 3, maxLength: LIMITS.prompt } },
        },
      },
    },
    async (_req, reply) => {
      // The worker that builds the scene arrives in the next block. Until then, say so clearly.
      // `message` is shown to the user, so it stays in Spanish.
      return reply.code(503).send({
        ok: false,
        error: 'under_construction',
        message: 'Zene todavía no arma escenas desde esta URL. Vuelve pronto.',
      })
    },
  )

  return app
}
