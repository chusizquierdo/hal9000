import { useEffect, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import Candidates from '../components/debates/Candidates.jsx'
import { SubjectPoll } from '../components/debates/DebateSubject.jsx'
import Discussion from '../components/debates/Discussion.jsx'
import DebateHeader from '../components/debates/DebateHeader.jsx'
import Icon from '../components/debates/Icon.jsx'
import DebateForm from '../components/debates/DebateForm.jsx'
import { field, primary, secondary } from '../components/debates/ui.js'
import { DebateTitle, EmptyCinema } from '../components/debates/Cinema.jsx'
import { scheduleLoad } from '../services/scheduleLoad.js'

const service = import.meta.env.LOCAL_DEBATES ? import('../services/debateLocal.js') : import('../services/debates.js')

function Board(props) {
  const [candidate,setCandidate] = useState('')
  const inputRef = useRef(null)
  function discuss(id) {
    setCandidate(id)
    inputRef.current?.focus({preventScroll:true})
    inputRef.current?.scrollIntoView({block:'center'})
  }
  const subject=props.current.subject
  const discussionOnly=subject && !subject.options.length
  return <>
    <DebateHeader {...props} />
    <div className={discussionOnly?'mx-auto max-w-3xl':'grid gap-6 lg:grid-cols-[1.25fr_1fr]'}>
      {subject ? !discussionOnly && <SubjectPoll {...props}/> : <Candidates {...props} discuss={discuss} />}
      <Discussion {...props} {...{candidate,setCandidate,inputRef}} />
    </div>
  </>
}

function Feed({ user, admin, signIn, id, select }) {
  const [snapshot,setSnapshot] = useState(null)
  const [editor,setEditor] = useState(null)
  const [error,setError] = useState('')
  const [busy,setBusy] = useState(false)
  const [revision,setRevision] = useState(0)
  const [loadError,setLoadError] = useState(false)
  useEffect(() => scheduleLoad(async signal => {
    try {
      const data = await (await service).load(id)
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
      const result = await (await service).write(action,data,snapshot.current?.id)
      if (action === 'create') select(result.id)
      if (action === 'deleteDebate') select(null)
      return true
    } catch (e) {
      if (e.code === '23503' && ['updateDebate','propose'].includes(action)) {
        setError('El catálogo o las candidaturas han cambiado. Revisa el debate actualizado.')
      } else if (e.code === '23505') {
        setError(action === 'create' && data.subject ? 'Cada opción de la encuesta debe ser distinta.' : action === 'propose' ? 'Esa candidatura ya está en la lista. Puedes votarla allí.' : 'Ya habías votado.')
      } else {
        setError('No se pudo completar la operación. Comprueba los permisos y el estado del debate.')
      }
      return false
    } finally {
      refresh()
    }
  }
  const { debates, current } = snapshot || {}
  const editing = admin && editor && (editor === 'new' || editor === current?.id)
  if (loadError) return <><DebateTitle /><div role="alert">No se pudieron cargar los debates. <button className={secondary} onClick={() => setRevision(n=>n+1)}>Reintentar</button></div></>
  if (!snapshot) return <><DebateTitle /><p role="status">Cargando debates…</p></>
  return <>
    <DebateTitle>
      {current && debates.length > 1 && <select aria-label="Elegir debate" className={field + ' truncate shadow-sm lg:w-[min(34vw,28rem)]'} value={current.id} disabled={busy || !!editing} onChange={e => select(e.target.value)}>
        {debates.map(d => <option key={d.id} value={d.id}>{d.closed_at ? 'Cerrado' : 'Abierto'} · {d.subject && d.subject.name+' · '}{d.title}</option>)}
      </select>}
      {admin && !editing && <button aria-label="Crear debate" className={primary + ' shrink-0 only:w-full sm:only:w-auto'} disabled={busy} onClick={() => setEditor('new')}>
        <Icon name="plus" /><span className={debates.length > 1 ? 'max-sm:sr-only' : undefined}>Crear debate</span>
      </button>}
    </DebateTitle>
    {error && <div role="alert" className="fixed inset-x-4 bottom-[calc(var(--dock)+var(--bottom)+16px)] z-50 mx-auto flex max-w-lg items-center justify-between gap-2 rounded-xl bg-slate-900 p-4 text-white shadow-xl">
      {error}<button className="p-2" onClick={() => setError('')}>Cerrar</button>
    </div>}
    {editing && <DebateForm supportsSubjects={!current || Object.prototype.hasOwnProperty.call(current,'subject')} {...{save,busy}} cancel={() => setEditor(null)}
      current={editor === 'new' ? null : current} candidates={editor === 'new' ? [] : snapshot.candidates} />}
    <div hidden={!!editing} className="space-y-5">
      {!current ? <EmptyCinema /> :
        <Board key={[current.id,current.candidate_type,current.candidate_filter].join(':')} {...snapshot} {...{user,admin,signIn,busy,save,refresh}}
          onEdit={() => setEditor(current.id)} />}
    </div>
  </>
}

export default function CinemaDebates({ userId, isAdmin, onSignIn }) {
  const [params,setParams] = useSearchParams()
  const id = params.get('id')
  return <div className="space-y-5 text-sm wrap-anywhere text-gray-900">
    <Feed key={JSON.stringify([id,userId])} user={userId} admin={isAdmin}
      signIn={onSignIn} id={id} select={id => id ? setParams({id}) : setParams({},{replace:true})} />
  </div>
}
