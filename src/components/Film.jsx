import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Bookmark, BookmarkCheck, CalendarClock, ChevronDown, PencilLine, Star } from 'lucide-react'
import { Button, Poster } from './Interface.jsx'
import ShareMedia from './ShareMedia.jsx'
import './film.css'

function runtime(minutes) {
  if(!minutes) return 'No disponible'
  return [minutes>=60&&Math.floor(minutes/60)+'h',minutes%60+'m'].filter(Boolean).join(' ')
}
const currency = amount=>amount?new Intl.NumberFormat('es-ES',{style:'currency',currency:'USD',minimumFractionDigits:0,maximumFractionDigits:0}).format(amount):'No disponible'
const statusNames={'Returning Series':'En emisión',Ended:'Finalizada','In Production':'En producción',Canceled:'Cancelada',Planned:'Planificada'}
const image=(size,path)=>path?'https://image.tmdb.org/t/p/'+size+path:null

export function ReleaseNotice({date}) {
  return <div className="hal-empty"><CalendarClock/><h3>Evaluaciones Bloqueadas</h3>
    <p>Podrás puntuar y escribir tu reseña a partir del estreno, el <strong>{new Date(date).toLocaleDateString('es-ES',{dateStyle:'long'})}</strong>.</p>
  </div>
}

export function FilmHero({movieData:film,type,releaseYear,handleToggleWatchlist,isInWatchlist,watchlistLoading,compact=false,reviews=[],tmdbId,canReview,hasReview}) {
  const series=type==='tv'
  const title=film.title||film.name
  const rated=reviews.filter(r=>r.rating)
  const score=rated.length ? rated.reduce((n,r)=>n+Number(r.rating),0)/rated.length : Number(film.vote_average)
  return <section className={compact?'film-intro compact':'film-intro panorama'}>
    {!compact&&film.backdrop_path&&<img className="panorama-art" src={image('w1280',film.backdrop_path)} alt=""/>}
    <Poster src={image('w342',film.poster_path)} title={title}/>
    <div className="film-heading">
      <p>{[series?'Serie':'Película',releaseYear,series?film.number_of_seasons && film.number_of_seasons+' temp.':film.runtime&&runtime(film.runtime)].filter(Boolean).join('  ·  ')}</p>
      <h1>{title}</h1>
      {!compact&&<div className="hero-meta">
        {score>0&&<strong><Star size={17} fill="currentColor"/>{score.toFixed(1)} <span>{rated.length?'HAL9000':'TMDB'}</span></strong>}
        {film.genres?.map(g=>g.name).join(' · ')}
      </div>}
    </div>
    <div className="hero-actions">
      {!compact&&canReview&&<Button onClick={()=>{
        const field=document.getElementById('review-textarea')
        const target = field || document.getElementById('opiniones')
        target?.scrollIntoView({block:'center'})
        target?.focus({preventScroll:true})
      }}><PencilLine size={17}/>{hasReview?'Ver mi reseña':'Escribir reseña'}</Button>}
      <Button variant="secondary" disabled={watchlistLoading} aria-pressed={isInWatchlist} onClick={handleToggleWatchlist}>
        {isInWatchlist?<BookmarkCheck size={17}/>:<Bookmark size={17}/>}
        {isInWatchlist?'En películas pendientes':'Añadir a pendientes'}
      </Button>
      {!compact&&<ShareMedia key={type+tmdbId} type={type} id={tmdbId} title={title}/>}
    </div>
  </section>
}

function Expandable({title,children,expanded=false}) {
  const [open,setOpen]=useState(expanded)
  return <details className="film-section" open={open} onToggle={e=>setOpen(e.currentTarget.open)}>
    <summary>{title}<ChevronDown size={18}/></summary>{children}
  </details>
}

export function FilmInfo({movieData:film,type,director,cast,watchProviders,trailerKey,recommendations,compact=false}) {
  const series=type==='tv'
  const facts=[
    ['Año de lanzamiento',(film.release_date||film.first_air_date)?.slice(0,4)||'No disponible'],
    [series?'Creado por':'Director',director],
    ...(series?[['Temporadas',film.number_of_seasons||0],['Episodios totales',film.number_of_episodes||0],
      ['Estado de emisión',statusNames[film.status]||film.status||'Desconocido']]:
      [['Duración',runtime(film.runtime)],['Presupuesto',currency(film.budget)],['Recaudación global',currency(film.revenue)]])
  ]
  const wide=window.matchMedia('(min-width: 900px)').matches
  return <div className="film-info">
    <Expandable title="Sinopsis" expanded={!compact}>
      <p>{film.overview||'No hay sinopsis disponible en español para este título.'}</p>
    </Expandable>
    <Expandable title="Disponible en" expanded={!compact}>
      {watchProviders.length ? <div className="providers">{watchProviders.map(provider=>
        <span key={provider.provider_id}><img src={image('w92',provider.logo_path)} loading="lazy" alt=""/>{provider.provider_name}</span>
      )}</div>:<p>No disponible en plataformas de streaming actualmente.</p>}
    </Expandable>
    <Expandable title="Ficha técnica" expanded={wide&&!compact}>
      <dl>{facts.map(([name,value])=><div key={name}><dt>{name}</dt><dd>{value}</dd></div>)}</dl>
    </Expandable>
    <Expandable title="Reparto principal" expanded={!compact}>
      {cast.length ? <div className="film-rail actors">{cast.map(actor=>
        <Link key={actor.id} to={'/actor/'+actor.id} onClick={()=>window.scrollTo(0,0)}>
          <Poster src={image('w185',actor.profile_path)} />
          <strong>{actor.name}</strong><span>{actor.character}</span>
        </Link>)}</div>:<p>Información sobre el elenco no disponible.</p>}
    </Expandable>
    {trailerKey&&<Expandable title="Tráiler oficial" expanded={wide&&!compact}>
      <iframe src={'https://www.youtube.com/embed/'+trailerKey+'?rel=0'} loading="lazy" title="Tráiler del título"
        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowFullScreen/>
    </Expandable>}
    {!!recommendations.length&&<Expandable title="Títulos similares recomendados" expanded={!compact}>
      <div className="film-rail">{recommendations.map(rec=>
        <Link key={rec.id} to={'/media/'+(rec.media_type||'movie')+'/'+rec.id} onClick={()=>window.scrollTo(0,0)}>
          <Poster src={image('w200',rec.poster_path)}/><strong>{rec.title||rec.name}</strong>
        </Link>)}</div>
    </Expandable>}
  </div>
}
