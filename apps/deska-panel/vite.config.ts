import react from '@vitejs/plugin-react'
import { readFileSync } from 'node:fs'
import { defineConfig, type Plugin } from 'vite'
import { panelManifest } from './src/actions.ts'

const { version } = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8')) as { version: string }

// dist/ is the folder Deska loads ("Load a folder"): index.html, the scripts and panel.json.
function deskaPanel(): Plugin {
  return {
    name: 'zene-deska-panel',
    apply: 'build',
    // The panel runs in an opaque origin: CORS-mode script loads (crossorigin) are not needed there.
    transformIndexHtml: (html) => html.replaceAll(' crossorigin', ''),
    generateBundle() {
      this.emitFile({ type: 'asset', fileName: 'panel.json', source: JSON.stringify(panelManifest(version), null, 2) + '\n' })
    },
  }
}

export default defineConfig({
  plugins: [react(), deskaPanel()],
  // Relative paths: Deska serves the folder under its own root.
  base: './',
  build: {
    target: 'es2022',
    // The preload helper uses <link rel=modulepreload> and fetch; plain dynamic import is enough here.
    modulePreload: false,
    // No sourcemaps or inlined data URLs beyond Vite's default: only .html, .js, .css and .json ship.
    assetsInlineLimit: 0,
    // three.js and React make one ~1.2 MB script, well under Deska's 20 MB for the package.
    chunkSizeWarningLimit: 2000,
  },
})
