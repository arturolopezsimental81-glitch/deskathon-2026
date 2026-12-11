// Builds two loadable panel folders (sdk 6 and sdk 8) into panel-pruebas/cubo/dist/.
import { build } from 'esbuild'
import { cp, mkdir, rm, writeFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import path from 'node:path'

const here = path.dirname(fileURLToPath(import.meta.url))
const dist = path.join(here, 'dist')
await rm(dist, { recursive: true, force: true })

const action = {
  name: 'probe_webgl',
  description: 'Tries to create a WebGL context, draws a cube and reports what happened.',
  kind: 'read',
  input: { type: 'object' },
  output: {
    type: 'object',
    properties: {
      webgl: { type: 'boolean' },
      renderer: { type: 'string', maxLength: 200 },
      pixel: { type: 'string', maxLength: 32 },
      place: { type: 'string', maxLength: 32 },
      frames: { type: 'number' },
    },
    required: ['webgl'],
  },
}

for (const sdk of [6, 8]) {
  const dir = path.join(dist, `cubo-sdk${sdk}`)
  await mkdir(dir, { recursive: true })
  await build({
    entryPoints: [path.join(here, 'src/cubo.js')],
    bundle: true,
    format: 'esm',
    minify: true,
    target: 'es2022',
    outfile: path.join(dir, 'cubo.js'),
  })
  await cp(path.join(here, 'index.html'), path.join(dir, 'index.html'))
  const agent = { actions: [action] }
  // agent.summary needs sdk 8 or later.
  if (sdk >= 8) agent.summary = 'WebGL probe: draws a cube and reports whether it rendered.'
  const manifest = {
    schema: 1,
    id: `zene-prueba-cubo-sdk${sdk}`,
    name: `Zene cubo sdk ${sdk}`,
    version: '0.0.1',
    description: 'Prueba de WebGL dentro de un panel de Deska.',
    author: 'Claudepeteros Inc.',
    permissions: ['agent'],
    sdk,
    contributes: { panel: { entry: 'index.html', size: { width: 360, height: 360 } } },
    agent,
  }
  await writeFile(path.join(dir, 'panel.json'), JSON.stringify(manifest, null, 2) + '\n')
}
console.log('Listo: panel-pruebas/cubo/dist/cubo-sdk6 y cubo-sdk8')
