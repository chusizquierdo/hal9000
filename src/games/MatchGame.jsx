import { useSearchParams } from 'react-router-dom'
import { useState, useEffect } from 'react'
import { Check, Heart, X } from 'lucide-react'
import { HOLLYWOOD_ACTORS } from '../constants/listados.js'
import { scheduleLoad } from '../services/scheduleLoad.js'
import { catalog, photo, shuffle } from './gameUtils.js'
import { Levels, Loading, Results, Retry } from './GameUI.jsx'

const size = 8
const levels = [
  ['easy','Modo Fácil','Estrellas desde los años 90'],
  ['normal','Modo Medio','Desde los años 60 hasta hoy'],
  ['hard','Modo Cinéfilo','Toda la historia del cine']
]

async function buildPairs(level, signal) {
  const start = {easy:'Brad Pitt', normal:'Robert De Niro'}[level]
  const pool = shuffle(HOLLYWOOD_ACTORS.slice(Math.max(0,HOLLYWOOD_ACTORS.indexOf(start))))
  const candidates = await Promise.all(pool.slice(0,size).map(async name=>{
    const {results} = await catalog('search/person?language=es-ES&query='+encodeURIComponent(name),signal)
    const person = results?.find(p=>p.name===name) || results?.[0]
    if (!person) return null
    const {cast=[]} = await catalog('person/'+person.id+'/movie_credits?language=es-ES',signal)
    return {name,id:person.id, image:photo(person.profile_path,'w185'), cast}
  }))
  if (candidates.some(c=>!c) || new Set(candidates.map(c=>c.id)).size!==size) return null
  // Excluir todas las películas compartidas por dos intérpretes de este tablero.
  const key = title=>title?.trim().toLowerCase()
  const titles = candidates.map(({cast})=>new Set(cast.map(m=>key(m.title))))
  const pairs = candidates.map(({name,id,image,cast},i)=>{
    const choices = cast.filter(m=>m.title && m.poster_path &&
      !titles.some((set,j)=>j!==i && set.has(key(m.title))))
      .sort((a,b)=>Number(b.order<=3)-Number(a.order<=3) || b.popularity-a.popularity)
    const movie = shuffle(choices.slice(0,10))[0]
    return movie && {id, actor:name, image, movie:movie.title, poster:photo(movie.poster_path,'w185')}
  })
  return pairs.every(Boolean) ? {actors:shuffle(pairs),movies:shuffle(pairs)} : null
}

function Board({userId,level,onExit,onRestart}) {
  const [board,setBoard] = useState(null)
  const [failed,setFailed] = useState(false)
  const [selected,setSelected] = useState(null)
  const [wrong,setWrong] = useState(null)
  const [matches,setMatches] = useState([])
  const [score,setScore] = useState(0)
  const [lives,setLives] = useState(3)
  useEffect(()=>scheduleLoad(async signal=>{
    try {
      const pairs = await buildPairs(level,signal)
      if (pairs && !signal.aborted) {setBoard(pairs); return}
    } catch { /* No se inicia una partida incompleta. */ }
    if (!signal.aborted) setFailed(true)
  }),[level])
  useEffect(()=>{
    if (!wrong) return
    const timer=setTimeout(()=>setWrong(null),900)
    return ()=>clearTimeout(timer)
  },[wrong])

  function choose(side,id) {
    if (wrong || !lives || matches.includes(id)) return
    if (!selected || side===selected.side) {
      setSelected(selected?.id===id ? null : {side,id})
      return
    }
    if (id===selected.id) {
      setMatches([...matches,id])
      setScore(score+100)
    } else {
      setWrong({[side]:id,[selected.side]:selected.id})
      setLives(lives-1)
      setScore(Math.max(0,score-25))
    }
    setSelected(null)
  }
  if (failed) return <Retry onRetry={onRestart}>No se pudieron reunir ocho parejas distintas. Prueba con otro reparto.</Retry>
  if (!board) return <Loading>Preparando el reparto y los carteles…</Loading>
  if (!lives || matches.length===size) return <Results title={lives?'¡Has completado el panel!':'Te has quedado sin vidas'}
    score={score} field={'match_'+level+'_score'} userId={userId} onRestart={onRestart} onLevels={onExit}>
    <p>{matches.length} de {size} parejas</p>
    {!lives && <ul className="match-solution">{board.actors.filter(p=>!matches.includes(p.id)).map(p=>
      <li key={p.id}><strong>{p.actor}</strong> · {p.movie}</li>)}</ul>}
  </Results>
  function column(side,items) {
    return <div><h2>{side==='actor'?'Reparto':'Películas'}</h2>
      {items.map(item=>{
        const paired = matches.includes(item.id)
        const error = wrong?.[side]===item.id
        const pressed = selected?.side===side && selected.id===item.id
        return <button key={item.id} disabled={paired || !!wrong} aria-pressed={pressed}
          data-answer={paired?'yes':error?'no':''} onClick={()=>choose(side,item.id)}>
          <img src={side==='actor'?item.image:item.poster} alt={item[side]} aria-hidden="true"
            hidden={side==='actor'&&!item.image} onError={e=>{e.currentTarget.hidden=true}}/>
          <span>{item[side]}</span>
          {paired ? <Check size={16}/> : error && <X size={16}/>}
        </button>
      })}
    </div>
  }
  return <div className="game-panel">
    <div className="game-stats"><span>{matches.length} / {size} parejas</span>
      <span aria-label={lives+' vidas'} className="game-lives">{[1,2,3].map(n=>
        <Heart key={n} size={17} fill={n<=lives?'currentColor':'none'}/>)}</span>
      <strong>{score} pts</strong><button onClick={onExit}>Salir</button>
    </div>
    <p className="game-note" role="status">{wrong ? 'Esa pareja no coincide. Pierdes una vida.' :
      selected ? (selected.side==='actor' ? 'Elige su película.' : 'Elige quién aparece en ella.') :
        'Une cada intérprete con su película. Sumas 100 por acierto y pierdes 25 por fallo.'}</p>
    <div className="match-board">{column('actor',board.actors)}{column('movie',board.movies)}</div>
  </div>
}

export default function MatchGame({userId}) {
  const [params,setParams] = useSearchParams()
  const level = levels.find(([id])=>id===params.get('nivel'))?.[0]
  const setLevel = id=>setParams(id?{nivel:id}:{},{replace:true})
  const [attempt,setAttempt] = useState(0)
  return level ? <Board key={level+attempt} userId={userId} level={level} onExit={()=>setLevel(null)} onRestart={()=>setAttempt(attempt+1)}/> :
    <Levels intro="Ocho parejas, tres vidas. Toca un nombre y un cartel para emparejarlos." options={levels} onSelect={setLevel}/>
}
