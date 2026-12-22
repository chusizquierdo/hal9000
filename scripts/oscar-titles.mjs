// Actualiza el índice fuera de la aplicación. La clave de TMDB nunca se incluye en el cliente.
import { readFile, writeFile } from 'node:fs/promises'
import { setTimeout as wait } from 'node:timers/promises'
import { createClient } from '@supabase/supabase-js'
import { loadEnv } from 'vite'

const env = loadEnv('development', process.cwd(), ['TMDB_', 'VITE_SUPABASE_'])
if (!env.TMDB_API_KEY) throw new Error('Falta TMDB_API_KEY')
const api = createClient(env.VITE_SUPABASE_URL, env.VITE_SUPABASE_ANON_KEY)
const destination = new URL('../src/data/oscarTitles.json', import.meta.url)
const previous = await readFile(destination, 'utf8').then(JSON.parse).catch(error => {
  if (error.code === 'ENOENT') return {}
  throw error
})
const films = new Map()
for (let offset = 0; ; ) {
  const { data, error, count } = await api.from('historic_oscars')
    .select('FilmId,Film', {count:'exact'}).eq('Winner', 'True').not('FilmId','is',null)
    .order('FilmId').order('Film').range(offset, offset + 499)
  if (error) throw error
  for (const row of data) {
    const names = row.Film.split('|')
    row.FilmId.split('|').forEach((id, i) => {
      if (/^tt\d+$/.test(id)) films.set(id, names[i])
    })
  }
  offset += data.length
  if (offset >= count) break
  if (!data.length) throw new Error('Página vacía en el histórico')
}
if (!films.size) throw new Error('El archivo no contiene películas')

async function lookup(id, language) {
  const url = new URL('https://api.themoviedb.org/3/find/' + id)
  url.search = new URLSearchParams({language, external_source:'imdb_id', api_key: env.TMDB_API_KEY})
  for (let attempt = 0; attempt < 4; attempt++) {
    const res = await fetch(url, {redirect:'error', signal:AbortSignal.timeout(12000)}).catch(() => null)
    if (res?.ok) {
      const { movie_results: movies } = await res.json()
      return movies.length === 1 ? movies[0] : null
    }
    if (res && res.status !== 429 && res.status < 500) throw new Error('TMDB HTTP ' + res.status)
    await wait(1000 * 2 ** attempt)
  }
  throw new Error('No se pudo consultar ' + id)
}

const output = {}
const missing = []
const ids = [...films.keys()].sort()
const refresh = process.argv.includes('--refresh')
for (let i = 0; i < ids.length; i += 5) {
  const batch = ids.slice(i, i + 5)
  await Promise.all(batch.map(async id => {
    if (!refresh && previous[id]) {
      output[id] = previous[id]
      return
    }
    const es = await lookup(id, 'es-ES')
    if (!es) {
      missing.push([id, films.get(id)])
      return
    }
    const english = es.original_language === 'en' ? es.original_title : (await lookup(id, 'en-US'))?.title
    output[id] = {es:es.title}
    if (english && english !== films.get(id) && english !== es.title) output[id].en = english
  }))
  if ((i + 5) % 200 === 0) console.log(i + 5, '/', ids.length)
  if (refresh || batch.some(id => !previous[id])) await wait(350)
}
const lines = Object.keys(output).sort().map(id => '  "' + id + '": ' + JSON.stringify(output[id]))
await writeFile(destination, '{\n' + lines.join(',\n') + '\n}\n')
console.log(lines.length, 'películas. Sin correspondencia única en TMDB', missing)
