import { useState } from 'react'
import Icon from './Icon.jsx'
import { date, field, panel, primary, secondary } from './ui.js'

function threads(comments) {
  const children = new Map()
  for (const comment of comments) {
    const parent = comment.parent_id || null
    if (!children.has(parent)) children.set(parent,[])
    children.get(parent).push(comment)
  }
  // Oldest replies first, newest conversations first. Limit visual indentation only.
  const stack = (children.get(null) || []).map(comment => ({comment, depth:0}))
  const result = []
  while (stack.length) {
    const item = stack.pop()
    const replies = children.get(item.comment.id) || []
    if (item.comment.body || replies.length) result.push(item)
    for (let i=replies.length-1;i>=0;i--) {
      stack.push({comment:replies[i], depth:item.depth+1, parent:item.comment})
    }
  }
  return result
}

function Composer({ save, busy, reply, edit, cancel, children, candidate, inputRef, subject }) {
  const [text,setText] = useState(edit?.body || '')
  async function submit(event) {
    event.preventDefault()
    const body = text.trim()
    if (!body) return
    const saved = edit ? await save('edit',{id:edit.id,body})
      : await save('comment',{body, candidate_id:reply?.candidate_id || candidate || null, parent_id:reply?.id || null})
    if (saved) {
      setText('')
      cancel?.()
    }
  }
  return <form className="my-3 space-y-2" onSubmit={submit}>
    {children}
    <textarea ref={inputRef} className={field} rows={3} maxLength={2000} value={text}
      aria-label={edit ? 'Editar mensaje' : reply ? 'Respuesta' : 'Mensaje'}
      placeholder={reply ? 'Escribe tu respuesta…' : subject ? 'Comparte tu opinión sobre '+subject.name+'…' : '¿Qué te hizo elegir esa candidatura?'}
      onChange={event => setText(event.target.value)} />
    <div className="flex flex-wrap items-center justify-end gap-2">
      {cancel && <button type="button" className={secondary} onClick={cancel}>Cancelar</button>}
      <button disabled={busy || !text.trim()} className={primary}>{!edit && <Icon name="send" size={16} />}{edit ? 'Guardar' : reply ? 'Enviar respuesta' : 'Publicar'}</button>
    </div>
  </form>
}

function Message({ comment:c, parent, depth, label, user, admin, save, busy, locked }) {
  const [mode,setMode] = useState('')
  const mine = user && user === c.author_id
  const name = c.username || 'Cinéfilo'
  const action = 'py-2 pr-3 font-bold hover:underline'
  return <article className={'border-gray-200 py-3 ' + (depth ? 'border-l-2 pl-3' : 'border-t')}
    style={{marginLeft:Math.min(depth,3)*12}}>
    {!c.body ? <p className="italic text-gray-500">Mensaje eliminado</p> : <>
      <header className="flex items-center gap-2">
        {/^https:\/\//i.test(c.avatar_url)
          ? <img alt="" src={c.avatar_url} referrerPolicy="no-referrer" className="h-9 w-9 shrink-0 rounded-full object-cover" />
          : <span aria-hidden className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-blue-100 font-black text-blue-700">{name[0].toUpperCase()}</span>}
        <div>
          <strong>{name}</strong>
          {parent && <span className="text-gray-600"> → {parent.body ? parent.username || 'Cinéfilo' : 'Mensaje eliminado'}</span>}
          <div className="text-xs text-gray-500"><time dateTime={c.created_at}>{date(c.created_at)}</time>{c.edited_at && ' · editado'}</div>
        </div>
      </header>
      {label && <p className="mt-3 inline-block rounded-md bg-blue-50 px-2 py-1 text-xs font-bold text-blue-700">Sobre {label}</p>}
      <p className="mt-2 whitespace-pre-wrap text-base">{c.body}</p>
      <div className="flex flex-wrap items-center text-gray-600">
        <button className={action + (c.liked ? ' text-red-600' : '')} aria-pressed={c.liked} disabled={!user || busy}
          onClick={() => save('like',c)}>{c.liked ? '♥' : '♡'} Me gusta · {c.likes}</button>
        {user && !locked && <button className={action} onClick={() => setMode('reply')}>Responder</button>}
        {mine && <button className={action} onClick={() => setMode('edit')}>Editar</button>}
        {(mine || admin) && <button disabled={busy} className={action+' text-red-600'} onClick={() => {
          if (window.confirm('¿Eliminar este mensaje? Las respuestas se conservarán.')) save('edit',{id:c.id,body:null})
        }}>{mine ? 'Eliminar' : 'Moderar'}</button>}
      </div>
      {mode === 'reply' && !locked && <Composer key="reply" reply={c} {...{save,busy}} cancel={() => setMode('')} />}
      {mode === 'edit' && <Composer key="edit" edit={c} {...{save,busy}} cancel={() => setMode('')} />}
    </>}
  </article>
}

export default function Discussion({ current, candidates, comments, user, admin, busy, save, candidate, setCandidate, inputRef, signIn }) {
  const names = new Map(candidates.map(c => [c.id,c.name]))
  const locked = current.comments_locked
  return <section aria-label="Conversación" className={panel + ' min-w-0 self-start'}>
    <h3 className="mb-4 flex items-center gap-2 text-xl font-black tracking-tight">
      <span className="text-blue-700"><Icon name="chat" size={22} /></span>
      Conversación <span className="rounded-full bg-blue-50 px-2.5 py-1 text-xs text-blue-700">{comments.filter(c => c.body).length}</span>
    </h3>
    {locked ? <p className="py-3 text-gray-600">No se admiten nuevos comentarios.</p>
      : user ? <Composer subject={current.subject} {...{save,busy,candidate,inputRef}}>
        {(!current.subject || candidates.length>0) && <select aria-label="Comentar sobre" className={field} value={candidate} onChange={e => setCandidate(e.target.value)}>
          <option value="">Debate general</option>
          {candidates.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
        </select>}
      </Composer> : <button className={secondary + ' my-3'} onClick={signIn}>Inicia sesión para comentar</button>}
    {!comments.length && <p className="border-t border-gray-200 pt-4 text-center text-gray-600">Aún no hay mensajes.</p>}
    {threads(comments).map(item => <Message key={item.comment.id} {...item} label={names.get(item.comment.candidate_id)}
      {...{user,admin,busy,save,locked}} />)}
  </section>
}
