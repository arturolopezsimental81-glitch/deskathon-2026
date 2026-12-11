// API configuration from environment variables. Secrets are never printed.

export interface Config {
  port: number
  buildId: string
  corsOrigins: string[]
  rateLimitPerMinute: number
  supabaseUrl: string | null
  supabaseServiceRole: string | null
  /** Base of the links the API hands out: share page /s/:slug and editor /c/:id. */
  publicWebUrl: string
}

const DEFAULT_RATE_LIMIT = 10
const DEFAULT_PORT = 3000
const DEFAULT_WEB_URL = 'https://zene.pluver.com'

function positiveInt(value: string | undefined, fallback: number): number {
  const n = Number(value)
  return Number.isInteger(n) && n > 0 ? n : fallback
}

// The Spanish names (CORS_ORIGENES, LIMITE_POR_MINUTO) are still accepted as a fallback.
export function readConfig(env: NodeJS.ProcessEnv, buildId: string): Config {
  return {
    port: positiveInt(env.PORT, DEFAULT_PORT),
    buildId: env.BUILD_ID?.trim() || buildId,
    corsOrigins: (env.CORS_ORIGINS ?? env.CORS_ORIGENES ?? '')
      .split(',')
      .map((o) => o.trim())
      .filter(Boolean),
    rateLimitPerMinute: positiveInt(env.RATE_LIMIT_PER_MINUTE ?? env.LIMITE_POR_MINUTO, DEFAULT_RATE_LIMIT),
    supabaseUrl: env.SUPABASE_URL?.trim() || null,
    supabaseServiceRole: env.SUPABASE_SERVICE_ROLE_KEY?.trim() || null,
    publicWebUrl: (env.PUBLIC_WEB_URL?.trim() || DEFAULT_WEB_URL).replace(/\/$/, ''),
  }
}
