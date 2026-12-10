// Hook PreToolUse de Claude Code: antes de cualquier `git commit` corre `npm run revisar`
// (typecheck, lint y pruebas). Si algo falla, bloquea el commit con código 2 y explica qué falló.
// Cualquier otro comando pasa con código 0.
//
// Solo dispara con `git [opciones globales] commit` al INICIO de un comando: al principio de la
// línea o después de &&, ||, ; o |. Así `git log --grep commit` o `echo "git commit"` pasan.
import { spawnSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'

const SEPARADOR = String.raw`(?:^|&&|\|\|?|;|\n)`
// Variables de entorno antes del comando, por ejemplo GIT_AUTHOR_NAME=x git commit.
const VARIABLES = String.raw`(?:[A-Za-z_]\w*=\S*\s+)*`
const VALOR = String.raw`(?:"[^"]*"|'[^']*'|\S+)`
// Opciones globales de git: -C ruta, -c clave=valor, --no-pager, --git-dir=ruta, -P...
const OPCION_GLOBAL = String.raw`(?:-[Cc]\s+${VALOR}|--?[A-Za-z][\w-]*(?:=${VALOR})?)`
const RE_GIT_COMMIT = new RegExp(
  String.raw`${SEPARADOR}\s*${VARIABLES}git(?:\s+${OPCION_GLOBAL})*\s+commit(?![\w-])`,
)
const LINEAS_DE_SALIDA = 40

function leerEntrada() {
  return new Promise((resolver) => {
    let datos = ''
    process.stdin.setEncoding('utf8')
    process.stdin.on('data', (trozo) => {
      datos += trozo
    })
    process.stdin.on('end', () => resolver(datos))
    process.stdin.on('error', () => resolver(datos))
  })
}

function escribirError(texto) {
  process.stderr.write(Buffer.from(`${texto}\n`, 'utf8'))
}

function ultimasLineas(texto, cuantas) {
  return texto.replace(/\r\n/g, '\n').trimEnd().split('\n').slice(-cuantas).join('\n')
}

const crudo = await leerEntrada()
let comando = ''
try {
  // Quita un posible BOM por si la entrada llega desde PowerShell.
  const entrada = JSON.parse(crudo.replace(/^\uFEFF/, '') || '{}')
  comando = typeof entrada?.tool_input?.command === 'string' ? entrada.tool_input.command : ''
} catch {
  // Si la entrada no es JSON no hay nada que revisar: se deja pasar.
  process.exit(0)
}

if (!RE_GIT_COMMIT.test(comando)) process.exit(0)

// Los commits del vault del equipo (repo aparte, solo notas) no necesitan revisar el código.
const RE_COMMIT_DEL_VAULT = /(?:git\s+-C\s+["']?(?:\.\/)?vault["']?[\s/]|cd\s+["']?(?:\.\/)?vault["']?\s*(?:&&|;))/
if (RE_COMMIT_DEL_VAULT.test(comando)) process.exit(0)

const directorio = process.env.CLAUDE_PROJECT_DIR || process.cwd()

// Al arrancar un evento sin código previo todavía no hay package.json ni script "revisar":
// mientras no existan, el commit pasa. En cuanto el proyecto los tenga, el hook los exige.
function tieneScriptRevisar(carpeta) {
  try {
    const paquete = JSON.parse(readFileSync(join(carpeta, 'package.json'), 'utf8'))
    return typeof paquete?.scripts?.revisar === 'string'
  } catch {
    return false
  }
}
if (!tieneScriptRevisar(directorio)) process.exit(0)

const resultado = spawnSync('npm run revisar', {
  cwd: directorio,
  shell: true,
  encoding: 'utf8',
  env: { ...process.env, FORCE_COLOR: '0', NO_COLOR: '1' },
  maxBuffer: 20 * 1024 * 1024,
})

if (resultado.error) {
  escribirError(`No se pudo correr "npm run revisar": ${resultado.error.message}`)
  process.exit(2)
}

if (resultado.status !== 0) {
  const salida = `${resultado.stdout ?? ''}\n${resultado.stderr ?? ''}`
  escribirError(
    [
      'Commit bloqueado: "npm run revisar" falló (typecheck, lint o pruebas).',
      'Corrige lo siguiente y vuelve a intentar el commit:',
      '',
      ultimasLineas(salida, LINEAS_DE_SALIDA),
    ].join('\n'),
  )
  process.exit(2)
}

process.exit(0)
