import { tmdbUrl, fetchCatalog } from '../services/tmdb.js'

export function shuffle(items) {
  const copy = [...items]
  for (let i=copy.length-1; i>0; i--) {
    const j = Math.floor(Math.random()*(i+1))
    ;[copy[i],copy[j]] = [copy[j],copy[i]]
  }
  return copy
}

export async function catalog(path, signal) {
  const res = await fetchCatalog(tmdbUrl(path), {signal})
  if (!res.ok) throw new Error('Catálogo no disponible')
  return res.json()
}

export const photo = (path, size='w342') => path ? 'https://image.tmdb.org/t/p/'+size+path : null

// TMDB puede colocar una secuela o un documental antes del título buscado.
export function matchTitle(results, title) {
  const match = text => text?.localeCompare(title,'es',{sensitivity:'base',ignorePunctuation:true})===0
  return results?.find(m=>match(m.title)||match(m.original_title)) || results?.[0]
}
