import { existsSync, readFileSync } from 'node:fs'
import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { createTmdbHandler } from './api/tmdb.js'

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  const apk = 'android/app/build/outputs/apk/debug/app-debug.apk'
  const download = '/HAL9000-prueba.apk'
  const hasApk = mode !== 'mobile' && existsSync(apk)
  const handler = createTmdbHandler(() => process.env.TMDB_API_KEY || env.TMDB_API_KEY)
  const middleware = (server) => {
    server.middlewares.use((req, res, next) => {
      if (req.url?.split('?')[0] === '/api/tmdb') return handler(req, res)
      next()
    })
  }
  return {
    define: { 'import.meta.env.ANDROID_DOWNLOAD': JSON.stringify(hasApk ? download : '') },
    plugins: [
      hasApk && {
        name: 'android-download',
        configureServer(server) {
          server.middlewares.use((req, res, next) => {
            if (req.url?.split('?')[0] !== download) return next()
            if (!existsSync(apk)) {
              res.statusCode = 404
              return res.end()
            }
            res.setHeader('Content-Type', 'application/vnd.android.package-archive')
            res.setHeader('Content-Disposition', 'attachment; filename="HAL9000-prueba.apk"')
            res.end(readFileSync(apk))
          })
        },
        generateBundle() {
          this.emitFile({ type: 'asset', fileName: download.slice(1), source: readFileSync(apk) })
        },
      },
      react(),
      tailwindcss(),
      { name: 'local-tmdb-api', configureServer: middleware, configurePreviewServer: middleware },
    ],
  }
})
