import { useEffect, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import Candidates from '../components/debates/Candidates.jsx'
import Discussion from '../components/debates/Discussion.jsx'
import { date, field, panel, primary, secondary } from '../components/debates/ui.js'
import { scheduleLoad } from '../services/scheduleLoad.js'

const demo = import.meta.env.DEBATE_DEMO
const service = demo ? import('../services/debatePreview.js') : import('../services/debates.js')

function CreateDebate({ save, busy }) {
  const [creating,setCreating] = useState(false)
  if (!creating) return <button className={primary} onClick={() => setCreating(true)}>Crear debate</button>
  return <form className={panel + ' w-full space-y-3'} onSubmit={async e => {
    e.preventDefault()
    const data = Object.fromEntries(new FormData(e.target))
    if (await save('create',data)) setCreating(false)
  }}>
    <label className="block font-bold">Pregunta<input required pattern=".*\S.*" className={field} name="title" maxLength={160} /></label>
    <label className="block font-bold">Temática<input required pattern=".*\S.*" className={field} name="topic" maxLength={60} placeholder="Dirección, interpretación…" /></label>
    <label className="block font-bold">Descripción opcional<textarea className={field} name="description" maxLength={1200} /></label>
    <div className="flex flex-wrap gap-2">
      <button disabled={busy} className={primary}>Abrir debate</button>
      <button type="button" className={secondary} onClick={() => setCreating(false)}>Cancelar</button>
    </div>
  </form>
}

function CloseDebate({ save, busy }) {
  const [confirming,setConfirming] = useState(false)
  const [lock,setLock] = useState(false)
  return confirming ? <div className="mt-4 space-y-3 border-t border-gray-200 pt-4">
    <strong>El cierre de propuestas y votos es definitivo.</strong>
    <label className="flex items-center gap-2">
      <input type="checkbox" checked={lock} onChange={e => setLock(e.target.checked)} />
      Bloquear también nuevos comentarios y respuestas
    </label>
    <div className="flex flex-wrap gap-2">
      <button disabled={busy} className="rounded-xl bg-red-700 px-4 py-2 font-bold text-white" onClick={() => save('close',{comments_locked:lock})}>Confirmar cierre</button>
      <button className={secondary} onClick={() => setConfirming(false)}>Cancelar</button>
    </div>
  </div> : <button className="mt-3 font-bold text-red-600" onClick={() => setConfirming(true)}>Cerrar debate</button>
}

function Board(props) {
  const { current, candidates, participants, admin, user, busy, save, signIn, refresh } = props
  const [candidate,setCandidate] = useState('')
  const inputRef = useRef(null)
  const total = candidates.reduce((sum,c) => sum + c.votes,0)
  function discuss(id) {
    setCandidate(id)
    inputRef.current?.focus({preventScroll:true})
    inputRef.current?.scrollIntoView({block:'center'})
  }
  return <>
    <header className={panel + ' sm:p-7'}>
      <div className="flex flex-wrap items-center gap-2 font-semibold text-gray-600">
        <span className={'rounded-full px-3 py-1 text-xs font-bold ' + (current.closed_at ? 'bg-gray-100 text-gray-700' : 'bg-emerald-50 text-emerald-700')}>
          {current.closed_at ? 'Cerrado' : '● Abierto'}
        </span>
        <span>{current.topic}</span>
        <span className="text-xs">Desde {date(current.created_at)}{current.closed_at && ' · Cierre '+date(current.closed_at)}</span>
      </div>
      <h2 className="mt-3 text-2xl font-black tracking-tight sm:text-3xl">{current.title}</h2>
      {current.description && <p className="mt-2 text-base whitespace-pre-wrap text-gray-600">{current.description}</p>}
      <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 font-bold">
        <span><b className="mr-1 text-xl text-blue-700">{participants}</b> {participants === 1 ? 'participante' : 'participantes'}</span>
        <span><b className="mr-1 text-xl text-blue-700">{total}</b> {total === 1 ? 'voto' : 'votos'}</span>
        <button className="font-bold text-blue-700 disabled:opacity-50" onClick={refresh} disabled={busy}>Actualizar resultados</button>
        {!user && !current.closed_at && <button className={secondary} onClick={signIn}>Inicia sesión para participar</button>}
      </div>
      {admin && !current.closed_at && <CloseDebate {...{save,busy}} />}
    </header>
    <div className="grid gap-6 lg:grid-cols-[1.25fr_1fr]">
      <Candidates {...props} discuss={discuss} />
      <Discussion {...props} {...{candidate,setCandidate,inputRef}} />
    </div>
  </>
}

function Feed({ user, admin, signIn, id, select }) {
  const [snapshot,setSnapshot] = useState(null)
  const [error,setError] = useState('')
  const [busy,setBusy] = useState(false)
  const [revision,setRevision] = useState(0)
  const [loadError,setLoadError] = useState(false)
  useEffect(() => scheduleLoad(async signal => {
    try {
      const data = await (await service).load(id,user)
      if (!signal.aborted) {
        setSnapshot(data)
        setLoadError(false)
      }
    } catch {
      if (!signal.aborted) setLoadError(true)
    } finally {
      if (!signal.aborted) setBusy(false)
    }
  }),[id,user,revision])

  function refresh() {
    setBusy(true)
    setRevision(n => n+1)
  }

  async function save(action,data) {
    if (busy) return false
    setBusy(true)
    setError('')
    try {
      const result = await (await service).write(action,data,snapshot.current?.id,user)
      if (action === 'create') select(result.id)
      return true
    } catch (e) {
      setError(e.code === '23505'
        ? action === 'propose' ? 'Ya se propuso a esta persona. Puedes votarla en la lista.' : 'Ya habías votado.'
        : 'No se pudo guardar. Comprueba los permisos y el estado del debate.')
      return false
    } finally {
      refresh()
    }
  }
  const { debates, current } = snapshot || {}
  if (loadError) return <div role="alert">No se pudieron cargar los debates. <button className={secondary} onClick={() => setRevision(n=>n+1)}>Reintentar</button></div>
  if (!snapshot) return <p role="status">Cargando debates…</p>
  return <>
    <div className="flex flex-wrap items-center justify-between gap-3">
      <h1 className="text-3xl font-black tracking-tight sm:text-4xl">Debates de cine</h1>
      {admin && <CreateDebate {...{save,busy}} />}
    </div>
    {error && <div role="alert" className="fixed inset-x-4 bottom-5 z-40 mx-auto flex max-w-lg items-center justify-between gap-2 rounded-xl bg-slate-900 p-4 text-white shadow-xl">
      {error}<button className="p-2" onClick={() => setError('')}>Cerrar</button>
    </div>}
    {!current ? <p className={panel}>Todavía no hay debates publicados.</p> : <>
      <select aria-label="Elegir debate" className={field} value={current.id} disabled={busy} onChange={e => select(e.target.value)}>
        {debates.map(d => <option key={d.id} value={d.id}>{d.closed_at ? 'Cerrado' : 'Abierto'} · {d.title}</option>)}
      </select>
      <Board key={current.id} {...snapshot} {...{user,admin,signIn,busy,save,refresh}} />
    </>}
  </>
}

export default function CinemaDebates({ userId, isAdmin, onSignIn }) {
  const [params,setParams] = useSearchParams()
  const id = params.get('id')
  const [viewer,setViewer] = useState('ana')
  const [profiles,setProfiles] = useState({})
  useEffect(() => {
    if (demo) service.then(api => setProfiles(api.profiles))
  },[])
  const user = demo ? viewer : userId
  return <div className="space-y-5 text-sm wrap-anywhere text-gray-900">
    {demo && <aside className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-amber-50 px-4 py-2 text-amber-800 dark:text-amber-200">
      <span><strong>Demo aislada.</strong> Los cambios se borran al recargar.</span>
      <label>Perfil de prueba <select className="rounded-lg bg-white p-2 text-gray-900" value={viewer} onChange={e => setViewer(e.target.value)}>
        {Object.entries(profiles).map(([key,name]) => <option key={key} value={key}>{name}</option>)}
      </select></label>
    </aside>}
    <Feed key={JSON.stringify([id,user])} user={user} admin={demo ? viewer === 'admin' : isAdmin}
      signIn={demo ? () => setViewer('ana') : onSignIn} id={id} select={id => setParams({id})} />
  </div>
}
