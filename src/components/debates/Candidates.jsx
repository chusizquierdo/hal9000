import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { fetchCatalog, tmdbUrl } from '../../services/tmdb.js'
import { existingCandidate, normalizeName, similarNames } from '../../services/debateNames.js'
import { field, primary, secondary } from './ui.js'

function Portrait({ person, small }) {
  const [failed,setFailed] = useState(false)
  const size = small ? 'h-12 w-10' : 'h-24 w-18 sm:h-28 sm:w-21'
  return person.image_path && !failed
    ? <img src={'https://image.tmdb.org/t/p/w185' + person.image_path} alt="" loading="lazy"
        onError={() => setFailed(true)} className={size + ' rounded-xl object-cover object-top'} />
    : <span aria-hidden className={size + ' grid place-items-center rounded-xl bg-indigo-100 font-black text-indigo-700'}>
        {person.name.split(/\s+/).slice(0,2).map(s => s[0]).join('').toUpperCase()}
      </span>
}

function usePeople(query) {
  const [search, setSearch] = useState(null)
  useEffect(() => {
    if (query.length < 2) return
    const controller = new AbortController()
    const {signal} = controller
    const timer = setTimeout(async () => {
      try {
        const response = await fetchCatalog(tmdbUrl('search/person?language=es-ES&query=' + encodeURIComponent(query)),{signal})
        if (!response.ok) throw new Error()
        const {results} = await response.json()
        const people = results.slice(0,8).map(p => ({name:p.name, tmdb_id:p.id, image_path:p.profile_path || null}))
        if (!signal.aborted) setSearch({query,people})
      } catch {
        const people = import.meta.env.DEBATE_DEMO
          ? (await import('../../services/debatePreview.js')).suggestions(query) : []
        if (!signal.aborted) setSearch({query,people,unavailable:true})
      }
    },300)
    return () => { clearTimeout(timer); controller.abort() }
  },[query])
  return search?.query === query ? search : null
}

function Proposal({ candidates, save, busy, onDone }) {
  const [text,setText] = useState('')
  const [selected,setSelected] = useState(null)
  const query = text.trim().replace(/\s+/g,' ')
  const search = usePeople(selected ? '' : query)
  const person = selected || { name:query }
  const exact = existingCandidate(candidates,person)
  const hints = exact ? [] : similarNames(candidates,query)
  async function submit(event) {
    event.preventDefault()
    if (exact || !normalizeName(query)) return
    if (await save('propose',person)) onDone()
  }
  return <form onSubmit={submit} className="space-y-3 rounded-2xl border border-blue-200 bg-blue-50 p-4">
    <label className="block font-bold">Busca una persona en TMDB
      <input className={field + ' mt-2'} maxLength={160} value={text} placeholder="Nombre y apellidos"
        onChange={e => { setText(e.target.value); setSelected(null) }} />
    </label>
    {selected && <div className="flex items-center gap-2"><Portrait small person={selected} />{selected.name} · TMDB</div>}
    {!selected && query.length >= 2 && <div aria-live="polite">
      {!search && 'Buscando…'}
      {search?.unavailable && <p>TMDB no está disponible. {search.people.length ? 'Mostramos ejemplos de la demo.' : 'Puedes añadir el nombre a mano.'}</p>}
      {search && !search.unavailable && !search.people.length && 'Sin coincidencias en TMDB.'}
      {!!search?.people.length && <div className="max-h-60 overflow-y-auto rounded-xl bg-white">
        {search.people.map(p => <button key={p.tmdb_id} type="button" className="flex w-full items-center gap-3 p-2 text-left hover:bg-gray-100"
          onClick={() => {setSelected(p); setText(p.name)}}>
          <Portrait small person={p} /> {p.name}
          {existingCandidate(candidates,p) && <span className="ml-auto text-xs text-blue-700">Ya propuesto</span>}
        </button>)}
      </div>}
    </div>}
    {(exact || hints.length > 0) && <div className="space-y-2" role="status">
      <strong>{exact ? 'Ya está en el debate' : '¿Te referías a alguien de la lista?'}</strong>
      {(exact ? [exact] : hints).map(c => <div key={c.id} className="flex items-center justify-between gap-2">
        {c.name}
        <button type="button" className={primary} disabled={busy || c.voted}
          onClick={async () => { if (await save('vote',c)) onDone() }}>{c.voted ? 'Ya votaste' : 'Votar'}</button>
      </div>)}
    </div>}
    {!exact && <button className={primary} disabled={busy || !normalizeName(query) || (!selected && query.length >= 2 && !search)}>
      {selected ? 'Proponer candidatura' : 'Añadir manualmente'}
    </button>}
  </form>
}

export default function Candidates({ current, candidates, participants, user, busy, save, discuss, signIn }) {
  const [adding,setAdding] = useState(false)
  const open = !current.closed_at
  return <section className="min-w-0 space-y-3" aria-label="Candidaturas">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <h3 className="text-xl font-black">Candidaturas <span className="text-gray-500">{candidates.length}</span></h3>
      {open && <button className={primary} aria-expanded={adding}
        onClick={() => user ? setAdding(!adding) : signIn()}>{adding ? 'Cancelar' : '+ Proponer'}</button>}
    </div>
    <p className="text-gray-600">Cada barra indica qué porcentaje de participantes votó a esa persona. Con el voto múltiple, la suma puede superar el 100 %.</p>
    {open && adding && <Proposal {...{candidates,save,busy}} onDone={() => setAdding(false)} />}
    {!candidates.length && <p className="py-6 text-center text-gray-600">Sin candidaturas.</p>}
    <ol className="space-y-3">
      {candidates.map((c,i) => {
        const percent = participants ? Math.round(1000*c.votes/participants)/10 : 0
        return <li key={c.id} className={'flex gap-3 rounded-2xl border bg-white p-3 shadow-sm sm:gap-4 sm:p-4 ' +
          (c.voted ? 'border-blue-600' : 'border-gray-200')}>
          <div className="relative shrink-0">
            <Portrait person={c} />
            <span className="absolute -top-1 -left-1 grid h-6 min-w-6 place-items-center rounded-lg bg-slate-900 px-1 text-xs font-black text-white">{i+1}</span>
          </div>
          <div className="min-w-0 flex-1">
            <h4 className="mb-1 text-base font-black sm:text-lg">
              {c.tmdb_id ? <Link className="hover:text-blue-700 hover:underline" to={'/actor/'+c.tmdb_id}>{c.name} <span aria-hidden className="text-sm text-blue-600">↗</span></Link> : c.name}
            </h4>
            <div className="flex justify-between font-semibold tabular-nums text-gray-600">
              <span>{c.votes} {c.votes === 1 ? 'voto' : 'votos'}</span><span>{percent.toLocaleString('es-ES')} %</span>
            </div>
            <div className="my-2 h-2 overflow-hidden rounded-full bg-gray-100" role="progressbar" aria-label={c.name} aria-valuenow={percent}>
              <div className="h-full rounded-full bg-gradient-to-r from-blue-600 to-indigo-500 transition-all" style={{width:percent+'%'}} />
            </div>
            <div className="flex flex-wrap items-center gap-1">
              {open ? <button className={c.voted ? primary : secondary} disabled={busy} aria-pressed={c.voted}
                onClick={() => user ? save('vote',c) : signIn()}>{c.voted ? '✓ Retirar voto' : 'Votar'}</button>
                : c.voted && <span className="font-bold text-blue-700">✓ Tu voto</span>}
              {!current.comments_locked && <button className="px-2 py-2.5 font-bold text-gray-600 hover:text-blue-700"
                onClick={() => user ? discuss(c.id) : signIn()}>Comentar</button>}
            </div>
          </div>
        </li>
      })}
    </ol>
  </section>
}
