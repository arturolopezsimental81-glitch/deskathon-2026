// Configuración de la API desde variables de entorno. Los secretos nunca se imprimen.

export interface Config {
  puerto: number
  buildId: string
  corsOrigenes: string[]
  limitePorMinuto: number
  supabaseUrl: string | null
  supabaseServiceRole: string | null
}

const LIMITE_POR_DEFECTO = 10
const PUERTO_POR_DEFECTO = 3000

function entero(valor: string | undefined, porDefecto: number): number {
  const n = Number(valor)
  return Number.isInteger(n) && n > 0 ? n : porDefecto
}

export function leerConfig(env: NodeJS.ProcessEnv, buildId: string): Config {
  return {
    puerto: entero(env.PORT, PUERTO_POR_DEFECTO),
    buildId: env.BUILD_ID?.trim() || buildId,
    corsOrigenes: (env.CORS_ORIGENES ?? '')
      .split(',')
      .map((o) => o.trim())
      .filter(Boolean),
    limitePorMinuto: entero(env.LIMITE_POR_MINUTO, LIMITE_POR_DEFECTO),
    supabaseUrl: env.SUPABASE_URL?.trim() || null,
    supabaseServiceRole: env.SUPABASE_SERVICE_ROLE_KEY?.trim() || null,
  }
}
