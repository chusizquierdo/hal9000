import { useEffect, useState } from 'react'
import { ArrowDown, ArrowUp, Film, GripVertical } from 'lucide-react'
import { POPULAR_MOVIES_POOL } from '../constants/listados.js'
import { scheduleLoad } from '../services/scheduleLoad.js'
import { Button } from '../components/Interface.jsx'
import { catalog, matchTitle, photo, shuffle } from './gameUtils.js'
import { Feedback, Loading, Results, Retry, Round } from './GameUI.jsx'

const rounds = 10
const ordered = list => list.every((movie,i) => !i || list[i-1].year < movie.year)

function reorder(list, from, to) {
  const next = [...list]
  next.splice(to,0,...next.splice(from,1))
  return next
}

function Timeline({round, score, onNext}) {
  const [movies,setMovies] = useState([])
  const [retry,setRetry] = useState(0)
  const [failed,setFailed] = useState(false)
  const [drag,setDrag] = useState(null)
  const [misses,setMisses] = useState(0)
  const [won,setWon] = useState(false)
  const [changed,setChanged] = useState(true)
  const points = misses ? 60 : 100
  const revealed = won || misses===2
  useEffect(()=>scheduleLoad(async signal=>{
    window.scrollTo(0,0)
    const list = []
    try {
      for (const title of shuffle(POPULAR_MOVIES_POOL).slice(0,15)) {
        const {results} = await catalog('search/movie?language=es-ES&query='+encodeURIComponent(title),signal)
        if (signal.aborted) return
        const movie = matchTitle(results,title)
        const year = Number(movie?.release_date?.slice(0,4))
        if (!year || list.some(m=>m.year===year || m.id===movie.id)) continue
        list.push({id:movie.id, title:movie.title || title, year, poster:photo(movie.poster_path)})
        if (list.length===5) {
          const start = shuffle(list)
          if (ordered(start)) start.reverse()
          setMovies(start)
          return
        }
      }
    } catch { /* Reintento sin consumir la ronda. */ }
    if (!signal.aborted) setFailed(true)
  }),[retry])

  function move(from,to) {
    if (revealed || from===to || to<0 || to>=movies.length) return
    setMovies(reorder(movies,from,to))
    setChanged(true)
  }
  function drop(event) {
    if (!drag) return
    event.preventDefault()
    move(drag.from,drag.to)
    setDrag(null)
  }
  function verify() {
    if (ordered(movies)) setWon(true)
    else {
      setChanged(false)
      setMisses(misses+1)
      if (misses===1) setMovies([...movies].sort((a,b)=>a.year-b.year))
    }
  }

  if (failed) return <Retry onRetry={()=>{setFailed(false); setRetry(retry+1)}}>
    No se pudo completar la ronda con cinco películas de años distintos.</Retry>
  if (!movies.length) return <Loading>Preparando cinco estrenos…</Loading>
  // Mantener los destinos fijos mientras se arrastra. Solo se confirma al soltar.
  const preview = drag ? reorder(movies,drag.from,drag.to) : movies
  return <div className="game-panel time-panel">
    <Round label="Ronda" index={round} total={rounds} score={score+(won?points:0)}>
      {!revealed && <span>{points} pts en juego</span>}
    </Round>
    <h2 className="game-prompt">{revealed ? 'Orden de estreno' : 'De la más antigua a la más reciente'}</h2>
    {!revealed && <p className="game-note" role="status">{misses
      ? 'Último intento. Cambia el orden y vuelve a comprobarlo.'
      : <>Arrastra las fichas<span className="time-direction"> de izquierda a derecha</span> o usa las flechas. Tienes dos intentos.</>}</p>}
    <ol className="time-list" onDragOver={e=>{
      if (!drag) return
      e.preventDefault()
      e.dataTransfer.dropEffect='move'
    }} onDrop={drop}>
      {preview.map((movie,i)=>
        <li key={movies[i].id} draggable={!revealed} data-dragging={drag?.to===i}
          onDragStart={e=>{
            e.dataTransfer.effectAllowed='move'
            e.dataTransfer.setData('text/plain',movie.title)
            setDrag({from:i,to:i})
          }}
          onDragOver={()=>{if (drag && i!==drag.to) setDrag({...drag,to:i})}}
          onDragEnd={()=>setDrag(null)}>
          <span>{i+1}</span>
          <div className="time-poster">
            <Film size={24} aria-hidden="true"/>
            {movie.poster && <img key={movie.id} src={movie.poster} alt="" draggable="false" onError={e=>{e.currentTarget.hidden=true}}/>}
          </div>
          <h3>{movie.title}</h3>
          {revealed ? <strong>{movie.year}</strong> : <div className="time-controls">
            <button aria-label={'Subir '+movie.title} disabled={!i} onClick={()=>move(i,i-1)}><ArrowUp size={19}/></button>
            <GripVertical size={18} aria-hidden="true"/>
            <button aria-label={'Bajar '+movie.title} disabled={i===movies.length-1} onClick={()=>move(i,i+1)}><ArrowDown size={19}/></button>
          </div>}
        </li>)}
    </ol>
    {revealed ? <Feedback title={won ? '¡Orden correcto! +'+points+' pts' : 'Se acabaron los intentos. Arriba tienes la solución.'}
      success={won} action={round===rounds?'Ver resultados':'Siguiente ronda'} onNext={()=>onNext(won?points:0)}/> :
      <Button disabled={!changed} onClick={verify}>Comprobar orden</Button>}
  </div>
}

export default function TimelineGame({userId}) {
  const [round,setRound] = useState(1)
  const [score,setScore] = useState(0)
  if (round>rounds) return <Results title="Cronología completada" userId={userId} field="timeline_score"
    score={score} onRestart={()=>{setRound(1); setScore(0)}}/>
  return <Timeline key={round} round={round} score={score} onNext={points=>{setRound(round+1); setScore(score+points)}}/>
}
