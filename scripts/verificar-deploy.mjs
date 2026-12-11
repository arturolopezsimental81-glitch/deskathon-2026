// Confirma que la web y la API publicadas tienen la misma huella que el código local.
// Uso: pnpm verificar-deploy -- https://zene.pluver.com https://api-zene.pluver.com

import { calcularBuildId } from './build-id.mjs'

const [web = 'https://zene.pluver.com', api = 'https://api-zene.pluver.com'] = process.argv.slice(2)
const esperada = calcularBuildId(new URL('../', import.meta.url))
const TIEMPO_MS = 15_000

async function huella(url, campo) {
  try {
    const r = await fetch(url, { signal: AbortSignal.timeout(TIEMPO_MS), cache: 'no-store' })
    if (!r.ok) return { error: `respondió ${r.status}` }
    const json = await r.json()
    return { valor: json[campo] }
  } catch (e) {
    return { error: e instanceof Error ? e.message : String(e) }
  }
}

const revisiones = [
  ['web', `${web.replace(/\/$/, '')}/version.json`],
  ['api', `${api.replace(/\/$/, '')}/api/salud`],
]

let todoBien = true
console.log(`Huella esperada: ${esperada}`)
for (const [nombre, url] of revisiones) {
  const r = await huella(url, 'build_id')
  const bien = r.valor === esperada
  todoBien &&= bien
  const detalle = r.error ? `sin respuesta (${r.error})` : `publicada ${r.valor}`
  console.log(`${bien ? '✓' : '✗'} ${nombre}: ${detalle} · ${url}`)
}
process.exit(todoBien ? 0 : 1)
