import { legacyCss } from './scripts/legacy-css.mjs'
import { statSync } from 'node:fs'
import { androidHandler, partSize } from './api/android.js'
import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { createTmdbHandler } from './api/tmdb.js'

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  const android = androidHandler(env)
  const handler = createTmdbHandler(() => process.env.TMDB_API_KEY || env.TMDB_API_KEY)
  const middleware = (server) => {
    server.middlewares.use((req, res, next) => {
      if (req.url?.split('?')[0] === '/api/android') return android(req, res)
      if (req.url?.split('?')[0] === '/api/tmdb') return handler(req, res)
      next()
    })
  }
  return {
    // El paquete contiene 12 bytes de IV y 16 de etiqueta GCM.
    define: { 'import.meta.env.APK_PARTS': Math.ceil((statSync('packages/android.bin').size - 28) / partSize) },
    server: { fs: { deny: ['.env', '.env.*', '*.{crt,pem,apk}', '**/.git/**', '**/*.apk'] } },
    plugins: [
      react(),
      tailwindcss(),
      legacyCss(),
      { name: 'local-tmdb-api', configureServer: middleware, configurePreviewServer: middleware },
    ],
  }
})
