import { useEffect, useState } from 'react'
import { Lightbulb } from 'lucide-react'
import { HOLLYWOOD_ACTORS } from '../constants/listados.js'
import { scheduleLoad } from '../services/scheduleLoad.js'
import { catalog, photo, shuffle } from './gameUtils.js'
import { Loading, Feedback, Results, Retry, Round } from './GameUI.jsx'

const total = 20
const maxPoints = 120

function Face({round, score, used, onNext}) {
  const [person,setPerson] = useState(null)
  const [ready,setReady] = useState(false)
  const [failed,setFailed] = useState(false)
  const [attempt,setAttempt] = useState(0)
  const [points,setPoints] = useState(maxPoints)
  const [answer,setAnswer] = useState(null)
  const [hint,setHint] = useState(false)
  const finished = !!answer || points===0
  useEffect(()=>scheduleLoad(async signal=>{
    window.scrollTo(0,0)
    const pool = shuffle(HOLLYWOOD_ACTORS.filter(name=>!used.includes(name)))
    try {
      for (const name of pool.slice(0,5)) {
        const {results} = await catalog('search/person?language=es-ES&query='+encodeURIComponent(name),signal)
        if (signal.aborted) return
        const actor = results?.find(p=>p.name===name && p.profile_path) ||
          results?.find(p=>p.profile_path)
        if (!actor) continue
        const film = actor.known_for?.[0]
        const others = shuffle(HOLLYWOOD_ACTORS.filter(other=>other!==name)).slice(0,3)
        setPerson({name, url:photo(actor.profile_path,'w500'), hint:film?.title || film?.name, options:shuffle([name,...others])})
        return
      }
    } catch { /* Se ofrece repetir el mismo turno. */ }
    if (!signal.aborted) setFailed(true)
  }),[used,attempt])

  useEffect(()=>{
    if (!ready || finished) return
    const start = Date.now()
    const timer = setInterval(()=>setPoints(Math.max(0,maxPoints-3*Math.floor((Date.now()-start)/500))),250)
    return ()=>clearInterval(timer)
  },[ready,finished])

  if (failed) return <Retry onRetry={()=>{setPerson(null); setFailed(false); setAttempt(attempt+1)}}>
    No se pudo cargar el rostro. Conservas tu turno y tus puntos.</Retry>
  if (!person) return <Loading>Buscando el rostro {round} de {total}…</Loading>

  const won = answer===person.name
  return <div className="game-panel pixel-panel">
    <Round label="Rostro" index={round} total={total} score={score+(won?points:0)}>
      <span className="game-clock">{points} pts</span>
    </Round>
    <div className="game-track"><div style={{width:points/maxPoints*100+'%'}}/></div>
    <div className="pixel-photo">
      {!ready && <p role="status">Cargando foto…</p>}
      <img src={person.url} alt="Rostro por identificar" onLoad={()=>setReady(true)} onError={()=>setFailed(true)}
        style={{filter:'blur('+(finished ? 0 : points/4)+'px)'}}/>
    </div>
    <div className="game-options">{person.options.map((name,i)=>
      <button key={name} disabled={!ready||finished} onClick={()=>setAnswer(name)}
        data-answer={finished ? name===person.name ? 'yes' : answer===name ? 'no' : '' : ''}>
        <span>{'ABCD'[i]}</span><b>{name}</b>
      </button>)}</div>
    {!finished && person.hint && (hint ? <p className="game-note">Pista · {person.hint}</p> :
      <button className="pixel-hint" disabled={points>60} onClick={()=>setHint(true)}>
        <Lightbulb size={17}/>{points>60 ? 'Pista disponible al llegar a 60 puntos' : 'Ver pista'}
      </button>)}
    {finished && <Feedback success={won} title={won ? '¡Correcto! +'+points+' pts' : answer ? 'Era '+person.name : 'Tiempo agotado. Era '+person.name}
      action={round===total ? 'Ver resultados' : 'Siguiente rostro'} onNext={()=>onNext(person.name,won?points:0)}/>}
  </div>
}

export default function PixelGame({userId}) {
  const [used,setUsed] = useState([])
  const [score,setScore] = useState(0)
  if (used.length===total) return <Results title="Puntos de la partida" userId={userId} field="pixel_score"
    score={score} onRestart={()=>{setUsed([]); setScore(0)}}/>
  return <Face key={used.length} used={used} round={used.length+1} score={score}
    onNext={(name,points)=>{setUsed([...used,name]); setScore(score+points)}}/>
}
