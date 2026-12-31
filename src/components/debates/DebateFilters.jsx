import { useState } from 'react'
import { filters } from '../../services/debateCatalog.js'
import { normalizeName } from '../../services/debateNames.js'
import { field } from './ui.js'
import Icon from './Icon.jsx'

const featured = new Set([-9715,-210024,-389245,-4379,-12377,-9672])

export default function DebateFilters({type,filter,locked,change,checking}) {
  const [query,setQuery] = useState('')
  const [group,setGroup] = useState('')
  const options = filters[type]
  const person = type === 'person'
  const groups = [...new Set(options.map(option => option.group).filter(Boolean))]
  const term = normalizeName(query)
  const selected = options.filter(option => filter.includes(option.id))
  const visible = options.filter(option => {
    if (locked) return filter.includes(option.id)
    if (person) return true
    if (term) return normalizeName(option.label).includes(term)
    if (group === 'all') return true
    if (group) return option.group === group
    return !option.group || featured.has(option.id)
  })
  function toggle(id) {
    const next = filter.includes(id) ? filter.filter(value => value !== id) : [...filter,id].sort((a,b) => a-b)
    change(type,next)
  }
  return <fieldset className="mt-4 min-w-0">
    <legend className="font-bold">{person ? 'Género de las personas' : 'Géneros y temas de '+(type === 'movie' ? 'películas' : 'series')}</legend>
    <div className="mt-1 mb-3 flex flex-wrap items-center justify-between gap-2 text-sm text-gray-600">
      <span>{locked ? 'El catálogo y los filtros están fijos porque ya hay candidaturas.' :
        'Puedes marcar varias opciones. Basta con que coincida una. Sin marcas se admite todo el catálogo.'}</span>
      {!locked && <button type="button" disabled={!filter.length} className="font-bold text-blue-700 enabled:hover:underline disabled:opacity-50"
        onClick={() => change(type,[])}>Quitar filtros</button>}
    </div>
    {!person && !locked && <>
      <div className="mb-3 grid gap-2 sm:grid-cols-[1.4fr_1fr]">
        <label className="relative min-w-0">
          <span className="absolute top-3.5 left-3 text-gray-500"><Icon name="search" /></span>
          <input type="search" aria-label="Buscar género o tema" className={field+' pl-10'}
            placeholder="Buscar entre las opciones…" value={query} onChange={e => setQuery(e.target.value)}
            onKeyDown={e => { if (e.key === 'Enter') e.preventDefault() }} />
        </label>
        <select className={field} aria-label="Grupo de géneros y temas" value={term ? 'all' : group}
          onChange={e => {setGroup(e.target.value); setQuery('')}}>
          <option value="">Géneros y destacados</option>
          <option value="all">Todos los grupos ({options.length})</option>
          {groups.map(name => <option key={name}>{name}</option>)}
        </select>
      </div>
      {selected.length > 0 && <div className="mb-3 flex flex-wrap items-center gap-1.5" aria-label="Filtros elegidos">
        <strong className="mr-1 text-xs text-gray-600">Selección ({selected.length})</strong>
        {selected.map(({id,label}) => <button key={id} type="button" aria-label={'Quitar '+label} onClick={() => toggle(id)}
          className="inline-flex items-center gap-2 rounded-full bg-blue-700 px-3 py-1.5 text-xs font-bold text-white hover:bg-blue-800">
          {label} <span aria-hidden>×</span>
        </button>)}
      </div>}
    </>}
    {checking && <p role="status">Comprobando las etiquetas de las imágenes…</p>}
    {!visible.length && <span className="text-gray-600">{locked ? 'Sin filtro' : 'No hay coincidencias. Prueba con otra palabra.'}</span>}
    <div key={term || group} className="flex max-h-72 flex-wrap gap-2 overflow-y-auto p-1">
      {visible.map(({id,label}) => <label key={id}
        className={'flex items-center gap-2 rounded-xl border px-3 py-2 font-semibold transition-colors focus-within:ring-2 focus-within:ring-blue-500 ' +
          (locked ? 'cursor-default ' : 'cursor-pointer hover:border-blue-600 ') +
          (filter.includes(id) ? 'border-blue-600 bg-blue-50 text-blue-700' : 'border-gray-200 text-gray-600')}>
        <input type="checkbox" className="size-4 accent-blue-700" checked={filter.includes(id)}
          onChange={() => toggle(id)} value={id} />
        {label}
      </label>)}
    </div>
  </fieldset>
}
