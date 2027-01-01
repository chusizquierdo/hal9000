import { useState, useEffect, useRef } from 'react'
import { POPULAR_MOVIES_POOL } from '../constants/listados.js'
import { scheduleLoad } from '../services/scheduleLoad.js'
import { catalog, matchTitle, photo, shuffle } from './gameUtils.js'
import { Feedback, Loading, Results, Retry, Round } from './GameUI.jsx'

const rounds = 10
const points = [1000,600,200,0]
const normalize = title => title.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g,'')
  .replace(/[^a-z0-9 ]/g,'').trim().replace(/\s+/g,' ')
  .replace(/\b(ii|iii|iv|v)\b/g, numeral=>({ii:'2',iii:'3',iv:'4',v:'5'})[numeral])

async function getMovie(used,signal) {
  const available = POPULAR_MOVIES_POOL.filter(title=>!used.some(m=>m.title===title))
  for (const title of shuffle(available).slice(0,5)) {
    const {results} = await catalog('search/movie?language=es-ES&query='+encodeURIComponent(title),signal)
    const movie = matchTitle(results,title)
    if (!movie || used.some(m=>m.id===movie.id)) continue
    const {backdrops=[]} = await catalog('movie/'+movie.id+'/images',signal)
    const paths = [...new Set(shuffle(backdrops)
      .sort((a,b)=>Number(!!a.iso_639_1)-Number(!!b.iso_639_1))
      .map(b=>b.file_path).filter(Boolean))]
    if (paths.length>=points.length) return {
      title, id:movie.id, alternatives:[movie.title,movie.original_title].filter(Boolean),
      images:paths.slice(0,points.length).map(path=>photo(path,'w780'))
    }
  }
  return null
}

function Frames({score,used,onNext}) {
  const [movie,setMovie] = useState(null)
  const [retry,setRetry] = useState(0)
  const [error,setError] = useState(false)
  const [guesses,setGuesses] = useState([])
  const [input,setInput] = useState('')
  const [open,setOpen] = useState(false)
  const [highlight,setHighlight] = useState(-1)
  const [frame,setFrame] = useState(0)
  const [loaded,setLoaded] = useState(null)
  const [broken,setBroken] = useState(false)
  const [reload,setReload] = useState(0)
  const inputRef = useRef(null)
  useEffect(()=>scheduleLoad(async signal=>{
    window.scrollTo(0,0)
    try {
      const current = await getMovie(used,signal)
      if (current && !signal.aborted) {setMovie(current); return}
    } catch { /* Reintento sin perder la puntuación. */ }
    if (!signal.aborted) setError(true)
  }),[used,retry])

  if (error) return <Retry onRetry={()=>{setError(false); setRetry(retry+1)}}>
    No se pudieron cargar cuatro fotogramas distintos. Conservas tus puntos.</Retry>
  if (!movie) return <Loading>Buscando cuatro fotogramas…</Loading>

  const last = guesses[guesses.length-1]
  const won = last?.correct
  const finished = won || guesses.length===points.length
  const attempt = finished ? guesses.length-1 : guesses.length
  const earned = won ? points[attempt] : 0
  const query = normalize(input)
  const matches = open && query.length>1 ? POPULAR_MOVIES_POOL.filter(m=>normalize(m).includes(query)).slice(0,6) : []
  const ready = loaded===frame && !broken
  function select(title) {
    inputRef.current.focus()
    setOpen(false)
    setInput(title)
    setHighlight(-1)
  }
  function guess(title) {
    if (!ready || finished) return
    const correct = !!title && [movie.title,...movie.alternatives].some(t=>normalize(t)===normalize(title))
    setGuesses([...guesses,{text:title,correct}])
    setInput('')
    setOpen(false)
    setHighlight(-1)
    if (!correct && attempt+1<points.length) setFrame(attempt+1)
  }
  function keys(event) {
    if (event.key==='Escape') {setOpen(false); setHighlight(-1)}
    if (!matches.length) return
    if (['ArrowDown','ArrowUp'].includes(event.key)) {
      event.preventDefault()
      setHighlight(event.key==='ArrowDown' ? (highlight+1)%matches.length : highlight<=0 ? matches.length-1 : highlight-1)
    } else if (event.key==='Enter' && matches[highlight]) {
      event.preventDefault()
      select(matches[highlight])
    }
  }
  return <div className="game-panel">
    <Round label="Película" index={used.length+1} total={rounds} score={score+earned}>
      <span>Intento {attempt+1} / {points.length}</span>
    </Round>
    <div className="guess-screen">
      {broken ? <button onClick={()=>{setReload(reload+1); setBroken(false)}}>No se ve la imagen. Reintentar</button> :
        <img key={frame+'-'+reload} src={movie.images[frame]} alt={'Fotograma '+(frame+1)}
          onLoad={()=>setLoaded(frame)} onError={()=>setBroken(true)}/>}
    </div>
    <div className="frame-strip" aria-label="Fotogramas">
      {points.map((value,i)=><button key={i} disabled={i>attempt} aria-pressed={i===frame}
        onClick={()=>{setFrame(i); setBroken(false)}}>
        <b>{i+1}</b><span>{guesses[i] ? guesses[i].correct ? 'Acierto' : guesses[i].text || 'Pasado' : value+' pts'}</span>
      </button>)}
    </div>
    {finished ? <Feedback title={won ? '¡Correcto! +'+earned+' pts' : 'Se acabaron los intentos'} success={!!won}
      action={used.length===rounds-1?'Ver resultados':'Siguiente película'} onNext={()=>onNext(movie,earned)}>
      <p>{movie.title}</p>
    </Feedback> : <>
      <form className="guess-form" onSubmit={event=>{event.preventDefault(); if(query) guess(input.trim())}}>
        <div onBlur={event=>{if(!event.currentTarget.contains(event.relatedTarget)) setOpen(false)}}>
          <input ref={inputRef} className="hal-input" aria-label="Título de la película" placeholder="Empieza a escribir el título…"
            role="combobox" aria-controls="movie-choices" aria-expanded={!!matches.length} aria-autocomplete="list"
            aria-activedescendant={matches[highlight]?'choice-'+highlight:undefined}
            value={input} autoComplete="off" onKeyDown={keys}
            onChange={event=>{setInput(event.target.value); setOpen(true); setHighlight(-1)}} onFocus={()=>setOpen(true)}/>
          <ul role="listbox" id="movie-choices" hidden={!matches.length}>
            {matches.map((m,i)=><li key={m} role="option" aria-selected={highlight===i} id={'choice-'+i}
              onMouseDown={e=>e.preventDefault()} onClick={()=>select(m)}>{m}</li>)}
          </ul>
        </div>
        <button className="hal-button primary" disabled={!query||!ready}>Probar</button>
      </form>
      <button className="pixel-hint" disabled={!ready} onClick={()=>guess('')}>
        {attempt===points.length-1 ? 'Revelar respuesta' : 'Pasar fotograma · −'+(points[attempt]-points[attempt+1])+' pts'}
      </button>
    </>}
  </div>
}

export default function Wordle({userId}) {
  const [used,setUsed] = useState([])
  const [score,setScore] = useState(0)
  if (used.length===rounds) return <Results userId={userId} score={score} field="wordle_score" title="¡Ronda completada!"
    onRestart={()=>{setUsed([]); setScore(0)}}/>
  return <Frames key={used.length} used={used} score={score}
    onNext={(movie,points)=>{setUsed([...used,movie]); setScore(score+points)}}/>
}
