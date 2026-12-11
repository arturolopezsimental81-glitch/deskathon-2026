// Huella del código: hash de los archivos fuente de apps/ y packages/.
// La calcula cada build, la muestra la web en /version.json y la devuelve /api/salud.
// Uso: node scripts/build-id.mjs   (imprime la huella que debe estar publicada)

import { createHash } from 'node:crypto'
import { readdirSync, readFileSync, statSync } from 'node:fs'
import { join, relative, sep } from 'node:path'
import { fileURLToPath } from 'node:url'

const CARPETAS = ['apps', 'packages']
const IGNORAR = new Set(['node_modules', 'dist', '.tmp', 'coverage', '.turbo'])
const LARGO_HUELLA = 8

function archivos(dir) {
  const salida = []
  for (const nombre of readdirSync(dir)) {
    if (IGNORAR.has(nombre)) continue
    const ruta = join(dir, nombre)
    if (statSync(ruta).isDirectory()) salida.push(...archivos(ruta))
    else salida.push(ruta)
  }
  return salida
}

/** @param {string | URL} raiz carpeta raíz del repo */
export function calcularBuildId(raiz) {
  const base = raiz instanceof URL ? fileURLToPath(raiz) : raiz
  const hash = createHash('sha256')
  const lista = CARPETAS.flatMap((c) => {
    try {
      return archivos(join(base, c))
    } catch {
      return []
    }
  })
    .map((ruta) => ({ ruta, rel: relative(base, ruta).split(sep).join('/') }))
    .sort((a, b) => (a.rel < b.rel ? -1 : 1))
  for (const { ruta, rel } of lista) {
    // Saltos de línea normalizados: la huella es igual en Windows y en el contenedor.
    const contenido = readFileSync(ruta).toString('latin1').replace(/\r\n/g, '\n')
    hash.update(rel).update('\0').update(contenido, 'latin1').update('\0')
  }
  return hash.digest('hex').slice(0, LARGO_HUELLA)
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  console.log(calcularBuildId(new URL('../', import.meta.url)))
}
