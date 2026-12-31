import { fetchCatalog, tmdbUrl } from './tmdb.js'
import { topicTags } from './debateTopics.js'
import { matchesFilter } from './debateCatalog.js'

// Only fetch keywords when a title hasn't already matched a selected genre.
// Cache successful lookups across header and proposal searches, including misses.
const cache = new Map()
async function loadTags(type,id,signal) {
  const key = type+'/'+id
  const cached = cache.get(key)
  if (cached && Date.now() < cached.until) return cached.tags
  const response = await fetchCatalog(tmdbUrl(key+'/keywords?debate=1'),{signal})
  if (!response.ok) throw new Error('No se pudieron consultar las etiquetas')
  const data = await response.json()
  const keywords = type === 'movie' ? data.keywords : data.results
  const tags = topicTags(type,keywords.map(keyword => keyword.id))
  if (cache.size >= 400) cache.delete(cache.keys().next().value)
  cache.set(key,{tags,until:Date.now()+30*60*1000})
  return tags
}

export async function resolveTopics(type,entries,filter,signal) {
  if (type === 'person' || !filter.some(id => id < 0)) return {entries,partial:false}
  const resolved = [...entries]
  const queue = entries.flatMap((entry,index) => entry && !matchesFilter(entry,filter) ? [index] : [])
  let partial = false
  async function worker() {
    while (queue.length && !signal?.aborted) {
      const index = queue.shift()
      const entry = entries[index]
      try {
        const tags = await loadTags(type,entry.tmdb_id,signal)
        resolved[index] = {...entry,tags:[...entry.tags.filter(id => id > 0),...tags]}
      } catch {
        if (signal?.aborted) return
        partial = true
      }
    }
  }
  await Promise.all(Array.from({length:Math.min(4,queue.length)},worker))
  return {entries:resolved,partial}
}
