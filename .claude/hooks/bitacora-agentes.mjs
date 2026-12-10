// Hook PostToolUse de Claude Code (matcher Agent|Task): cada vez que termina un subagente
// agrega una fila a docs/agentes/bitacora.md con la hora local, el agente y la tarea.
// El resultado queda como "terminó, falta revisar" y commit y revisó van vacíos: los completa
// quien integra. NUNCA bloquea: pase lo que pase sale con código 0.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'

const RUTA_BITACORA = join('docs', 'agentes', 'bitacora.md')
const RESULTADO_INICIAL = 'terminó, falta revisar'
const LARGO_MAXIMO_CELDA = 120
const ENCABEZADO = [
  '# Bitácora de agentes',
  '',
  '| Hora | Agente | Tarea | Resultado | Commit | Revisó |',
  '|---|---|---|---|---|---|',
]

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

/** Texto seguro para una celda de tabla Markdown: una línea, sin | sueltos y corto. */
function celda(valor, porDefecto) {
  const texto = typeof valor === 'string' && valor.trim() ? valor : porDefecto
  const limpio = texto.replace(/\s+/g, ' ').replace(/\|/g, '\\|').trim()
  return limpio.length > LARGO_MAXIMO_CELDA ? `${limpio.slice(0, LARGO_MAXIMO_CELDA - 3)}...` : limpio
}

/** Hora local como en la bitácora: "jue 19:40". */
function horaLocal(fecha = new Date()) {
  const dia = new Intl.DateTimeFormat('es-MX', { weekday: 'short' }).format(fecha).replace(/\./g, '')
  const hora = new Intl.DateTimeFormat('es-MX', { hour: '2-digit', minute: '2-digit', hour12: false }).format(fecha)
  return `${dia} ${hora}`
}

/** Inserta la fila al final de la tabla de intervenciones (la que tiene la columna Hora). */
function insertarFila(contenido, fila) {
  const salto = contenido.includes('\r\n') ? '\r\n' : '\n'
  const lineas = contenido.split(/\r?\n/)
  const inicio = lineas.findIndex((linea) => /^\|\s*Hora\s*\|/.test(linea))
  if (inicio < 0) {
    const base = contenido.trimEnd()
    return [base, '', ...ENCABEZADO.slice(2), fila, ''].join(salto)
  }
  let fin = inicio
  while (fin + 1 < lineas.length && lineas[fin + 1].trim().startsWith('|')) fin++
  return [...lineas.slice(0, fin + 1), fila, ...lineas.slice(fin + 1)].join(salto)
}

try {
  const crudo = await leerEntrada()
  // Quita un posible BOM (U+FEFF) por si la entrada llega desde PowerShell.
  const sinBom = crudo.charCodeAt(0) === 0xfeff ? crudo.slice(1) : crudo
  const entrada = JSON.parse(sinBom || '{}')
  const datos = entrada?.tool_input ?? {}
  const fila = `| ${horaLocal()} | ${celda(datos.subagent_type, 'general-purpose')} | ${celda(datos.description, 'sin descripción')} | ${RESULTADO_INICIAL} |  |  |`

  const directorio = process.env.CLAUDE_PROJECT_DIR || entrada?.cwd || process.cwd()
  const ruta = join(directorio, RUTA_BITACORA)
  const actual = existsSync(ruta) ? readFileSync(ruta, 'utf8') : `${ENCABEZADO.join('\n')}\n`
  mkdirSync(dirname(ruta), { recursive: true })
  writeFileSync(ruta, insertarFila(actual, fila), 'utf8')
} catch (error) {
  // La bitácora nunca debe frenar el trabajo. Solo se avisa en stderr.
  process.stderr.write(Buffer.from(`bitacora-agentes: no se pudo escribir la fila (${error?.message ?? error})\n`, 'utf8'))
}
process.exit(0)
