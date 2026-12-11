import react from '@vitejs/plugin-react'
import { defineConfig, type Plugin } from 'vite'
import { calcularBuildId } from '../../scripts/build-id.mjs'

const buildId = process.env.VITE_BUILD_ID?.trim() || calcularBuildId(new URL('../../', import.meta.url))

// Publica la huella del código en /version.json para que `pnpm verificar-deploy` la compare.
function versionJson(): Plugin {
  return {
    name: 'zene-version-json',
    generateBundle() {
      this.emitFile({
        type: 'asset',
        fileName: 'version.json',
        source: JSON.stringify({ servicio: 'web', build_id: buildId }),
      })
    },
  }
}

export default defineConfig({
  plugins: [react(), versionJson()],
  define: {
    'import.meta.env.VITE_BUILD_ID': JSON.stringify(buildId),
  },
})
