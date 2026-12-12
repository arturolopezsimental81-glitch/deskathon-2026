// One real Meshy piece, without Supabase: asks Meshy, waits, downloads and imports the model the way the
// worker does, and saves both files in a folder to look at. Costs about 5 credits (meshy-t2.5, no texture).
//
// Run from apps/worker. `env -u` drops any personal MESHY_API_KEY of the machine, because a variable
// already in the environment wins over --env-file, and this test must use the key dedicated to Zene:
//   env -u MESHY_API_KEY node --env-file=../../.env.local --experimental-strip-types scripts/try-meshy.ts <out-folder> ["description"] [w d height #color]

import { mkdir, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { meshyClient } from '../src/meshy-client.ts'
import { importMeshyGlb } from '../src/meshy-import.ts'
import { meshyPrompt } from '../src/missing-piece.ts'

const POLL_LIMIT_MS = 15 * 60_000
const [outDir, name = 'Reclining Chac Mool stone statue holding a bowl', w = '2', d = '1', height = '1.2', color = '#b8a98a'] = process.argv.slice(2)
const key = process.env.MESHY_API_KEY?.trim()
if (!outDir) {
  console.error('Usage: try-meshy.ts <out-folder> ["description"] [w d height #color]')
  process.exit(1)
}
if (!key) {
  console.error('MESHY_API_KEY is empty in .env.local')
  process.exit(1)
}

const client = meshyClient(key)
const started = Date.now()
const prompt = meshyPrompt(name)
console.log(`Prompt: ${prompt}`)
const taskId = await client.createTask(prompt)
console.log(`Task ${taskId} created`)

let task = await client.getTask(taskId)
while (task.status === 'PENDING' || task.status === 'IN_PROGRESS') {
  if (Date.now() - started > POLL_LIMIT_MS) throw new Error('Meshy took more than 15 minutes')
  await new Promise((r) => setTimeout(r, client.pollDelayMs()))
  task = await client.getTask(taskId)
  console.log(`${Math.round((Date.now() - started) / 1000)} s: ${task.status} ${task.progress}%`)
}
if (task.status !== 'SUCCEEDED' || !task.glbUrl) throw new Error(`Meshy task ended ${task.status}: ${task.error ?? 'no .glb'}`)

const raw = await client.download(task.glbUrl)
const footprint = { w: Number(w), d: Number(d), height: Number(height) }
const piece = await importMeshyGlb(raw, footprint, color)
await mkdir(outDir, { recursive: true })
await writeFile(join(outDir, 'meshy-raw.glb'), raw)
await writeFile(join(outDir, 'meshy-piece.glb'), piece.bytes)
console.log(
  JSON.stringify(
    {
      seconds: Math.round((Date.now() - started) / 1000),
      credits: task.credits,
      raw_bytes: raw.byteLength,
      piece_bytes: piece.bytes.byteLength,
      triangles: piece.triCount,
      height_m: piece.heightM,
      footprint,
    },
    null,
    2,
  ),
)
