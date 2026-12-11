import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig, type Plugin } from 'vite'
import { computeBuildId } from '../../scripts/build-id.mjs'

const buildId = process.env.VITE_BUILD_ID?.trim() || computeBuildId(new URL('../../', import.meta.url))

// Publishes the build id at /version.json so `pnpm verificar-deploy` can compare it.
function versionJson(): Plugin {
  return {
    name: 'zene-version-json',
    generateBundle() {
      this.emitFile({
        type: 'asset',
        fileName: 'version.json',
        source: JSON.stringify({ service: 'web', build_id: buildId }),
      })
    },
  }
}

export default defineConfig({
  plugins: [react(), tailwindcss(), versionJson()],
  define: {
    'import.meta.env.VITE_BUILD_ID': JSON.stringify(buildId),
  },
})
