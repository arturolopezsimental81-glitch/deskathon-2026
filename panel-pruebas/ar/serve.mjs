// Serves panel-pruebas/ar/dist/ on 0.0.0.0:8099 (plain HTTP). Android AR needs HTTPS,
// so put a tunnel or the VPS in front of it; this only serves the files.
import { createServer } from 'node:http'
import { readFile } from 'node:fs/promises'
import { fileURLToPath } from 'node:url'
import path from 'node:path'

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), 'dist')
const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.glb': 'model/gltf-binary' }
createServer(async (req, res) => {
  const name = req.url === '/' ? 'index.html' : path.basename(String(req.url).split('?')[0])
  try {
    const body = await readFile(path.join(root, name))
    res.writeHead(200, { 'content-type': types[path.extname(name)] ?? 'application/octet-stream' })
    res.end(body)
  } catch {
    res.writeHead(404).end('no encontrado')
  }
}).listen(8099, '0.0.0.0', () => console.log('http://localhost:8099'))
