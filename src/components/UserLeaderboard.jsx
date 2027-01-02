import { useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { ChevronDown, Clapperboard, Play, Search, Star, Trophy } from 'lucide-react'
import * as Sentry from '@sentry/react'
import { Button, EmptyState, Pager } from './Interface.jsx'
import { directory } from '../services/directory.js'
import { scheduleLoad } from '../services/scheduleLoad.js'
import { supabase } from '../services/supabaseClient.js'
import { games, gameIds, scoreFields } from '../games/gameCatalog.js'
import { challengeIds } from '../games/challenges.js'
import { duelModes, duelScoreId, modeIds } from '../games/duel.js'
import { deviceOnly, onlineScores, rankingScores } from '../games/challengeScores.js'
import { rankingUrl } from '../games/rankingLinks.js'
import './leaderboard.css'

const critics = {name:'Críticos',icon:Clapperboard}
const levels = ['easy','normal','hard']
const pageSize = 10
const boardIds = ['critics',...gameIds]
const descriptions = {
  critics:'Elige a un crítico para leer sus reseñas.',
  quiz:'Mejor resultado de cada jugador en 20 preguntas.',
  pixel:'Puntos acumulados en todas las partidas de Pixelado.',
  timeline:'Mejor puntuación en diez rondas de estrenos.',
  wordle:'Mejor puntuación al identificar diez películas por sus fotogramas.',
  soup:'Mejor tiempo de cada jugador en el nivel seleccionado.',
  match:'Mejor puntuación en el nivel seleccionado.'
}

function boardField(game,mode) {
  if (game==='critics') return 'review_count'
  if (game==='soup') return 'sopa_'+mode+'_time'
  if (game==='match') return 'match_'+mode+'_score'
  if (game==='taquilla') return duelScoreId(mode)
  return challengeIds.includes(game) ? game : game+'_score'
}

function formatScore(game,score) {
  if (game==='critics') return score+(score===1?' reseña':' reseñas')
  if (!score) return 'Sin récord'
  if (game==='soup') return Math.floor(score/60)+':'+String(score%60).padStart(2,'0')+' min'
  return score+' pts'
}

async function profiles(signal) {
  const rows = []
  const fields = ['id','username','review_count',...scoreFields].join(',')
  const size = 500
  while (!signal.aborted) {
    const {data,error} = await directory(supabase,fields,query=>query.order('id')
      .range(rows.length,rows.length+size-1).abortSignal(signal))
    if (error) throw error
    rows.push(...data)
    if (data.length<size) break
  }
  return rows.map(row=>({...row,review_count:row.review_count ?? row.reviews?.[0]?.count ?? 0,
    name:row.username || 'Usuario anónimo'}))
}

function BoardPicker({game,select}) {
  const [open,setOpen] = useState(false)
  const {name,icon:Icon} = games[game] || critics
  return <div className="board-picker">
    <button className="board-toggle" aria-expanded={open} aria-controls="ranking-games"
      onClick={()=>setOpen(!open)}><Icon size={18}/>{name}<ChevronDown size={18}/></button>
    <div id="ranking-games" className="board-tabs" data-open={open} role="group" aria-label="Clasificaciones">
      {boardIds.map(id=>{
        const {name,icon:Symbol} = games[id] || critics
        return <button key={id} aria-pressed={game===id} onClick={()=>{setOpen(false);select(id)}}>
          <Symbol size={17}/>{name}
        </button>
      })}
    </div>
  </div>
}

function ModePicker({game,mode,select}) {
  if (game==='taquilla') return <label className="board-mode">Modalidad
    <select value={mode} onChange={event=>select(game,event.target.value)}>
      {modeIds.map(id=><option key={id} value={id}>{duelModes[id].name}</option>)}
    </select>
  </label>
  if (game!=='soup' && game!=='match') return null
  const labels = game==='soup'?['Fácil','Normal','Difícil']:['Fácil','Medio','Cinéfilo']
  return <div className="board-levels" role="group" aria-label="Dificultad del ranking">
    {levels.map((id,i)=><button key={id} aria-pressed={mode===id} onClick={()=>select(game,id)}>{labels[i]}</button>)}
  </div>
}

function Reviews({id,onViewMovie}) {
  const [reviews,setReviews] = useState(null)
  const [failed,setFailed] = useState(false)
  useEffect(()=>scheduleLoad(async signal=>{
    const {data,error} = await supabase.from('reviews')
      .select('id,rating,comment,created_at,media_items(id,title,media_type)')
      .eq('user_id',id).order('created_at',{ascending:false}).abortSignal(signal)
    if (signal.aborted) return
    if (error) { Sentry.captureException(error); setFailed(true) }
    else setReviews(data)
  }),[id])
  return <div className="board-reviews">
    <h3>Historial de críticas</h3>
    {failed ? <p role="alert">No se pudieron leer las reseñas.</p> :
      !reviews ? <p role="status">Cargando reseñas…</p> :
      !reviews.length ? <p>Este usuario aún no tiene reseñas.</p> :
      reviews.map(({id,rating,comment,created_at,media_items:item})=><article key={id}>
        <button disabled={!item?.id} onClick={()=>onViewMovie(item.id,item.media_type)}>
          {item?.title || 'Contenido desconocido'}
        </button>
        <b><Star size={15}/>{rating} / 10</b>
        <p>{comment}</p><small>Publicado el {new Date(created_at).toLocaleDateString('es-ES')}</small>
      </article>)}
  </div>
}

function Standings({game,users,scores,userId,onViewMovie}) {
  const [page,setPage] = useState(1)
  const [query,setQuery] = useState('')
  const [expanded,setExpanded] = useState(null)
  const isCritics = game==='critics'
  const ranked = useMemo(()=>{
    const rows = scores ? users.filter(user=>scores.has(user.id)) : users
    return rows.map(user=>({id:user.id,name:user.name,score:scores?.get(user.id) ?? user.score ?? 0}))
      .sort((a,b)=>{
        if (game==='soup' && a.score && b.score) return a.score-b.score
        return b.score-a.score || a.name.localeCompare(b.name,'es')
      }).map((row,index)=>({...row,rank:index+1}))
  },[users,game,scores])
  const filtered = ranked.filter(user=>user.name.toLowerCase().includes(query.trim().toLowerCase()))
  const visible = filtered.slice((page-1)*pageSize,page*pageSize)
  if (!ranked.length) return <EmptyState>{scores && deviceOnly && !userId
    ? 'Inicia sesión para consultar tus marcas en este dispositivo.'
    : 'Aún no hay marcas en esta clasificación.'}</EmptyState>
  return <>
    <div className="board-search"><Search size={18}/>
      <input type="search" value={query} placeholder="Buscar usuario por nombre…" aria-label="Buscar usuario"
        onChange={event=>{setQuery(event.target.value);setPage(1)}}/>
    </div>
    {!visible.length && <EmptyState>No se encontraron usuarios coincidentes.</EmptyState>}
    <ol className="board-list" aria-label="Posiciones">
      {visible.map(({id,name,score,rank})=>{
        const hasRecord = isCritics || score>0
        const place = hasRecord && rank<=3 ? rank : 0
        const Row = isCritics ? 'button' : 'div'
        const selected = id===expanded
        return <li key={id} data-current={id===userId}>
          <Row className="board-row" {...(isCritics ? {
            'aria-expanded':selected,onClick:()=>setExpanded(selected?null:id)
          } : {})}>
            <span className={place?'podium place-'+place:'board-position'}>{hasRecord?rank:'—'}</span>
            <span className="board-name">{name}</span>
            <strong>{formatScore(game,score)}</strong>
            {isCritics && <ChevronDown size={17}/>}
          </Row>
          {isCritics && selected && <Reviews id={id} onViewMovie={onViewMovie}/>}
        </li>
      })}
    </ol>
    <Pager page={page} total={Math.ceil(filtered.length/pageSize)} onChange={n=>{
      setPage(n)
      window.scrollTo({top:0,behavior:'smooth'})
    }}/>
  </>
}

function ChallengeTable({field,userId,game,users}) {
  const [result,setResult] = useState(null)
  const [failed,setFailed] = useState(false)
  const [retry,setRetry] = useState(0)
  useEffect(()=>scheduleLoad(async signal=>{
    try {
      const data = await rankingScores(field,userId,signal)
      if (!signal.aborted) setResult(data)
    } catch (error) {
      if (!signal.aborted) { Sentry.captureException(error);setFailed(true) }
    }
  }),[field,userId,retry])
  if (failed) return <EmptyState error action={<Button onClick={()=>{setFailed(false);setRetry(retry+1)}}>Reintentar</Button>}>
    No se pudo cargar esta clasificación.
  </EmptyState>
  if (!result) return <p role="status">Consultando puntuaciones…</p>
  return <>
    {result.personal>0 && <p className="board-private">Tu récord anterior en este dispositivo es de {result.personal} pts. Solo tú puedes verlo.</p>}
    <Standings game={game} users={users} scores={result.scores} userId={userId}/>
  </>
}

export default function UserLeaderboard({userId,onViewMovie}) {
  const [params] = useSearchParams()
  const navigate = useNavigate()
  const tab = params.get('juego')
  const game = tab==='sopa' ? 'soup' : gameIds.includes(tab) ? tab : 'critics'
  const mode = game==='taquilla' ? (modeIds.includes(params.get('modo')) ? params.get('modo') : 'mixto')
    : (levels.includes(params.get('nivel')) ? params.get('nivel') : 'easy')
  const field = boardField(game,mode)
  const challenge = challengeIds.includes(game)
  const [users,setUsers] = useState(null)
  const [failed,setFailed] = useState(false)
  const [retry,setRetry] = useState(0)
  useEffect(()=>scheduleLoad(async signal=>{
    try {
      const data = await profiles(signal)
      if (!signal.aborted) setUsers(data)
    } catch (error) {
      if (!signal.aborted) { Sentry.captureException(error);setFailed(true) }
    }
  }),[retry])
  function select(id,variant) {
    navigate(id==='critics' ? '/leaderboard' : rankingUrl(id,variant),{replace:true})
  }
  const variant = game==='taquilla'?'?modo='+mode : ['match','soup'].includes(game)?'?nivel='+mode:''
  const route = '/'+game+variant
  const description = descriptions[game] || (deviceOnly ? 'Tus récords en este dispositivo.' :
    onlineScores ? 'Mejor puntuación de cada jugador.' : 'Mejores puntuaciones de los jugadores de este servidor local.')
  return <section className="leaderboards">
    <header>
      <h1><Trophy size={23}/>Panel Global de Rankings</h1>
      <Link to="/juegos">Todos los juegos</Link>
    </header>
    <BoardPicker game={game} select={select}/>
    <div className="board-heading">
      <div>
        <h2>{game==='critics'?'Críticos':games[game].name}</h2>
        <p>{description}</p>
      </div>
      <ModePicker game={game} mode={mode} select={select}/>
      {game!=='critics' && <Link className="hal-button secondary" to={route}><Play size={16}/>Jugar</Link>}
    </div>
    {failed ? <EmptyState error action={<Button onClick={()=>{setFailed(false);setRetry(retry+1)}}>Reintentar</Button>}>
      No se pudieron cargar los perfiles.
    </EmptyState> : !users ? <p role="status">Cargando clasificaciones…</p> :
      challenge ? <ChallengeTable key={field+userId} {...{game,field,users,userId}}/> :
      <Standings key={field} game={game} users={users.map(user=>({...user,score:user[field]}))} userId={userId} onViewMovie={onViewMovie}/>}
  </section>
}
