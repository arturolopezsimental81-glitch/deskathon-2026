import { calcularBuildId } from '../../../scripts/build-id.mjs'
import { crearApp } from './app.ts'
import { leerConfig } from './config.ts'

const raiz = new URL('../../../', import.meta.url)
const config = leerConfig(process.env, calcularBuildId(raiz))
const app = await crearApp(config)

try {
  await app.listen({ port: config.puerto, host: '0.0.0.0' })
  console.log(`API de Zene en el puerto ${config.puerto}, huella ${config.buildId}`)
} catch (error) {
  console.error('No se pudo iniciar la API', error)
  process.exit(1)
}
