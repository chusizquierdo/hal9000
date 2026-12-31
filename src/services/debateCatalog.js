import { topics } from './debateTopics.js'
import { normalizeFeedGenres } from './feedMetadata.js'

const movie = [28,12,16,35,80,99,18,10751,14,36,27,10402,9648,10749,878,10770,53,10752,37]
const tv = [10759,16,35,80,99,18,10751,10762,9648,10763,10764,10765,10766,10767,10768,37]

function genres(ids) {
  return ids.map(id => ({
    id, label:id === 53 ? 'Thriller (suspense)' : normalizeFeedGenres([{id}]).join(' y '),
  })).sort((a,b) => a.label.localeCompare(b.label,'es'))
}

export const filters = {
  movie: [...genres(movie),...topics.movie],
  tv: [...genres(tv),...topics.tv],
  person: [{id:1,label:'Mujeres'},{id:2,label:'Hombres'}],
}

export function filterLabel(type,filter) {
  return filters[type].filter(option => filter.includes(option.id)).map(option => option.label).join(', ')
}

export function catalogEntry(type, item) {
  const person = type === 'person'
  const title = type === 'movie' ? item.title : item.name
  const year = (type === 'movie' ? item.release_date : item.first_air_date)?.slice(0,4)
  // Include the year in the unique name so remakes can compete separately.
  return {
    name: !person && year ? title + ' (' + year + ')' : title,
    tmdb_id: item.id,
    image_path: (person ? item.profile_path : item.poster_path) || null,
    tags: person ? [item.gender] : item.genre_ids || [],
  }
}

export function matchesFilter(entry,filter) {
  return filter.length === 0 || filter.some(id => entry.tags?.includes(id))
}

// Keep pinned positions stable, filling only the gaps from the live ranking.
export function filmStrip(images = [], candidates = []) {
  const used = new Set(images.map(image => image?.image_path))
  const queue = candidates.filter(c => {
    if (!c.image_path || used.has(c.image_path)) return false
    used.add(c.image_path)
    return true
  })
  return [0,1,2].map(i => images[i] || queue.shift())
}
