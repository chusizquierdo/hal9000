import { SubjectArt } from './DebateSubject.jsx'
import { useState } from 'react'
import { catalogs, date, secondary } from './ui.js'
import Icon from './Icon.jsx'
import { filmStrip, filterLabel } from '../../services/debateCatalog.js'
import './debates.css'

function DebateActions({ current, save, busy, onEdit }) {
  const closedAt = current.closed_at
  const discussionOnly = current.subject && !current.subject.options.length
  const [confirming,setConfirming] = useState(false)
  const [lock,setLock] = useState(false)
  if (!confirming) return <div className="mt-2 flex w-full flex-wrap gap-x-5 border-t border-white/20 pt-2">
    <button disabled={busy} className="py-2 text-sky-200 hover:underline" onClick={onEdit}>Editar debate</button>
    <button disabled={busy} onClick={() => setConfirming('status')}
      className={'py-2 font-semibold hover:underline ' + (closedAt ? 'text-emerald-200' : 'text-white')}>
      {closedAt ? 'Reabrir debate' : 'Cerrar debate'}
    </button>
    <button disabled={busy} className="py-2 text-rose-200 hover:underline" onClick={() => setConfirming('delete')}>Eliminar debate</button>
  </div>
  if (confirming === 'delete') return <div role="alert" className="mt-2 w-full space-y-3 border-t border-white/25 pt-4">
    <strong>¿Eliminar «{current.title}»?</strong>
    <p className="font-normal">Se borrará toda la participación en este debate, incluidos los comentarios y respuestas. Esta acción no se puede deshacer.</p>
    <div className="flex flex-wrap gap-2">
      <button disabled={busy} className={secondary} onClick={() => setConfirming(false)}>Cancelar</button>
      <button disabled={busy} className="rounded-xl bg-red-700 px-4 py-2 font-bold text-white" onClick={() => save('deleteDebate')}>Eliminar definitivamente</button>
    </div>
  </div>
  return <div className="mt-2 w-full space-y-3 border-t border-white/25 pt-4">
    {closedAt ? <strong>{current.subject ? 'Se volverá a abrir la participación.' : 'Se admitirán de nuevo propuestas, votos y comentarios.'} Se conservará toda la participación anterior.</strong>
    : discussionOnly ? <strong>Se pausarán los mensajes y respuestas hasta que vuelvas a abrir el debate.</strong> : <>
      <strong>{current.subject ? 'Se pausará la votación.' : 'Se pausarán las propuestas y los votos hasta que vuelvas a abrir el debate.'}</strong>
      <label className="flex items-center gap-2">
        <input type="checkbox" checked={lock} onChange={e => setLock(e.target.checked)} />
        Bloquear también nuevos comentarios y respuestas
      </label>
    </>}
    <div className="flex flex-wrap gap-2">
      {closedAt
        ? <button disabled={busy} className="rounded-xl bg-emerald-700 px-4 py-2 font-bold text-white" onClick={() => save('reopen',{closedAt})}>Confirmar reapertura</button>
        : <button disabled={busy} className="rounded-xl bg-red-700 px-4 py-2 font-bold text-white" onClick={() => save('close',{comments_locked:discussionOnly || lock})}>Confirmar cierre</button>}
      <button disabled={busy} className={secondary} onClick={() => setConfirming(false)}>Cancelar</button>
    </div>
  </div>
}

function FilmStrip({ candidates, type, images }) {
  const photos = filmStrip(images,candidates)
  return <div aria-hidden="true" className="debate-strip">
    {photos.map((photo,i) => {
      return <div key={i} className="relative grid place-items-center overflow-hidden rounded-sm bg-slate-800 text-slate-500">
        <Icon name={type} size={46} />
        {photo && <img alt="" key={photo.image_path} className="absolute inset-0 size-full object-cover object-top"
          src={'https://image.tmdb.org/t/p/w185' + photo.image_path} onError={e => {e.currentTarget.hidden = true}} />}
      </div>
    })}
  </div>
}

export default function DebateHeader({current,candidates = [],comments = [],participants,admin,user,busy,save,signIn,refresh,onEdit,preview = false}) {
  const type = current.candidate_type || 'person'
  const filter = current.candidate_filter || []
  const subject = current.subject
  const discussionOnly = subject && !subject.options.length
  const count = discussionOnly ? new Set(comments.filter(c=>c.body && c.author_id).map(c=>c.author_id)).size : participants
  const total = candidates.reduce((sum,c) => sum + c.votes,0)
  return <header className={'debate-header relative isolate overflow-hidden rounded-3xl p-5 text-white shadow-md sm:p-8'+(subject?' subject-header':'')}>
    {subject ? <SubjectArt {...{subject,preview}}/> : <FilmStrip images={current.header_images} {...{candidates,type}} />}
    <div className={subject?'min-w-0':'md:w-[66%]'}>
      <div className="debate-labels flex flex-wrap items-center gap-x-3 gap-y-2 text-xs font-bold">
        <span className={'flex items-center gap-1.5 rounded-full px-2.5 py-1 ' + (current.closed_at ? 'bg-white/15' : 'bg-emerald-400/15 text-emerald-200')}>
          <span className="size-1.5 rounded-full bg-current" />{current.closed_at ? 'Cerrado' : 'Abierto'}
        </span>
        <span className="inline-flex items-center gap-1.5 tracking-wider text-amber-300 uppercase">
          <Icon name={type} size={16} />{subject ? (discussionOnly?'Conversación':'Encuesta') : catalogs[type].label}
        </span>
        {filter.length > 0 && <span className="text-amber-200" title={filterLabel(type,filter)}>
          {filter.length > 2 ? filter.length+' filtros' : filterLabel(type,filter)}
        </span>}
        {current.topic && <span className="text-blue-100 md:border-l md:border-white/30 md:pl-3">{current.topic}</span>}
      </div>
      <h2 className="mt-3 text-2xl leading-tight font-black tracking-tight text-balance sm:text-[2rem] lg:text-[2.25rem]">{current.title || 'Tu pregunta'}</h2>
      {current.description && <p className="mt-2 text-base whitespace-pre-wrap text-blue-100">{current.description}</p>}
      {!preview && <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-1 font-semibold">
        <span><b className="mr-1 text-xl">{count}</b> {count === 1 ? 'participante' : 'participantes'}</span>
        {!discussionOnly && <span><b className="mr-1 text-xl">{total}</b> {total === 1 ? 'voto' : 'votos'}</span>}
        <button className="inline-flex items-center gap-1.5 py-2 text-sky-200 hover:underline disabled:opacity-50" onClick={refresh} disabled={busy}>
          <Icon name="refresh" size={16} />{discussionOnly?'Actualizar conversación':'Actualizar resultados'}
        </button>
        {!user && !current.closed_at && <button className={secondary} onClick={signIn}>Inicia sesión para participar</button>}
        {admin && <DebateActions key={current.closed_at || 'open'} {...{current,save,busy,onEdit}} />}
      </div>}
      {!preview && <p className="mt-1 text-xs text-slate-300">Desde {date(current.created_at)}{current.closed_at && ' · Cierre '+date(current.closed_at)}</p>}
    </div>
  </header>
}
