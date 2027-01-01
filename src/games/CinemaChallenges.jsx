import { useEffect, useRef, useState } from 'react'
import { ArrowRight, Check, Film, Flame, Lightbulb, LockKeyhole, Undo2, UserRound } from 'lucide-react'
import { Button } from '../components/Interface.jsx'
import { scheduleLoad } from '../services/scheduleLoad.js'
import { Feedback, Loading, Results, Retry, Round } from './GameUI.jsx'
import { photo } from './gameUtils.js'
import { challenges } from './challenges.js'
import { createDeck } from './cinemaDeck.js'
import { clues, connections, duelPoints, figure, metrics, pathPoints, themes } from './cinemaRules.js'
import './challenges.css'

function Artwork({item}) {
  const [failed,setFailed] = useState(false)
  const poster = !!item.title
  const url = poster ? photo(item.poster_path) : photo(item.profile_path,'w185')
  return <span className={poster?'cinema-poster':'cinema-face'}>
    {failed || !url ? (poster?<Film/>:<UserRound/>) :
      <img alt="" src={url} onError={()=>setFailed(true)}/>}
  </span>
}

function Decision({points,action,onNext,children}) {
  const ref = useRef(null)
  useEffect(()=>{
    ref.current.scrollIntoView({block:'nearest'})
    ref.current.querySelector('button')?.focus({preventScroll:true})
  },[])
  return <div ref={ref} className="cinema-decision">
    <Feedback success={points>0} action={action} onNext={onNext}
      title={points>0?'¡Acierto! +'+points+' pts':'Sin puntos esta ronda'}>
      {children}
    </Feedback>
  </div>
}

function Cast({data,hint}) {
  const people = [...data.cast,data.director]
  return <div className="secret-cast" aria-live="polite">
    {people.map((person,i)=><div key={i} data-shown={i<=hint}>
      {i<=hint ? <>
        <Artwork item={person}/>
        <b>{person.name}</b>
        {i===4 && <small>Dirección · {data.answer.year}</small>}
      </> : <><span className="cinema-face"><LockKeyhole size={20}/></span><b>{i===4?'Dirección':i===3?'Protagonista':'Pista '+(i+1)}</b></>}
    </div>)}
  </div>
}

function Synopsis({data,hint}) {
  const {answer,synopsis} = data
  return <div className="blind-script">
    <p>{synopsis}</p>
    <div aria-live="polite">
      {hint>0 && <span>{answer.genres.map(genre=>genre.name).join(' · ')}</span>}
      {hint>1 && <span>{answer.year}</span>}
      {hint>2 && <span>{answer.cast.slice(0,3).map(p=>p.name).join(', ')}</span>}
    </div>
  </div>
}

const nextClues = {
  reparto:['Otro rostro','Otro rostro','Protagonista','Dirección y año'],
  sinopsis:['Género','Año','Reparto']
}

function ChoiceRound({game,data,streak,action,onAnswer,onNext}) {
  const [picked,setPicked] = useState(null)
  const [hint,setHint] = useState(0)
  const {options,answer,metric,theme} = data
  const mystery = !!nextClues[game]
  const duel = game==='taquilla'
  const points = mystery ? clues[hint] : duel ? duelPoints(streak) : 100
  const questions = {
    infiltrado:'¿Cuál es la infiltrada?',
    taquilla:metrics[metric],
    direccion:'¿Quién dirigió estas tres películas?',
    reparto:'¿En qué película aparece este reparto?',
    sinopsis:'¿De qué película se trata?'
  }
  function choose(item) {
    if (picked) return
    const won = item.id===answer.id ? points : 0
    setPicked({id:item.id,won})
    onAnswer(won)
  }
  const clue = nextClues[game]?.[hint]
  return <>
    <div className="challenge-question">
      <h2 className="game-prompt">{questions[game]}</h2>
      <span>{picked ? '+'+picked.won : points} pts</span>
    </div>
    {theme && <p className="game-note">{themes[theme]} Elige la que no encaja.</p>}
    {duel && <p className="game-note duel-streak"><Flame size={18}/>Racha de {streak} {streak===1?'acierto':'aciertos'}</p>}
    {game==='direccion' && <div className="director-strip">
      {data.movies.map(movie=><div key={movie.id}><Artwork item={movie}/><b>{movie.title}</b></div>)}
    </div>}
    {game==='reparto' && <Cast data={data} hint={picked ? 4 : hint}/>}
    {game==='sinopsis' && <Synopsis data={data} hint={picked ? 3 : hint}/>}
    {mystery && !picked && <div className="hint-row">
      <span>Pista {hint+1} de {nextClues[game].length+1}</span>
      {clue ? <Button variant="secondary" onClick={()=>setHint(hint+1)}>
        <Lightbulb size={17}/>{clue} · {clues[hint+1]} pts</Button> : <b>Última pista</b>}
    </div>}
    <div className={mystery?'game-options mystery-options':'cinema-choices choices-'+game}>
      {options.map((item,i)=>{
        const correct = item.id===answer.id
        const status = picked && (correct ? 'yes' : item.id===picked.id ? 'no' : undefined)
        return <button key={item.id} disabled={!!picked} data-answer={status} onClick={()=>choose(item)}>
          {mystery ? <span>{'ABCD'[i]}</span> : <Artwork item={item}/>}
          <b>{item.title || item.name}</b>
          {duel && <small>{picked ? figure(item,metric) : item.year}</small>}
          {status==='yes' && <Check size={17} aria-label="Correcta"/>}
        </button>
      })}
    </div>
    {picked && <Decision action={action} points={picked.won} onNext={onNext}>
      <p>{answer.title || answer.name}{mystery && ' ('+answer.year+')'}{data.reason && '. '+data.reason}
        {duel && ' · '+figure(answer,metric)}</p>
    </Decision>}
  </>
}

function Path({steps,start}) {
  return <ol className="cinema-path">
    {steps.map(({movie,person},i)=><li key={movie.id}>
      <span>{i===0?start.name:steps[i-1].person.name}</span>
      <b>{movie.title}</b>
      <span>{person.name}</span>
    </li>)}
  </ol>
}

function SixDegrees({data,action,onAnswer,onNext}) {
  const {movies,start,end,path} = data
  const [steps,setSteps] = useState([])
  const [film,setFilm] = useState(null)
  const [points,setPoints] = useState(null)
  const current = steps.length ? steps[steps.length-1].person : start
  const available = connections(movies,start,steps)
  const blocked = steps.length>=6 || !available.length
  function finish(score) {
    setPoints(score)
    onAnswer(score)
  }
  function step(person) {
    const next = [...steps,{movie:film,person}]
    setSteps(next)
    setFilm(null)
    if (person.id===end.id) finish(pathPoints(path.length,next.length))
  }
  return <div className="degrees">
    <div className="degree-header">
      <div key={current.id}><Artwork item={current}/><span><small>{steps.length?'Ahora':'Inicio'}</small>{current.name}</span></div>
      <div><ArrowRight size={20}/><small>{steps.length} / 6</small></div>
      <div><Artwork item={end}/><span><small>Destino</small>{end.name}</span></div>
    </div>
    {steps.length>0 && <Path start={start} steps={steps}/>}
    {points===null ? <>
      <h2 className="game-prompt">{blocked ? 'Fin del camino' : film ? 'Elige a alguien de '+film.title : 'Elige una película de '+current.name}</h2>
      <p className="game-note">{blocked ? 'Retrocede para probar otra ruta o revela la solución.' :
        film ? '¿Quién te acerca al destino?' : 'Llega al destino en el menor número de pasos. Tienes seis como máximo.'}</p>
      {!blocked && <div className="degree-options">
        {(film ? film.cast : available).map(item=><button key={item.id} onClick={()=>film ? step(item) : setFilm(item)}>
          <Artwork item={item}/><b>{item.title || item.name}</b>
        </button>)}
      </div>}
      <details>
        <summary>Ver las {movies.length} películas del tablero</summary>
        {movies.map(m=><p key={m.id}><b>{m.title}</b> · {m.cast.map(p=>p.name).join(', ')}</p>)}
      </details>
      <div className="degree-tools">
        <Button variant="secondary" disabled={!steps.length && !film}
          onClick={()=>film ? setFilm(null) : setSteps(steps.slice(0,-1))}>
          <Undo2 size={16}/>Atrás
        </Button>
        <button onClick={()=>finish(0)}>Ver solución · 0 pts</button>
      </div>
    </> : <>
      {points===1000 ? <h2 className="game-prompt">¡Has encontrado la ruta más corta!</h2> :
        <><h2 className="game-prompt">Ruta más corta · {path.length} pasos</h2><Path start={start} steps={path}/></>}
      <Decision points={points} action={action} onNext={onNext}>
        <p>{start.name} y {end.name} están a {path.length} pasos en este tablero.</p>
      </Decision>
    </>}
  </div>
}

function ChallengeRound({load,index,game,...props}) {
  const [data,setData] = useState(null)
  const [failed,setFailed] = useState(false)
  const [retry,setRetry] = useState(0)
  useEffect(()=>scheduleLoad(async signal=>{
    window.scrollTo(0,0)
    try {
      const result = await load(index,signal)
      if (!signal.aborted) setData(result)
    } catch {
      if (!signal.aborted) setFailed(true)
    }
  }),[load,index,retry])
  if (failed) return <Retry onRetry={()=>{setFailed(false);setRetry(retry+1)}}>
    No se pudo preparar una ronda válida. Conservas tus puntos.
  </Retry>
  if (!data) return <Loading>Preparando la ronda…</Loading>
  return <div className="game-panel challenge-stage">
    {game==='seis-grados' ? <SixDegrees data={data} {...props}/> : <ChoiceRound game={game} data={data} {...props}/>}
  </div>
}

export default function CinemaChallenges({game,userId}) {
  const {rounds,name} = challenges[game]
  const [load,setLoad] = useState(()=>createDeck(game))
  const [index,setIndex] = useState(0)
  const [score,setScore] = useState(0)
  const [streak,setStreak] = useState(0)
  const [best,setBest] = useState(0)
  const [hits,setHits] = useState(0)
  function answer(points) {
    setScore(score+points)
    if (points) setHits(hits+1)
    setStreak(points ? streak+1 : 0)
    if (points) setBest(Math.max(best,streak+1))
  }
  function restart() {
    setLoad(()=>createDeck(game))
    setIndex(0)
    setScore(0)
    setStreak(0)
    setBest(0)
    setHits(0)
  }
  if (index===rounds) return <Results title={name} score={score} field={game} userId={userId} onRestart={restart}>
    <p>{hits} de {rounds} {game==='seis-grados' ? 'rutas resueltas' : 'aciertos'}
      {game==='taquilla' && ' · Mejor racha de '+best}</p>
  </Results>
  return <>
    <Round label="Ronda" index={index+1} total={rounds} score={score}/>
    <div className="game-track"><div style={{width:(index+1)*100/rounds+'%'}}/></div>
    <ChallengeRound key={index} load={load} index={index} game={game} streak={streak}
      onAnswer={answer} onNext={()=>setIndex(index+1)} action={index===rounds-1?'Ver resultado':'Siguiente ronda'}/>
  </>
}
