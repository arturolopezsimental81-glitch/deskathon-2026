import cors from '@fastify/cors'
import rateLimit from '@fastify/rate-limit'
import Fastify, { type FastifyError, type FastifyInstance, type FastifyReply } from 'fastify'
import { LIMITS } from '@zene/scene-core'
import type { Config } from './config.ts'
import { hashKey, keyMatches, newEditKey, newSlug } from './keys.ts'
import { parseScreenshot, SCREENSHOT_BODY_LIMIT } from './screenshot.ts'
import type { ApiStore } from './store.ts'

const ONE_MINUTE_MS = 60_000
const BODY_LIMIT_BYTES = 16 * 1024
const MIN_TEXT = 3
const KEY_MIN = 16
const KEY_MAX = 128
const UUID = '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
const SLUG = '^[a-z0-9-]{4,32}$'

// `message` is shown to the person, so it stays in Spanish. `error` is a stable code for the web.
function fail(reply: FastifyReply, status: number, error: string, message: string) {
  return reply.code(status).send({ ok: false, error, message })
}

export async function createApp(config: Config, store: ApiStore | null): Promise<FastifyInstance> {
  const app = Fastify({ logger: false, bodyLimit: BODY_LIMIT_BYTES })

  await app.register(cors, {
    origin: config.corsOrigins.length > 0 ? config.corsOrigins : false,
    methods: ['GET', 'POST'],
  })
  await app.register(rateLimit, { global: false, max: config.rateLimitPerMinute, timeWindow: ONE_MINUTE_MS })

  // Validation errors keep their 400; anything else is logged and answered without internals.
  app.setErrorHandler((error: FastifyError, _req, reply) => {
    if (error.validation) return fail(reply, 400, 'invalid_request', 'Revisa lo que escribiste e inténtalo otra vez.')
    if (error.statusCode === 429) return fail(reply, 429, 'rate_limited', 'Vas muy rápido. Espera un minuto e inténtalo otra vez.')
    if (error.statusCode === 413) return fail(reply, 413, 'too_large', 'El archivo es demasiado grande.')
    console.error('Unexpected API error', error)
    return fail(reply, 500, 'internal', 'Algo salió mal de nuestro lado. Inténtalo otra vez en un momento.')
  })

  const health = async () => ({
    ok: true,
    service: 'api',
    build_id: config.buildId,
    supabase: store !== null,
  })
  app.get('/api/health', health)
  // Old path from the first deploy. Remove once nothing calls it.
  app.get('/api/salud', health)

  const limited = { rateLimit: { max: config.rateLimitPerMinute, timeWindow: ONE_MINUTE_MS } }
  const unavailable = (reply: FastifyReply) =>
    fail(reply, 503, 'unavailable', 'Zene no puede guardar escenas en este momento. Inténtalo en unos minutos.')

  // RF-API-01: create a scene. Answers right away with the share link and the secret edit link.
  app.post<{ Body: { prompt: string } }>(
    '/scenes',
    {
      config: limited,
      schema: {
        body: {
          type: 'object',
          required: ['prompt'],
          additionalProperties: false,
          properties: { prompt: { type: 'string', minLength: MIN_TEXT, maxLength: LIMITS.prompt } },
        },
      },
    },
    async (req, reply) => {
      if (!store) return unavailable(reply)
      const prompt = req.body.prompt.trim()
      if (prompt.length < MIN_TEXT) return fail(reply, 400, 'invalid_request', 'Describe el lugar con al menos una frase.')
      const slug = newSlug()
      const key = newEditKey()
      const id = await store.createScene({ prompt, slug, keyHash: hashKey(key) })
      return reply.code(201).send({
        ok: true,
        id,
        slug,
        url: `${config.publicWebUrl}/s/${slug}`,
        edit_url: `${config.publicWebUrl}/c/${id}?key=${key}`,
      })
    },
  )

  // RF-API-02: the public view of a scene. Never returns the edit key.
  app.get<{ Params: { slug: string } }>(
    '/scenes/:slug',
    { schema: { params: { type: 'object', properties: { slug: { type: 'string', pattern: SLUG } } } } },
    async (req, reply) => {
      if (!store) return unavailable(reply)
      const scene = await store.getSceneBySlug(req.params.slug)
      if (!scene) return fail(reply, 404, 'not_found', 'Esta escena no existe o el enlace está incompleto.')
      return { ok: true, scene }
    },
  )

  const byId = { schema: { params: { type: 'object', properties: { id: { type: 'string', pattern: UUID } } } } }

  // RF-API-02: the public view by id, so an editor opened in another tab or device finds its share
  // link. Same fields as by slug, never the edit key (anon can already read id and slug in `scenes`).
  app.get<{ Params: { id: string } }>('/scenes/:id/public', byId, async (req, reply) => {
    if (!store) return unavailable(reply)
    const scene = await store.getSceneById(req.params.id)
    if (!scene) return fail(reply, 404, 'not_found', 'Esta escena no existe.')
    return { ok: true, scene }
  })

  // RF-API-02: the agents' timeline (the web also follows it live through Realtime).
  app.get<{ Params: { id: string } }>('/scenes/:id/events', byId, async (req, reply) => {
    if (!store) return unavailable(reply)
    if (!(await store.getSceneById(req.params.id))) return fail(reply, 404, 'not_found', 'Esta escena no existe.')
    return { ok: true, events: await store.listEvents(req.params.id) }
  })

  // RF-API-04: every saved version, newest first.
  app.get<{ Params: { id: string } }>('/scenes/:id/versions', byId, async (req, reply) => {
    if (!store) return unavailable(reply)
    if (!(await store.getSceneById(req.params.id))) return fail(reply, 404, 'not_found', 'Esta escena no existe.')
    return { ok: true, versions: await store.listVersions(req.params.id) }
  })

  // RF-API-03 and RF-API-05: edit by conversation. Needs the edit key and no edit in progress.
  app.post<{ Params: { id: string }; Body: { text: string; key: string } }>(
    '/scenes/:id/messages',
    {
      config: limited,
      schema: {
        params: byId.schema.params,
        body: {
          type: 'object',
          required: ['text', 'key'],
          additionalProperties: false,
          properties: {
            text: { type: 'string', minLength: MIN_TEXT, maxLength: LIMITS.prompt },
            key: { type: 'string', minLength: KEY_MIN, maxLength: KEY_MAX },
          },
        },
      },
    },
    async (req, reply) => {
      if (!store) return unavailable(reply)
      const { id } = req.params
      const scene = await store.getSceneById(id)
      if (!scene) return fail(reply, 404, 'not_found', 'Esta escena no existe.')
      const stored = await store.getKeyHash(id)
      if (!stored || !keyMatches(req.body.key, stored)) {
        return fail(reply, 403, 'invalid_key', 'Este enlace ya no sirve para editar. Abre el enlace que guardaste al crearla.')
      }
      if (await store.hasActiveJob(id)) {
        return fail(reply, 409, 'busy', 'Espera a que termine esta versión para pedir otro cambio.')
      }
      if (scene.status !== 'ready') return fail(reply, 409, 'not_ready', 'La escena todavía no está lista para cambios.')
      const messageId = await store.queueEdit({ sceneId: id, text: req.body.text.trim(), version: scene.version })
      return reply.code(202).send({ ok: true, message_id: messageId, version: scene.version + 1 })
    },
  )

  // RF-WRK-02 and RF-UX-10: the editor sends the viewer's capture of the version it shows.
  // Needs the edit key, so only whoever made the scene sets its picture.
  app.post<{ Params: { id: string }; Body: { key: string; version: number; image: string } }>(
    '/scenes/:id/screenshot',
    {
      bodyLimit: SCREENSHOT_BODY_LIMIT,
      config: limited,
      schema: {
        params: byId.schema.params,
        body: {
          type: 'object',
          required: ['key', 'version', 'image'],
          additionalProperties: false,
          properties: {
            key: { type: 'string', minLength: KEY_MIN, maxLength: KEY_MAX },
            version: { type: 'integer', minimum: 1 },
            image: { type: 'string', maxLength: SCREENSHOT_BODY_LIMIT },
          },
        },
      },
    },
    async (req, reply) => {
      if (!store) return unavailable(reply)
      const { id } = req.params
      const scene = await store.getSceneById(id)
      if (!scene) return fail(reply, 404, 'not_found', 'Esta escena no existe.')
      const stored = await store.getKeyHash(id)
      if (!stored || !keyMatches(req.body.key, stored)) {
        return fail(reply, 403, 'invalid_key', 'Este enlace ya no sirve para editar. Abre el enlace que guardaste al crearla.')
      }
      if (scene.status !== 'ready' || scene.version !== req.body.version) {
        return fail(reply, 409, 'stale_version', 'La escena cambió. Toma la captura de la versión nueva.')
      }
      const shot = parseScreenshot(req.body.image)
      if (!shot) return fail(reply, 400, 'invalid_image', 'La captura debe ser una imagen PNG, JPEG o WebP de 3 MB como máximo.')
      const url = await store.saveScreenshot({ sceneId: id, version: scene.version, ...shot })
      return reply.code(201).send({ ok: true, screenshot: url })
    },
  )

  return app
}
