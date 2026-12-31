import { filterLabel } from '../../services/debateCatalog.js'
import { existingCandidate } from '../../services/debateNames.js'
import { catalogs, field, secondary } from './ui.js'
import Icon from './Icon.jsx'
import Artwork from './Artwork.jsx'

export default function CatalogSearch({ lookup, candidates = [], images = [], onPick, mustSelect = false }) {
  const {type,filter,text,change,imagesOnly,selected,search,pending,page,setPage} = lookup
  return <>
    <label className="block font-bold">{catalogs[type].search}
      {filter.length > 0 && <span className="ml-2 text-blue-700">· {filter.length > 5 ? filter.length+' filtros' : filterLabel(type,filter)}</span>}
      <span className="relative mt-2 block">
        <span className="absolute top-3 left-3 text-gray-500"><Icon name="search" /></span>
        <input className={field + ' pl-10'} maxLength={160} value={text} placeholder={catalogs[type].placeholder}
          autoFocus={imagesOnly} onKeyDown={e => { if ((imagesOnly || mustSelect) && e.key === 'Enter') e.preventDefault() }}
          onChange={e => change(e.target.value)} />
      </span>
    </label>
    {selected && <div className="flex items-center gap-2 font-semibold"><Artwork small entry={selected} />{selected.name} · TMDB</div>}
    {(pending || search) && <div aria-live="polite">
      {pending && (filter.some(id => id < 0) ? 'Consultando títulos y etiquetas de TMDB…' : 'Buscando…')}
      {search?.partial && <p>TMDB no devolvió todas las etiquetas. Puede que falten resultados.</p>}
      {search?.unavailable && <p>TMDB no está disponible. {
        filter.length || imagesOnly || mustSelect ? 'Vuelve a intentarlo más tarde.' : 'Puedes añadir la candidatura a mano.'}</p>}
      {search && !search.unavailable && !search.partial && !search.entries.length &&
        <p>Sin coincidencias{imagesOnly ? ' con imagen' : ''}{filter.length ? ' para estos filtros' : ''} en esta página.</p>}
      {!!search?.entries.length && <div key={page} className="max-h-64 divide-y divide-gray-100 overflow-y-auto rounded-xl bg-white">
        {search.entries.map(entry => {
          const used = images.some(image => image?.image_path === entry.image_path)
          return <button key={entry.tmdb_id} type="button" disabled={used}
            className="flex w-full items-center gap-3 p-2 text-left font-semibold hover:bg-gray-100 disabled:opacity-50"
            onClick={() => onPick(entry)}>
            <Artwork small entry={entry} /> {entry.name}
            {used && <span className="ml-auto text-xs">En la cabecera</span>}
            {existingCandidate(candidates,entry,type) && <span className="ml-auto text-xs text-blue-700">En la lista</span>}
          </button>
        })}
      </div>}
      {search && (page > 1 || search.next) && <div className="mt-2 flex items-center justify-between gap-1">
        <button type="button" className={secondary} disabled={page === 1} onClick={() => setPage(page-1)}>Anterior</button>
        <span>{page}</span>
        <button type="button" className={secondary} disabled={!search.next} onClick={() => setPage(page+1)}>Siguiente</button>
      </div>}
    </div>}
  </>
}
