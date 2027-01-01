import { useEffect, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { ArrowLeft, ArrowUpRight, CircleHelp, Dices, Grid2x2, ListOrdered, Puzzle, Search, Aperture, Trophy, Shuffle, Play } from 'lucide-react'
import { Button, Modal } from '../components/Interface.jsx'
import { supabase } from '../services/supabaseClient.js'
import { scheduleLoad } from '../services/scheduleLoad.js'
import { challenges, challengeIds } from './challenges.js'
import { marks, onlineScores, topScores } from './challengeScores.js'
import { duelModes, duelScoreId, modeIds } from './duel.js'
import './games.css'

const games = {
  ...challenges,
  quiz: { name:'Trivial Quiz', icon:Dices, meta:'20 preguntas', color:'red',
    summary:'Pon a prueba lo que sabes de cine.',
    rules:'Elige una de las cuatro respuestas en 20 segundos. Cada acierto suma un punto. Tras responder verás una curiosidad de la película.' },
  pixel: { name:'Pixelado', icon:Grid2x2, meta:'20 rostros', color:'blue',
    summary:'Reconoce a la estrella antes de que se aclare la foto.',
    rules:'Empiezas con 120 puntos por rostro. Pierdes 3 cada medio segundo. Cuando quedan 60 puedes pedir una pista. Los puntos se acumulan al terminar la partida.' },
  timeline: { name:'Cronología', icon:ListOrdered, meta:'10 rondas', color:'amber',
    summary:'Ordena cinco películas por fecha de estreno.',
    rules:'Coloca primero la película más antigua y al final la más reciente. Arrastra las fichas o usa las flechas. Ganas 100 puntos al primer intento y 60 al segundo.' },
  wordle: { name:'Wordle de Cine', icon:Puzzle, meta:'10 películas', color:'violet',
    summary:'Adivina el título a partir de los fotogramas.',
    rules:'Tienes cuatro intentos por película. Fallar o pasar revela el siguiente fotograma. Puedes ganar 1000, 600 o 200 puntos. El último intento es de práctica.' },
  soup: { name:'Sopa de Letras', icon:Search, meta:'3 niveles', color:'green',
    summary:'Encuentra diez títulos escondidos en la cuadrícula.',
    rules:'Desliza sobre las letras o toca la primera y la última. Busca en horizontal, vertical y diagonal. En difícil también hay palabras al revés. Gana el menor tiempo de cada nivel.' },
  match: { name:'CineMatch', icon:Aperture, meta:'8 parejas', color:'pink',
    summary:'Relaciona cada intérprete con su película.',
    rules:'Selecciona una persona y un cartel en cualquier orden. Acierta para sumar 100 puntos. Cada fallo resta 25 puntos y una de tus tres vidas.' }
}
const ids = Object.keys(games)
const levels = ['easy','normal','hard']
const fields = ['quiz_score','pixel_score','timeline_score','wordle_score',
  ...levels.flatMap(level => ['sopa_'+level+'_time', 'match_'+level+'_score'])]
const ranking = id => '/leaderboard?juego=' + (id === 'soup' ? 'sopa' : id)

function PersonalBest({id, profile, scores}) {
  if (challenges[id]) {
    if (scores===false) return <span className="game-mark">Marca no disponible</span>
    if (!scores) return null
    if (id==='taquilla') {
      const best = modeIds.reduce((prev,mode)=>(scores[duelScoreId(mode)] || 0)>(scores[duelScoreId(prev)] || 0) ? mode : prev)
      const score = scores[duelScoreId(best)]
      return <span className="game-mark">{score>0 ? duelModes[best].name+' · '+score+' pts' : 'Sin marca personal'}</span>
    }
    const score = scores[id]
    return <span className="game-mark">{score>0 ? (onlineScores ? 'Récord ' : 'Récord local ')+score+' pts' : 'Sin marca personal'}</span>
  }
  if (!profile) return null
  if (id === 'soup' || id === 'match') {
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

function ScoreRows({id,userId,field}) {
  const [scores,setScores] = useState(null)
  const [failed,setFailed] = useState(false)
  useEffect(()=>scheduleLoad(async signal=>{
    try {
      const results = onlineScores ? await topScores(field,signal) : await marks(userId,signal)
      if (!signal.aborted) setScores(results)
    } catch {
      if (!signal.aborted) setFailed(true)
    }
  }),[field,userId])
  if (failed) return <p role="alert">No se pudieron leer las marcas.</p>
  if (!scores) return <p role="status">Consultando marcas…</p>
  if (onlineScores) return scores.length ? scores.map(({user_id,name,score},i)=>
    <p key={user_id}><span>{i+1}. {name}</span><b>{score} pts</b></p>) : <p>Aún no hay marcas.</p>
  const rows = id==='taquilla'
    ? modeIds.map(mode=>[duelScoreId(mode),duelModes[mode].name])
    : challengeIds.map(game=>[game,games[game].name])
  return rows.map(([game,name])=>{
    const score = game==='taquilla' && id!=='taquilla'
      ? Math.max(...modeIds.map(mode=>scores[duelScoreId(mode)] || 0)) : scores[game]
    return <p key={game}><span>{name}</span><b>{score ? score+' pts' : '—'}</b></p>
  })
}

function ChallengeMarks({id,userId}) {
  const [params] = useSearchParams()
  const current = params.get('modo')
  const [mode,setMode] = useState(modeIds.includes(current) ? current : 'mixto')
  const duel = id==='taquilla'
  const field = duel && onlineScores ? duelScoreId(mode) : id
  return <div className="challenge-marks">
    <h2>{onlineScores || duel ? games[id].name : 'Mis récords en este dispositivo'}</h2>
    {duel && (onlineScores ? <label>Modalidad
      <select value={mode} onChange={event=>setMode(event.target.value)}>
        {modeIds.map(value=><option key={value} value={value}>{duelModes[value].name}</option>)}
      </select>
    </label> : <small>Mis récords en este dispositivo</small>)}
    <ScoreRows key={field} id={id} field={field} userId={userId}/>
  </div>
}

function Ranking({id,userId}) {
  const [open,setOpen] = useState(false)
  const label = 'Clasificación de '+games[id].name
  if (!challenges[id]) return <Link to={ranking(id)} aria-label={label}><Trophy size={17}/><span>Clasificación</span></Link>
  if (!onlineScores && !userId) return <span className="game-new">Nuevo</span>
  return <>
    <button className="challenge-ranking" aria-label={onlineScores ? label : 'Mis marcas'} onClick={()=>setOpen(true)}>
      <Trophy size={17}/><span>{onlineScores ? 'Clasificación' : 'Mis marcas'}</span>
    </button>
    {open && <Modal title={onlineScores ? label : 'Mis marcas'} onClose={()=>setOpen(false)}>
      <ChallengeMarks id={id} userId={userId}/>
    </Modal>}
  </>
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
            <Ranking id={id} userId={userId}/>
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
  useEffect(()=>{window.scrollTo(0,0)},[game])
  if (!game) return <Lobby userId={userId}/>
  const {name, rules, color, icon:Icon} = games[game]
  return <section className={'game-room tone-'+color}>
    <div className="game-nav">
      <Link to="/juegos"><ArrowLeft size={17}/>Juegos</Link>
      <h1><Icon size={22}/>{name}</h1>
      <Ranking id={game} userId={userId}/>
    </div>
    {pending ? <p role="status">Comprobando sesión…</p> : userId ? children :
      <div className="game-panel game-guide">
        <Ticket id={game} number={ids.indexOf(game)+1}/>
        <h2>Cómo jugar</h2><p>{rules}</p>
        <Button onClick={onSignIn}>Inicia sesión para jugar</Button>
      </div>}
  </section>
}
