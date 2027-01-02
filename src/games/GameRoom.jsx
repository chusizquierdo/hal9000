import { useEffect, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { ArrowLeft, ArrowUpRight, CircleHelp, Trophy, Shuffle, Play } from 'lucide-react'
import { Button, Modal } from '../components/Interface.jsx'
import { supabase } from '../services/supabaseClient.js'
import { scheduleLoad } from '../services/scheduleLoad.js'
import { games, gameIds as ids, scoreFields as fields } from './gameCatalog.js'
import { challenges, challengeIds } from './challenges.js'
import { rankingUrl } from './rankingLinks.js'
import { marks, onlineScores } from './challengeScores.js'
import { duelModes, duelScoreId, modeIds } from './duel.js'
import './games.css'

function bestMode(scores) {
  if (!scores) return null
  return modeIds.reduce((prev,mode)=>(scores[duelScoreId(mode)] || 0)>(scores[duelScoreId(prev)] || 0) ? mode : prev)
}

function PersonalBest({id, profile, scores}) {
  if (challenges[id]) {
    if (scores===false) return <span className="game-mark">Marca no disponible</span>
    if (!scores) return null
    if (id==='taquilla') {
      const best = bestMode(scores)
      const score = scores[duelScoreId(best)]
      return <span className="game-mark">{score>0 ? duelModes[best].name+' · '+score+' pts' : 'Sin marca personal'}</span>
    }
    const score = scores[id]
    return <span className="game-mark">{score>0 ? (onlineScores ? 'Récord ' : 'Récord local ')+score+' pts' : 'Sin marca personal'}</span>
  }
  if (!profile) return null
  if (id === 'soup' || id === 'match') {
    const levels = ['easy','normal','hard']
    const times = id === 'soup'
    const values = levels.map((level, index) => {
      const n = profile[times ? 'sopa_'+level+'_time' : 'match_'+level+'_score']
      const labels = times ? ['Fácil','Normal','Difícil'] : ['Fácil','Medio','Cinéfilo']
      return n > 0 ? labels[index] + ' ' + n + (times ? ' s' : ' pts') : null
    }).filter(Boolean)
    return <span className="game-mark">{values.join(' · ') || 'Sin marca personal'}</span>
  }
  const score = profile[id+'_score']
  return <span className="game-mark">{score > 0
    ? (id === 'pixel' ? 'Acumulado ' : 'Récord ') + score + (id === 'quiz' ? ' / 20' : ' pts')
    : 'Sin marca personal'}</span>
}

function Ticket({id, number}) {
  const {name, icon:Icon, meta} = games[id]
  return <div className="game-ticket" aria-hidden="true">
    <strong>{String(number).padStart(2,'0')}</strong>
    <div className="game-emblem"><Icon strokeWidth={1.6} size={52}/></div>
    <span>{meta || games[id].rounds+' rondas'}</span><div className="ticket-stripe">{name}</div>
  </div>
}

function Ranking({id,mode}) {
  return <Link to={rankingUrl(id,mode)} aria-label={'Clasificación de '+games[id].name}>
    <Trophy size={17}/><span>Clasificación</span>
  </Link>
}

function Lobby({userId}) {
  const navigate = useNavigate()
  const [detail, setDetail] = useState(null)
  const [scores, setScores] = useState(null)
  const [params,setParams] = useSearchParams()
  const filter = params.get('grupo')==='nuevos' ? 'Nuevos' : params.get('grupo')==='clasicos' ? 'Clásicos' : 'Todos'
  function setFilter(value) {
    setParams(value==='Todos' ? {} : {grupo:value==='Nuevos'?'nuevos':'clasicos'},{replace:true})
  }
  const visible = ids.filter(id=>filter==='Todos' || (filter==='Nuevos')===!!challenges[id])
  const [profile, setProfile] = useState(null)
  useEffect(() => {
    if (!userId) return
    return scheduleLoad(async signal => {
      marks(userId,signal).then(data=>{ if (!signal.aborted) setScores(data) }).catch(()=>{
        if (!signal.aborted) setScores(false)
      })
      const {data} = await supabase.from('profiles').select(fields.join(',')).eq('id',userId).abortSignal(signal).single()
      if (!signal.aborted) setProfile(data)
    })
  },[userId])
  return <div className="game-lobby">
    <div className="game-marquee">
      <div><h1>Juegos <em>de cine</em></h1>
        <p>{userId ? 'Elige un reto y supera tu marca.' : 'Elige un reto. Inicia sesión para jugar y guardar tus marcas.'}</p>
      </div>
      <Button onClick={()=>navigate('/'+visible[Math.floor(Math.random()*visible.length)])}><Shuffle size={18}/>Juego al azar</Button>
    </div>
    <div className="game-filters" role="group" aria-label="Filtrar juegos">
      {['Todos','Nuevos','Clásicos'].map(value=><button key={value} aria-pressed={filter===value} onClick={()=>setFilter(value)}>
        {value} <span>{value==='Todos' ? ids.length : value==='Nuevos' ? challengeIds.length : ids.length-challengeIds.length}</span>
      </button>)}
    </div>
    <div className="game-grid">
      {visible.map(id=>{
        const game = games[id]
        return <article className={'game-card tone-'+game.color} key={id}>
          <Link to={'/'+id} className="game-link" aria-label={game.name}>
            <Ticket id={id} number={ids.indexOf(id)+1}/>
            <div className="game-copy">
              <h2>{game.name}<ArrowUpRight size={22}/></h2>
              <p>{game.summary}</p>
              <PersonalBest id={id} profile={profile} scores={scores}/>
            </div>
          </Link>
          <div className="game-tools">
            <button onClick={()=>setDetail(id)} aria-label={'Cómo jugar a '+game.name}><CircleHelp size={17}/>Cómo jugar</button>
            <Ranking id={id} mode={id==='taquilla' ? bestMode(scores) : null}/>
          </div>
        </article>
      })}
    </div>
    {detail && <Modal title={'Cómo jugar a '+games[detail].name} onClose={()=>setDetail(null)}>
      <div className="game-guide">
        <h2>{games[detail].name}</h2><p>{games[detail].rules}</p>
        <Link className="hal-button primary" to={'/'+detail}><Play size={16}/>Abrir juego</Link>
      </div>
    </Modal>}
  </div>
}

export default function GameRoom({game, userId, pending, onSignIn, children}) {
  const [params] = useSearchParams()
  useEffect(()=>{window.scrollTo(0,0)},[game])
  if (!game) return <Lobby userId={userId}/>
  const {name, rules, color, icon:Icon} = games[game]
  return <section className={'game-room tone-'+color}>
    <div className="game-nav">
      <Link to="/juegos"><ArrowLeft size={17}/>Juegos</Link>
      <h1><Icon size={22}/>{name}</h1>
      <Ranking id={game} mode={params.get(game==='taquilla'?'modo':'nivel')}/>
    </div>
    {pending ? <p role="status">Comprobando sesión…</p> : userId ? children :
      <div className="game-panel game-guide">
        <Ticket id={game} number={ids.indexOf(game)+1}/>
        <h2>Cómo jugar</h2><p>{rules}</p>
        <Button onClick={onSignIn}>Inicia sesión para jugar</Button>
      </div>}
  </section>
}
