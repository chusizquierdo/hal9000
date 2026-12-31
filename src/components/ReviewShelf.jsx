import { useEffect, useState } from 'react'
import { BadgeCheck, Bookmark, BookmarkCheck, Star, Trash2 } from 'lucide-react'
import { directory } from '../services/directory.js'
import { supabase } from '../services/supabaseClient.js'
import { scheduleLoad } from '../services/scheduleLoad.js'
import { Poster } from './Interface.jsx'

// Fetch counts and at most one latest author per visible title. The personal
// lists are embedded only when signed in. Never download the reviews' bodies.
async function summaries(ids,userId,signal) {
  const personal = userId ? ',mine:reviews(id),watchlist(id)' : ''
  let query = supabase.from('media_items')
    .select('id,reviews(count),latest:reviews(user_id)'+personal)
    .in('id',ids).order('created_at',{ascending:false,nullsFirst:false,referencedTable:'latest'})
    .order('id',{ascending:false,referencedTable:'latest'}).limit(1,{referencedTable:'latest'})
  if (userId) query = query.eq('mine.user_id',userId).eq('watchlist.user_id',userId)
  const {data} = await query.abortSignal(signal)
  if(!data || signal.aborted) return {}
  const authors = [...new Set(data.map(row=>row.latest?.[0]?.user_id).filter(Boolean))]
  const profiles = authors.length ? await directory(supabase,'id,username,avatar_url',q=>q.in('id',authors).abortSignal(signal)) : {}
  const people = new Map((profiles.data || []).map(p=>[p.id,p]))
  return Object.fromEntries(data.map(row=>[row.id,{
    count: row.reviews?.[0]?.count, author:people.get(row.latest?.[0]?.user_id),
    rated:!!row.mine?.length, pending:row.watchlist?.[0]?.id
  }]))
}

function SaveTitle({item,userId,pending}) {
  const [saved,setSaved] = useState(pending)
  const [busy,setBusy] = useState(false)
  const [error,setError] = useState(false)
  async function toggle() {
    if(busy) return
    setBusy(true)
    setError(false)
    try {
      const result = saved
        ? await supabase.from('watchlist').delete().eq('id',saved).eq('user_id',userId)
        : await supabase.from('watchlist').insert({user_id:userId,media_item_id:item.id}).select('id').single()
      if(result.error) throw result.error
      setSaved(saved ? null : result.data.id)
    } catch { setError(true) } finally { setBusy(false) }
  }
  const label = (saved?'Quitar de pendientes · ':'Añadir a pendientes · ')+item.title
  return <>
    <button className="save-title" aria-label={label} title={label} aria-pressed={!!saved} disabled={busy} onClick={toggle}>
      {saved ? <BookmarkCheck/> : <Bookmark/>}
    </button>
    {error&&<span role="alert" className="save-error">No se pudo actualizar la lista.</span>}
  </>
}

function excerpt(review) {
  if(!review?.comment || review.is_spoiler) return ''
  // The feed may truncate a spoiler before its closing tag.
  return review.comment.replace(/\[spoiler\][\s\S]*?(?:\[\/spoiler\]|$)/gi,'[Spoiler]').replace(/\*+/g,'')
}

export default function ReviewShelf({items,view,userId,personal,isAdmin,onDelete,onViewMovie}) {
  const [extra,setExtra] = useState(null)
  const ids = JSON.stringify(items.map(m=>m.id))
  useEffect(()=>scheduleLoad(async signal=>{
    if(ids==='[]') return
    const data = await summaries(JSON.parse(ids),userId,signal)
    if(!signal.aborted) setExtra({ids,userId,data})
  }),[ids,userId])
  return <div className={'cinema-grid '+view}>
    {items.map(item=>{
      const info = extra?.ids===ids && extra.userId===userId ? extra.data[item.id] : null
      const author = !personal && info?.author
      const comment = excerpt(item.firstReview)
      const score = item.avg>0 ? item.avg.toFixed(1) : '—'
      return <article className="film-card" key={item.id}>
        <div className="film-art">
          <Poster src={item.poster_url} title={item.title}/>
          <span className="film-score"><Star size={15} fill="currentColor"/>{score}</span>
          {userId&&info&&<SaveTitle key={userId} {...{userId,item}} pending={info.pending}/>}
          {isAdmin&&<button className="remove-title" title="Eliminar contenido" aria-label={'Eliminar contenido · '+item.title}
            onClick={event=>onDelete(item.id,item.title,event)}><Trash2 size={16}/></button>}
        </div>
        <div className="film-copy">
          <div className="film-facts"><span>{item.media_type==='tv'?'Serie':'Película'}</span>
            <span>{item.year || (item.tmdbLoaded?'Año no disponible':'…')}</span>
            {info?.rated&&<BadgeCheck className="rated" aria-label="Ya valorada" size={16}/>}
          </div>
          <h2><button onClick={()=>onViewMovie(item.id,item.media_type==='tv'?'tv':'movie')}>{item.title}</button></h2>
          {item.genres?.length>0&&<p className="film-genres">{item.genres.slice(0,2).join(' • ')}</p>}
          {comment&&<blockquote>{comment}</blockquote>}
          {(author||personal||info?.count>0)&&<footer>
            {(author||personal)&&<span className="film-author">
              {author?.avatar_url?<img src={author.avatar_url} alt="" loading="lazy"/>:<b>{personal?'T':author.username?.[0]}</b>}
              <span>{personal?'Tu reseña':author.username}</span>
            </span>}
            {info?.count>0&&<span>{info.count} {info.count===1?'reseña':'reseñas'}</span>}
          </footer>}
        </div>
      </article>
    })}
  </div>
}
