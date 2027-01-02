import { resultRankingUrl } from './rankingLinks.js'
import { recordChallenge, scoreIds } from './challengeScores.js'
import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Check, CircleX, Clapperboard, RotateCcw, Trophy } from 'lucide-react'
import { supabase } from '../services/supabaseClient.js'
import { Button } from '../components/Interface.jsx'
import { scheduleLoad } from '../services/scheduleLoad.js'

export function Round({label, index, total, score, children}) {
  return <div className="game-stats">
    <span>{label} {index}/{total}</span>
    {children}
    <strong>Total: {score} pts</strong>
  </div>
}

export function Loading({children}) {
  return <div className="game-panel game-message" role="status"><Clapperboard size={32}/>{children}</div>
}

export function Retry({children, onRetry}) {
  return <div className="game-panel game-message">
    <p role="alert">{children}</p><Button onClick={onRetry}><RotateCcw size={17}/>Reintentar</Button>
  </div>
}

export function Feedback({success, title, children, action, onNext}) {
  return <div className="game-feedback" data-success={success}>
    <div role="status"><strong>{success ? <Check size={18}/> : <CircleX size={18}/>}{title}</strong>{children}</div>
    <Button onClick={onNext}>{action}</Button>
  </div>
}

export function Levels({intro, options, onSelect}) {
  return <div className="game-panel game-levels">
    <h2>Selecciona el nivel de dificultad</h2><p>{intro}</p>
    <div>{options.map(([id,title,description],i) =>
      <button key={id} onClick={()=>onSelect(id)}>
        <span aria-hidden="true">{[1,2,3].map(n=><i key={n} data-lit={n<=i+1}/>)}</span>
        <strong>{title}</strong>{description}
      </button>)}</div>
  </div>
}

// Pixelado acumula puntos, Sopa guarda el menor tiempo. El resto guarda el máximo.
async function saveScore(userId, field, value) {
  if (scoreIds.includes(field)) return recordChallenge(userId,field,value)
  const {data, error} = await supabase.from('profiles').select(field).eq('id',userId).single()
  if (error || !data) throw error || new Error('Perfil no disponible')
  const previous = data[field] || 0
  const cumulative = field === 'pixel_score'
  if (!value || (!cumulative && previous && (field.endsWith('_time') ? previous <= value : previous >= value))) {
    return previous ? 'Se mantiene tu marca anterior.' : 'Sin puntos en esta partida.'
  }
  const {error:failed} = await supabase.from('profiles').update({[field]:cumulative ? previous + value : value}).eq('id',userId)
  if (failed) throw failed
  return cumulative ? 'Puntos acumulados · '+(previous + value) : 'Nueva marca personal guardada'
}

export function Results({userId, field, score, title, children, onRestart, onLevels, levelsLabel='Cambiar nivel', label='Volver a jugar', unit=' pts'}) {
  const [message,setMessage] = useState(null)
  useEffect(()=>scheduleLoad(async signal => {
    window.scrollTo(0,0)
    try {
      const result = await saveScore(userId,field,score)
      if (!signal.aborted) setMessage(result)
    } catch {
      if (!signal.aborted) setMessage('No se pudo confirmar el guardado. Comprueba tu conexión.')
    }
  }),[userId, field, score])
  return <div className="game-panel game-results">
    <Trophy size={38}/><h2>{title}</h2>
    <strong>{score}{unit}</strong>
    {children}
    <p role="status">{message || 'Guardando resultado…'}</p>
    {message && <Link className="game-result-ranking" to={resultRankingUrl(field)}>Ver clasificación</Link>}
    <div><Button onClick={onRestart}><RotateCcw size={17}/>{label}</Button>
      {onLevels ? <Button variant="secondary" onClick={onLevels}>{levelsLabel}</Button> :
        <Link className="hal-button secondary" to="/juegos">Otros juegos</Link>}
    </div>
  </div>
}
