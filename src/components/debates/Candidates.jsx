import { useState } from 'react'
import { Link } from 'react-router-dom'
import Artwork from './Artwork.jsx'
import CatalogSearch from './CatalogSearch.jsx'
import useCatalog from './useCatalog.js'
import { existingCandidate, normalizeName, similarNames } from '../../services/debateNames.js'
import { primary, secondary } from './ui.js'
import Icon from './Icon.jsx'

function Proposal({ type, filter, candidates, save, busy, onDone }) {
  const lookup = useCatalog(type,filter)
  const {query,selected,pending} = lookup
  const entry = selected || { name:query }
  const exact = existingCandidate(candidates,entry,type)
  const hints = exact ? [] : similarNames(candidates,query)
  const needsSelection = filter.length > 0 && !selected
  async function submit(event) {
    event.preventDefault()
    if (exact || needsSelection || pending || !normalizeName(query) || entry.name.length > 160) return
    const {name,tmdb_id,image_path} = entry
    if (await save('propose',{name,tmdb_id,image_path,candidate_type:type,candidate_filter:filter})) onDone()
  }
  return <form onSubmit={submit} className="space-y-3 rounded-2xl border border-blue-200 bg-blue-50 p-4">
    <CatalogSearch lookup={lookup} candidates={candidates} onPick={lookup.pick} />
    {(exact || hints.length > 0) && <div className="space-y-2" role="status">
      <strong>{exact ? 'Ya está en el debate' : '¿Te referías a una de estas candidaturas?'}</strong>
      {(exact ? [exact] : hints).map(c => <div key={c.id} className="flex items-center justify-between gap-2">
        {c.name}
        <button type="button" className={primary} disabled={busy || c.voted}
          onClick={async () => { if (await save('vote',c)) onDone() }}>{c.voted ? 'Ya votaste' : 'Votar'}</button>
      </div>)}
    </div>}
    {entry.name.length > 160 && <p role="alert">El título supera los 160 caracteres permitidos.</p>}
    {!exact && !needsSelection && <button className={primary} disabled={busy || !normalizeName(query) || pending || entry.name.length > 160}>
      {selected ? 'Proponer candidatura' : 'Añadir manualmente'}
    </button>}
  </form>
}

const medals = ['bg-amber-300 text-slate-950','bg-slate-300 text-slate-950','bg-orange-300 text-slate-950']

export default function Candidates({ current, candidates, participants, user, busy, save, discuss, signIn }) {
  const [adding,setAdding] = useState(false)
  const open = !current.closed_at
  const type = current.candidate_type || 'person'
  return <section className="min-w-0 space-y-3" aria-label="Candidaturas">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <h3 className="flex items-center gap-2 text-xl font-black tracking-tight">
        <span className="text-blue-700"><Icon name="votes" size={22} /></span>
        Candidaturas <span className="rounded-full bg-blue-50 px-2.5 py-1 text-xs text-blue-700">{candidates.length}</span>
      </h3>
      {open && <button className={primary} aria-expanded={adding}
        onClick={() => user ? setAdding(!adding) : signIn()}>{adding ? 'Cancelar' : '+ Proponer'}</button>}
    </div>
    {!!candidates.length && <p className="text-sm text-gray-600">Cada barra muestra el porcentaje de participantes que eligió esa candidatura. Se puede votar por varias.</p>}
    {open && adding && <Proposal filter={current.candidate_filter || []} {...{type,candidates,save,busy}} onDone={() => setAdding(false)} />}
    {!candidates.length && !adding && <div className="rounded-2xl border border-dashed border-gray-300 bg-white px-4 py-10 text-center">
      <span className="mx-auto mb-3 grid size-14 place-items-center rounded-full bg-blue-50 text-blue-700"><Icon name={type} size={28} /></span>
      <p className="text-base font-bold">{open ? '¿Cuál es tu elección?' : 'Sin candidaturas'}</p>
      {open && <button className="mt-2 font-bold text-blue-700 hover:underline" onClick={() => user ? setAdding(true) : signIn()}>Proponer la primera candidatura</button>}
    </div>}
    <ol className="space-y-3">
      {candidates.map((c,i) => {
        const percent = participants ? Math.round(1000*c.votes/participants)/10 : 0
        const route = type === 'person' ? '/actor/' : '/media/' + type + '/'
        return <li key={c.id} className={'flex gap-3 rounded-2xl border bg-white p-3 shadow-sm transition-shadow hover:shadow-md sm:gap-5 sm:p-4 ' +
          (c.voted ? 'border-blue-200 ring-1 ring-blue-100' : 'border-gray-200')}>
          <div className="relative shrink-0">
            <Artwork entry={c} />
            <span className={'absolute -top-1.5 -left-1.5 grid size-7 place-items-center rounded-full text-sm font-black shadow-md ' +
              ((c.votes > 0 && medals[i]) || 'bg-slate-900 text-white')}>{i+1}</span>
          </div>
          <div className="flex min-w-0 flex-1 flex-col justify-center">
            <h4 className="mb-1.5 text-base font-black tracking-tight sm:text-xl">
              {c.tmdb_id ? <Link className="inline-flex items-center gap-1 hover:text-blue-700 hover:underline" to={route+c.tmdb_id} state={{fromDebate:true}}>{c.name}
                <span className="text-blue-700"><Icon name="arrow" size={16} /></span></Link> : c.name}
            </h4>
            <div className="flex justify-between font-semibold tabular-nums text-gray-600">
              <span>{c.votes} {c.votes === 1 ? 'voto' : 'votos'}</span><b className="text-blue-700">{percent.toLocaleString('es-ES')} %</b>
            </div>
            <div className="mt-1.5 mb-3 h-2 overflow-hidden rounded-full bg-gray-100" role="progressbar" aria-label={c.name} aria-valuenow={percent}>
              <div className="h-full rounded-full bg-gradient-to-r from-blue-700 via-blue-500 to-cyan-400 transition-all" style={{width:percent+'%'}} />
            </div>
            <div className="flex flex-wrap items-center gap-x-2 max-sm:text-xs sm:gap-x-3">
              {open ? <button className={(c.voted ? primary : secondary) + ' max-sm:px-2.5'} disabled={busy} aria-pressed={c.voted}
                onClick={() => user ? save('vote',c) : signIn()}>{c.voted ? '✓ Retirar voto' : 'Votar'}</button>
                : c.voted && <span className="font-bold text-blue-700">✓ Tu voto</span>}
              {!current.comments_locked && <button className="inline-flex items-center gap-1.5 py-2.5 font-bold text-gray-600 hover:text-blue-700"
                onClick={() => user ? discuss(c.id) : signIn()}><Icon name="chat" size={16} />Comentar</button>}
            </div>
          </div>
        </li>
      })}
    </ol>
  </section>
}
