import { useEffect, useState } from 'react'
import { ArrowDown, ArrowUp, Film } from 'lucide-react'
import { POPULAR_MOVIES_POOL } from '../constants/listados.js'
import { scheduleLoad } from '../services/scheduleLoad.js'
import { Button } from '../components/Interface.jsx'
import { catalog, matchTitle, photo, shuffle } from './gameUtils.js'
import { Feedback, Loading, Results, Retry, Round } from './GameUI.jsx'

const rounds = 10
const ordered = list => list.every((movie,i) => !i || list[i-1].year < movie.year)

function Timeline({round, score, onNext}) {
  const [movies,setMovies] = useState([])
  const [retry,setRetry] = useState(0)
  const [failed,setFailed] = useState(false)
  const [dragged,setDragged] = useState(null)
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
    if (revealed || from===null || from===to || to<0 || to>=movies.length) return
    const next = [...movies]
    next.splice(to,0,...next.splice(from,1))
    setMovies(next)
    setChanged(true)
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
  return <div className="game-panel">
    <Round label="Ronda" index={round} total={rounds} score={score+(won?points:0)}>
      {!revealed && <span>{points} pts en juego</span>}
    </Round>
    <h2 className="game-prompt">{revealed ? 'Orden de estreno' : 'De la más antigua a la más reciente'}</h2>
    {!revealed && <p className="game-note" role="status">{misses
      ? 'Último intento. Cambia el orden y vuelve a comprobarlo.'
      : 'Usa las flechas o arrastra las películas. Tienes dos intentos.'}</p>}
    <ol className="time-list">{movies.map((movie,i)=>
      <li key={movie.id} draggable={!revealed} data-dragging={dragged===i}
        onDragStart={e=>{e.dataTransfer.setData('text/plain',String(i)); setDragged(i)}}
        onDragOver={e=>e.preventDefault()} onDrop={e=>{e.preventDefault(); move(dragged,i); setDragged(null)}}
        onDragEnd={()=>setDragged(null)}>
        <span>{i+1}</span>
        {movie.poster ? <img src={movie.poster} alt="" draggable="false" onError={e=>{e.currentTarget.hidden=true}}/> : <Film size={24}/>}
        <h3>{movie.title}</h3>
        {revealed ? <strong>{movie.year}</strong> : <>
          <button aria-label={'Subir '+movie.title} disabled={!i} onClick={()=>move(i,i-1)}><ArrowUp size={19}/></button>
          <button aria-label={'Bajar '+movie.title} disabled={i===movies.length-1} onClick={()=>move(i,i+1)}><ArrowDown size={19}/></button>
        </>}
      </li>)}</ol>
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
