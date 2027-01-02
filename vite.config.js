import deployment from './vercel.json' with {type:'json'}
import { legacyCss } from './scripts/legacy-css.mjs'
import { statSync } from 'node:fs'
import { androidHandler, partSize } from './api/android.js'
import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { createTmdbHandler } from './api/tmdb.js'
import { scoresDev } from './server/scoresDev.mjs'
import { debateDev } from './server/debateDev.mjs'

export default defineConfig(({ mode, command, isPreview }) => {
  const env = loadEnv(mode, process.cwd(), '')
  const android = androidHandler(env)
  const localScores = command === 'serve' && !isPreview && env.VITE_CINEMA_GAME_SCORES !== 'true'
  const localDebates = command === 'serve' && !isPreview && env.VITE_DEBATES_LIVE !== 'true'
  const handler = createTmdbHandler(() => process.env.TMDB_API_KEY || env.TMDB_API_KEY, () => env.VERCEL_ENV === 'preview')
  const middleware = (server) => {
    server.middlewares.use((req, res, next) => {
      if (req.url?.split('?')[0] === '/api/android') return android(req, res)
      if (req.url?.split('?')[0] === '/api/tmdb') return handler(req, res)
      next()
    })
  }
  return {
    // El paquete contiene 12 bytes de IV y 16 de etiqueta GCM.
    define: {
      'import.meta.env.LOCAL_GAME_SCORES': localScores,
      'import.meta.env.LOCAL_DEBATES': localDebates,
      'import.meta.env.DEBATES_ENABLED': localDebates || env.VITE_DEBATES_LIVE === 'true',
      'import.meta.env.CATALOG_PREVIEW': env.VERCEL_ENV === 'preview',
      'import.meta.env.APK_PARTS': Math.ceil((statSync('packages/android.bin').size - 28) / partSize)
    },
    server: { fs: { deny: ['.env', '.env.*', '*.{crt,pem,apk}', '**/.git/**', '**/*.apk'] } },
    plugins: [
      react(),
      tailwindcss(),
      legacyCss(),
      localDebates && debateDev(env),
      localScores && scoresDev(env),
      { name: 'local-tmdb-api', configureServer: middleware, configurePreviewServer(server) {
        server.middlewares.use((req,res,next) => {
          for (const {key,value} of deployment.headers[0].headers) {
            // Local preview uses HTTP. WebKit otherwise upgrades even loopback assets.
            const local = value.replace('; upgrade-insecure-requests','')
            res.setHeader(key, env.VITE_SUPABASE_URL === 'https://test.invalid'
              ? local.replace('https://*.supabase.co','https://test.invalid') : local)
          }
          next()
        })
        middleware(server)
      } },
    ],
  }
})
