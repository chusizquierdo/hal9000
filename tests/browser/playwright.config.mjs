import {defineConfig} from '@playwright/test'
import {fileURLToPath} from 'node:url'

const baseURL = 'http://127.0.0.1:4173'
export default defineConfig({
  workers: 4,
  testDir: '.',
  testMatch: '**/*.spec.mjs',
  timeout: 30000,
  reporter: [
    ['json', {outputFile:'../../test-results/summary.json'}],
    ['list'],
    ['html', {open:'never'}]
  ],
  use: {
    baseURL,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    serviceWorkers: 'block'
  },
  projects: [
    {name:'tablet', use:{viewport:{width:820,height:1180},isMobile:true,hasTouch:true}},
    {name:'desktop', use:{viewport:{width:1440,height:900}}},
    {name:'mobile', use:{viewport:{width:390,height:844},isMobile:true,hasTouch:true}}
  ],
  webServer: {
    cwd: fileURLToPath(new URL('../..', import.meta.url)),
    command: 'VITE_SUPABASE_URL=https://test.invalid VITE_SUPABASE_ANON_KEY=fake VITE_DEBATES_LIVE=true npm run build -- --outDir dist-e2e && VITE_SUPABASE_URL=https://test.invalid TMDB_API_KEY=fake npm run preview -- --outDir dist-e2e --host 127.0.0.1 --port 4173 --strictPort',
    url: baseURL,
    reuseExistingServer: false
  }
})
