// Hook SessionStart de Claude Code: al abrir una sesión en el repo del equipo muestra la nota de
// estado del vault compartido (vault/estado.md) para que el agente arranque con el contexto del
// equipo. Si el vault no está clonado, avisa cómo unirse. Nunca hace git pull solo, para no pisar
// trabajo: solo lo recuerda. Nunca bloquea (siempre sale con código 0).
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'

const MAX_CARACTERES = 6000

const raiz = process.env.CLAUDE_PROJECT_DIR || process.cwd()
const vault = join(raiz, 'vault')
const estado = join(vault, 'estado.md')

function hoyLocal() {
  const d = new Date()
  const dos = (n) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${dos(d.getMonth() + 1)}-${dos(d.getDate())}`
}

const lineas = []
if (!existsSync(vault)) {
  lineas.push(
    '[vault] Este repo no tiene el vault del equipo clonado en vault/.',
    '[vault] Para unirte: pide al agente "lee UNIRSE-AL-VAULT.md y hazlo".',
  )
} else {
  lineas.push(
    '[vault] Contexto compartido del equipo. Antes de trabajar: git pull en el repo y en vault/.',
    `[vault] Al terminar algo que importe, apunta en vault/diario/${hoyLocal()}-<tu-nombre>.md y haz push del vault.`,
  )
  if (existsSync(estado)) {
    const texto = readFileSync(estado, 'utf8')
    lineas.push('', '--- vault/estado.md ---', texto.length > MAX_CARACTERES ? `${texto.slice(0, MAX_CARACTERES)}\n[…recortado]` : texto)
  } else {
    lineas.push('[vault] Falta vault/estado.md. El líder lo crea en /kit-hackaton:preparar.')
  }
}

process.stdout.write(`${lineas.join('\n')}\n`)
process.exit(0)
