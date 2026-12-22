import { useEffect, useState } from 'react'
import { fetchLatestOscarEdition, fetchOscarWinners, OSCAR_CATEGORIES, OSCAR_PAGE_SIZE, oscarCategoryLabel, oscarSeason, normalizeOscarSearch, oscarMatchLabels } from '../services/oscarArchive.js'

const field = 'w-full rounded-xl border border-slate-300 bg-white px-3 py-2.5 text-sm text-slate-900 focus-visible:outline-2 focus-visible:outline-blue-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100'
const pagingButton = 'rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm font-semibold text-slate-900 hover:bg-slate-100 disabled:opacity-45 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:hover:bg-slate-800'

export default function OscarArchive() {
  const [season, setSeason] = useState('latest')
  const [category, setCategory] = useState('')
  const [draftSearch, setDraftSearch] = useState('')
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(0)
  const [attempt, setAttempt] = useState(0)
  const [archive, setArchive] = useState(null)
  const [results, setResults] = useState(null)

  const currentArchive = archive?.attempt === attempt ? archive : null
  const latest = currentArchive?.latest
  const ceremony = season === 'latest' ? latest?.Ceremony : season
  const queryKey = JSON.stringify([attempt, ceremony, category, search, page])
  const activeResults = results?.key === queryKey ? results : null

  useEffect(() => {
    const controller = new AbortController()
    fetchLatestOscarEdition(controller.signal)
      .then(result => { if (!controller.signal.aborted) setArchive({ attempt, latest: result }) })
      .catch(() => { if (!controller.signal.aborted) setArchive({ attempt, error: true }) })
    return () => controller.abort()
  }, [attempt])

  useEffect(() => {
    if (!latest) return undefined
    const controller = new AbortController()
    fetchOscarWinners({ ceremony, category, search, page, signal: controller.signal })
      .then(result => { if (!controller.signal.aborted) setResults({ key: queryKey, ...result }) })
      .catch(() => { if (!controller.signal.aborted) setResults({ key: queryKey, error: true }) })
    return () => controller.abort()
  }, [latest, ceremony, category, search, page, queryKey])

  const categories = [...new Set([...OSCAR_CATEGORIES, ...(activeResults?.winners || []).map(row => row.CanonicalCategory).filter(Boolean)])]
  const error = currentArchive?.error || activeResults?.error
  const loading = !currentArchive || (latest && !activeResults)
  const totalPages = Math.ceil((activeResults?.total || 0) / OSCAR_PAGE_SIZE)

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
    <section aria-labelledby="oscars-title" className="mx-auto max-w-6xl space-y-6 p-4 sm:p-6">
      <header className="rounded-3xl border border-amber-200 bg-amber-50 p-5 dark:border-amber-900 dark:bg-slate-900 sm:p-8">
        <p className="mb-2 text-sm font-bold uppercase tracking-wide text-amber-900 dark:text-amber-300">Archivo de premios</p>
        <h1 id="oscars-title" className="text-3xl font-black text-slate-950 dark:text-slate-50 sm:text-4xl">Histórico de los Óscar</h1>
        <p className="mt-2 text-slate-700 dark:text-slate-300">Consulta las películas y personas premiadas por edición o categoría.</p>
      </header>

      <div className="grid gap-4 rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-950 sm:grid-cols-2 sm:p-5">
        <form className="space-y-2 sm:col-span-2" role="search" onSubmit={submitSearch}>
          <label htmlFor="oscar-search" className="block text-sm font-semibold text-slate-800 dark:text-slate-200">Buscar película, actor, actriz o director</label>
          <div className="flex flex-wrap gap-2 sm:flex-nowrap">
            <input id="oscar-search" type="search" className={field + ' min-w-0 flex-1'} placeholder="Ej. Titanic, Meryl Streep, Spielberg" maxLength={100} value={draftSearch} onChange={event => setDraftSearch(event.target.value)} />
            <button type="submit" className="rounded-xl bg-blue-700 px-4 py-2 text-sm font-bold text-white hover:bg-blue-800" disabled={!latest}>Buscar</button>
            {(draftSearch || search) && <button type="button" className={pagingButton} onClick={clearSearch}>Limpiar</button>}
          </div>
          <p className="text-xs text-slate-600 dark:text-slate-300">Busca por título o nombre en el archivo de premiados. Puedes combinarlo con el año y la categoría. Algunos títulos figuran en su idioma original.</p>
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
        <p className="text-xs text-slate-600 dark:text-slate-300 sm:col-span-2">El año del archivo es el de competición; el de la gala puede ser distinto.</p>
      </div>

      {error ? (
        <div role="alert" className="rounded-2xl border border-slate-200 p-5 text-slate-800 dark:border-slate-800 dark:text-slate-200">
          <p>No se pudo cargar el archivo de los Óscar.</p>
          <button type="button" className={pagingButton + ' mt-3'} onClick={() => setAttempt(value => value + 1)}>Volver a intentar</button>
        </div>
      ) : loading ? (
        <p role="status" className="p-5 text-slate-700 dark:text-slate-300">Cargando premiados…</p>
      ) : !activeResults?.winners.length ? (
        <p role="status" className="p-5 text-slate-700 dark:text-slate-300">No hay premiados con esos filtros.</p>
      ) : (
        <>
          <p role="status" className="text-sm text-slate-600 dark:text-slate-300">
            {activeResults.total === 1 ? '1 premio' : `${activeResults.total} premios`}{search ? ` · Búsqueda: ${search}` : ''}
          </p>
          <ul aria-label="Premiados" className="grid gap-3 md:grid-cols-2">
            {activeResults.winners.map((row, index) => {
              const title = row.Film || row.Name || oscarCategoryLabel(row.CanonicalCategory)
              const matches = oscarMatchLabels(row, search)
              return (
                <li key={page * OSCAR_PAGE_SIZE + index} className="min-w-0 rounded-2xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
                  <p className="text-xs font-bold uppercase text-amber-800 dark:text-amber-300">{oscarCategoryLabel(row.CanonicalCategory || row.Category)} · {row.Year}</p>
                  <h2 className="mt-1 break-words text-lg font-bold text-slate-950 dark:text-slate-50">{title}</h2>
                  {matches.length > 0 && <p className="mt-2 text-xs font-semibold text-blue-700 dark:text-blue-300">Coincide: {matches.join(' · ')}</p>}
                  {row.Name && row.Name !== title && <p className="mt-1 break-words text-sm text-slate-700 dark:text-slate-300">{row.Name}</p>}
                  {!row.Film && row.Detail && <p className="mt-1 break-words text-sm text-slate-700 dark:text-slate-300">{row.Detail}</p>}
                </li>
              )
            })}
          </ul>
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
