import { useEffect, useMemo, useState } from 'react'
import { fetchLatestOscarEdition, fetchOscarWinners, OSCAR_CATEGORIES, OSCAR_PAGE_SIZE, oscarCategoryLabel, oscarSeason, fetchOscarSearchIndex } from '../services/oscarArchive.js'
import { normalizeOscarSearch, oscarTitles, searchOscarWinners } from '../services/oscarSearch.js'

const field = 'w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 focus-visible:outline-2 focus-visible:outline-blue-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100'
const pagingButton = 'rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm font-semibold text-slate-900 hover:bg-slate-100 disabled:opacity-45 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:hover:bg-slate-800'

const countAwards = total => total === 1 ? '1 premio' : total + ' premios'
const card = 'min-w-0 rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900'

function AwardCard({ row }) {
  const { spanish, english } = oscarTitles(row)
  const title = spanish || row.Name || oscarCategoryLabel(row.CanonicalCategory)
  return (
    <li className={card}>
      <p className="text-xs font-bold uppercase text-amber-800 dark:text-amber-300">{oscarCategoryLabel(row.CanonicalCategory || row.Category)} · {row.Year}</p>
      <h2 className="mt-1 break-words text-lg font-bold text-slate-950 dark:text-slate-50">{title}</h2>
      {english && <p className="break-words text-sm italic text-slate-600 dark:text-slate-300">{english}</p>}
      {row.match && <p className="mt-2 text-xs font-semibold text-blue-700 dark:text-blue-300">Coincide con {row.match.toLocaleLowerCase('es')}</p>}
      {row.Name && row.Name !== title && <p className="mt-1 break-words text-sm text-slate-700 dark:text-slate-300">{row.Name}</p>}
      {!row.Film && row.Detail && <p className="mt-1 break-words text-sm text-slate-700 dark:text-slate-300">{row.Detail}</p>}
    </li>
  )
}

function FilmAwards({ film, expanded }) {
  return (
    <li className={card}>
      <details open={expanded}>
        <summary className="group flex cursor-pointer list-none flex-wrap items-center gap-3">
          <span className="rounded-lg bg-amber-100 px-3 py-2 text-lg font-black tabular-nums text-amber-900 dark:bg-amber-950 dark:text-amber-200">{film.year}</span>
          <span className="min-w-36 flex-1 break-words">
            <span className="block text-lg font-bold leading-tight text-slate-950 dark:text-slate-50">{film.spanish}</span>
            {film.english && <span className="mt-1 block text-sm italic text-slate-600 dark:text-slate-300">{film.english}</span>}
          </span>
          <span className="ml-auto flex items-center gap-2 text-sm font-bold text-blue-700 dark:text-blue-300">
            {countAwards(film.awards.length)}
            <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="size-5 group-open:rotate-180"><path d="m6 9 6 6 6-6" /></svg>
          </span>
        </summary>
        <ul className="mt-4 divide-y divide-slate-200 border-t border-slate-200 text-sm dark:divide-slate-700 dark:border-slate-700">
          {film.awards.map((row, i) => <li key={i} className="grid gap-1 py-3 sm:grid-cols-3 sm:gap-4">
            <strong className="text-slate-900 dark:text-slate-100">{oscarCategoryLabel(row.CanonicalCategory || row.Category)}</strong>
            <span className="break-words text-slate-700 sm:col-span-2 dark:text-slate-300">{row.Name || row.Detail}</span>
          </li>)}
        </ul>
      </details>
    </li>
  )
}

export default function OscarArchive() {
  const [season, setSeason] = useState('latest')
  const [category, setCategory] = useState('')
  const [draftSearch, setDraftSearch] = useState('')
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(0)
  const [attempt, setAttempt] = useState(0)
  const [archive, setArchive] = useState(null)
  const [results, setResults] = useState(null)

  const [index, setIndex] = useState(null)
  const searching = Boolean(search)
  const currentArchive = archive?.attempt === attempt ? archive : null
  const latest = currentArchive?.latest
  const ceremony = season === 'latest' ? latest?.Ceremony : season
  const queryKey = JSON.stringify([attempt, ceremony, category, page])
  const activeResults = !searching && results?.key === queryKey ? results : null
  const searchRows = index?.attempt === attempt ? index.rows : null
  const matches = useMemo(() => searching && searchRows
    ? searchOscarWinners(searchRows, { search, ceremony, category }) : null,
    [searching, searchRows, search, ceremony, category])

  useEffect(() => {
    const controller = new AbortController()
    fetchLatestOscarEdition(controller.signal)
      .then(result => { if (!controller.signal.aborted) setArchive({ attempt, latest: result }) })
      .catch(() => { if (!controller.signal.aborted) setArchive({ attempt, error: true }) })
    return () => controller.abort()
  }, [attempt])

  useEffect(() => {
    if (!latest || searching) return undefined
    const controller = new AbortController()
    fetchOscarWinners({ ceremony, category, page, signal: controller.signal })
      .then(result => { if (!controller.signal.aborted) setResults({ key: queryKey, ...result }) })
      .catch(() => { if (!controller.signal.aborted) setResults({ key: queryKey, error: true }) })
    return () => controller.abort()
  }, [latest, ceremony, category, searching, page, queryKey])

  useEffect(() => {
    if (!latest || !searching || searchRows) return
    const controller = new AbortController()
    fetchOscarSearchIndex(controller.signal)
      .then(rows => { if (!controller.signal.aborted) setIndex({ attempt, rows }) })
      .catch(() => { if (!controller.signal.aborted) setIndex({ attempt, error: true }) })
    return () => controller.abort()
  }, [latest, searching, searchRows, attempt])

  const categories = [...new Set([...OSCAR_CATEGORIES, ...(activeResults?.winners || []).map(row => row.CanonicalCategory).filter(Boolean)])]
  const error = currentArchive?.error || activeResults?.error || (searching && index?.attempt === attempt && index.error)
  const loading = !currentArchive || (latest && (searching ? !matches : !activeResults))
  const total = matches ? matches.films.length + matches.people.length : activeResults?.total || 0
  const totalPages = Math.ceil(total / OSCAR_PAGE_SIZE)
  const start = page * OSCAR_PAGE_SIZE
  const films = matches?.films.slice(start, start + OSCAR_PAGE_SIZE) || []
  const peopleStart = start - (matches?.films.length || 0)
  const awards = matches ? matches.people.slice(Math.max(0, peopleStart), Math.max(0, peopleStart + OSCAR_PAGE_SIZE)) : activeResults?.winners || []

  function submitSearch(event) {
    event.preventDefault()
    const next = normalizeOscarSearch(draftSearch)
    if (next && !search && season === 'latest') setSeason('')
    setSearch(next)
    setDraftSearch(next)
    setPage(0)
  }

  function clearSearch() {
    setDraftSearch('')
    setSearch('')
    setPage(0)
  }

  return (
    <section aria-labelledby="oscars-title" className="mx-auto max-w-6xl space-y-4 sm:space-y-6 sm:p-6">
      <header className="rounded-3xl border border-amber-200 bg-amber-50 p-4 dark:border-amber-900 dark:bg-slate-900 sm:p-8">
        <p className="mb-2 hidden text-sm font-bold uppercase tracking-wide text-amber-900 sm:block dark:text-amber-300">Archivo de premios</p>
        <h1 id="oscars-title" className="text-2xl font-black text-slate-950 dark:text-slate-50 sm:text-4xl">Histórico de los Óscar</h1>
        <p className="mt-2 hidden text-slate-700 sm:block dark:text-slate-300">Consulta las películas y personas premiadas por edición o categoría.</p>
      </header>

      <div className="grid gap-4 rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-950 sm:grid-cols-2 sm:p-5">
        <form className="space-y-2 sm:col-span-2" role="search" onSubmit={submitSearch}>
          <label htmlFor="oscar-search" className="block text-sm font-semibold text-slate-800 dark:text-slate-200">Buscar película, actor, actriz o director</label>
          <div className="flex flex-wrap gap-2 sm:flex-nowrap">
            <input id="oscar-search" type="search" className={field + ' min-w-0 sm:flex-1'} placeholder="Ej. El padrino, The Godfather, Meryl Streep" maxLength={100} value={draftSearch} onChange={event => setDraftSearch(event.target.value)} />
            <button type="submit" className="grow rounded-xl bg-blue-700 px-4 sm:grow-0 py-2 text-sm font-bold text-white hover:bg-blue-800" disabled={!latest}>Buscar</button>
            {(draftSearch || search) && <button type="button" className={pagingButton} onClick={clearSearch}>Limpiar</button>}
          </div>
          <p className="text-xs text-slate-600 dark:text-slate-300">Busca por el título de España o en inglés, con o sin tildes. Puedes añadir el año, por ejemplo «Titanic 1997».</p>
        </form>
        <label className="space-y-2 text-sm font-semibold text-slate-800 dark:text-slate-200">
          <span className="block">Año de competición</span>
          <select className={field} disabled={!latest} value={season} onChange={(event) => { setSeason(event.target.value); setPage(0) }}>
            <option value="latest">{latest ? `${latest.Year} · ${latest.Ceremony}.ª edición (más reciente)` : 'Edición más reciente'}</option>
            <option value="">Todas las ediciones</option>
            {latest && Array.from({ length: Number(latest.Ceremony) - 1 }, (_, index) => {
              const edition = Number(latest.Ceremony) - 1 - index
              return <option key={edition} value={edition}>{oscarSeason(edition, latest)} · {edition}.ª edición</option>
            })}
          </select>
        </label>
        <label className="space-y-2 text-sm font-semibold text-slate-800 dark:text-slate-200">
          <span className="block">Categoría</span>
          <select className={field} disabled={!latest} value={category} onChange={(event) => { setCategory(event.target.value); setPage(0) }}>
            <option value="">Todas las categorías</option>
            {categories.map(value => <option key={value} value={value}>{oscarCategoryLabel(value)}</option>)}
          </select>
        </label>
        <p className="hidden text-xs text-slate-600 dark:text-slate-300 sm:col-span-2 sm:block">El año de competición puede ser distinto del año de la gala.</p>
      </div>

      {error ? (
        <div role="alert" className="rounded-2xl border border-slate-200 p-5 text-slate-800 dark:border-slate-800 dark:text-slate-200">
          <p>No se pudo cargar el archivo de los Óscar.</p>
          <button type="button" className={pagingButton + ' mt-3'} onClick={() => setAttempt(value => value + 1)}>Volver a intentar</button>
        </div>
      ) : loading ? (
        <p role="status" className="p-5 text-slate-700 dark:text-slate-300">Cargando premiados…</p>
      ) : !total ? (
        <p role="status" className="p-5 text-slate-700 dark:text-slate-300">No hay premiados con esos filtros.</p>
      ) : (
        <>
          <p role="status" className="text-sm text-slate-600 dark:text-slate-300">
            {matches ? [
              matches.films.length > 0 && (matches.films.length === 1 ? '1 película' : matches.films.length + ' películas'),
              matches.people.length > 0 && (countAwards(matches.people.length) + ' por nombre')
            ].filter(Boolean).join(' · ') + ' para «' + search + '»' : countAwards(total)}
          </p>
          {films.length > 0 && (
            <ul aria-label="Películas premiadas" className="space-y-3">
              {films.map(film => <FilmAwards key={film.key} film={film} expanded={total === 1} />)}
            </ul>
          )}
          {awards.length > 0 && <>
            {matches && <h2 className="text-xl font-bold">Coincidencias por nombre</h2>}
            <ul aria-label="Premiados" className="grid gap-3 md:grid-cols-2">
              {awards.map((row, index) => <AwardCard key={start + index} row={row} />)}
            </ul>
          </>}
          {totalPages > 1 && (
            <nav aria-label="Páginas de premiados" className="flex flex-wrap items-center justify-between gap-2">
              <button type="button" className={pagingButton} disabled={page === 0} onClick={() => setPage(current => current - 1)}>Anterior</button>
              <span className="text-sm text-slate-700 dark:text-slate-300">Página {page + 1} de {totalPages}</span>
              <button type="button" className={pagingButton} disabled={page + 1 >= totalPages} onClick={() => setPage(current => current + 1)}>Siguiente</button>
            </nav>
          )}
        </>
      )}
    </section>
  )
}
