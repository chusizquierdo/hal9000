import { useEffect, useState } from 'react'
import { fetchCatalog, tmdbUrl } from '../../services/tmdb.js'
import { resolveTopics } from '../../services/debateKeywords.js'
import { catalogEntry, matchesFilter } from '../../services/debateCatalog.js'

export default function useCatalog(type,filter,imagesOnly = false, includeBackdrop = false) {
  const [text,setText] = useState('')
  const [selected,setSelected] = useState(null)
  const [page,setPage] = useState(1)
  const [result,setResult] = useState(null)
  const query = text.trim().replace(/\s+/g,' ')
  const searching = !selected && query.length >= 2
  useEffect(() => {
    if (!searching) return
    const controller = new AbortController()
    const {signal} = controller
    const timer = setTimeout(async () => {
      let entries, next = false, unavailable = false
      try {
        const path = 'search/' + type + '?language=es-ES&query=' + encodeURIComponent(query) + '&page=' + page
        const response = await fetchCatalog(tmdbUrl(path),{signal})
        if (!response.ok) throw new Error()
        const data = await response.json()
        entries = data.results.map(item => {
          const entry = catalogEntry(type,item)
          if (includeBackdrop) entry.backdrop_path = item.backdrop_path || null
          return entry
        })
        next = page < Math.min(data.total_pages,500)
      } catch {
        if (signal.aborted) return
        unavailable = true
        entries = []
      }
      if (signal.aborted) return
      if (imagesOnly) entries = entries.filter(entry => entry.image_path)
      const resolved = unavailable ? {entries} : await resolveTopics(type,entries,filter,signal)
      entries = resolved.entries.filter(entry => matchesFilter(entry,filter))
      if (!signal.aborted) setResult({type,filter,query,page,entries,next,unavailable,partial:resolved.partial})
    },filter.some(id => id < 0) ? 450 : 300)
    return () => { clearTimeout(timer); controller.abort() }
  },[searching,type,filter,query,page,imagesOnly,includeBackdrop])

  const search = searching && result?.type === type && result.filter === filter &&
    result.query === query && result.page === page ? result : null
  function change(text) {
    setText(text)
    setSelected(null)
    setPage(1)
  }
  function pick(entry) {
    setSelected(entry)
    setText(entry.name)
  }
  return {type,filter,imagesOnly,text,query,change,selected,pick,search,page,setPage,pending:searching && !search}
}
