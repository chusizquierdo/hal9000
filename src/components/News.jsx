import { ExternalLink } from 'lucide-react'
import { lazy, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { fetchArticles, fold } from '../services/news.js'
import { scheduleLoad } from '../services/scheduleLoad.js'
import { fetchCatalog, tmdbUrl } from '../services/tmdb.js'
import { supabase } from '../services/supabaseClient.js'

const Trailers = lazy(() => import('./Trailers'))
const channels = {
  Actualidad: '', Tendencias: 'trending/all/week', Estrenos: 'movie/upcoming',
  Series: 'tv/on_the_air', Tráileres: '', 'Mis intereses': '',
}
const button = 'rounded-xl border border-gray-200 px-4 py-3 text-sm font-bold bg-white text-gray-800'
const date = value => value ? new Date(value).toLocaleDateString('es-ES') : ''
const fallback = 'https://images.unsplash.com/photo-1489599849927-2ee91cede3ba?w=800'
function Cover({src}) {
  return <img alt="" loading="lazy" referrerPolicy="no-referrer" src={src || fallback}
    className="w-full aspect-video object-cover bg-gray-100"
    onError={e => { if (e.currentTarget.src !== fallback) e.currentTarget.src = fallback }} />
}

function Titles({path, channel}) {
  const [results,setResults] = useState(null)
  const [attempt,retry] = useState(0)
  useEffect(() => scheduleLoad(async signal => {
    try {
      const response = await fetchCatalog(tmdbUrl(path+(path.includes('?')?'&':'?')+'language=es-ES&region=ES&timezone=Atlantic%2FCanary'),{signal})
      if (!response.ok) throw new Error()
      const {results} = await response.json()
      const titles = results.map(row => ({...row, type: row.media_type || (path.startsWith('tv/') ? 'tv' : 'movie')}))
        .filter(row => ['movie','tv'].includes(row.type) && Number.isInteger(row.id))
      if (!signal.aborted) setResults(titles)
    } catch { if (!signal.aborted) setResults([]) }
  }),[path,attempt])
  if (!results) return <p role="status">Consultando TMDB…</p>
  if (!results.length) return <button className={button} onClick={()=>{setResults(null);retry(n=>n+1)}}>Sin títulos disponibles · Reintentar</button>
  return <>
    <p className="text-sm text-gray-600">{channel==='Series' ? 'Series con episodios esta semana' : channel==='Estrenos' ? 'Próximos estrenos en España' : channel==='Tendencias' ? 'Tendencias de la semana' : 'Posibles coincidencias'} · TMDB</p>
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {results.map(row => <Link key={row.type+row.id} to={`/media/${row.type}/${row.id}`} className="rounded-2xl overflow-hidden bg-white border border-gray-200">
        <Cover src={row.backdrop_path && 'https://image.tmdb.org/t/p/w780'+row.backdrop_path}/>
        <div className="p-4"><span className="text-xs text-blue-700 font-bold">{row.type==='tv'?'Serie':'Película'} · {(row.release_date || row.first_air_date || '').slice(0,4)}</span>
          <h3 className="text-gray-900 font-bold">{row.title || row.name}</h3>
          <p className="line-clamp-3 text-sm text-gray-600">{row.overview}</p></div>
      </Link>)}
    </div>
  </>
}

function Article({item,back}) {
  const [query,setQuery] = useState(item.title.match(/[“«‘"']([^”»’"']{2,90})[”»’"']/)?.[1] || '')
  const [search,setSearch] = useState('')
  return <article className="max-w-3xl mx-auto space-y-5 bg-white text-gray-900 p-5 rounded-2xl">
    <button className={button} onClick={back}>← Volver al listado</button>
    <h2 className="text-2xl font-black">{item.title}</h2>
    <p className="text-sm text-blue-700">{item.source} · {date(item.date)}</p>
    <Cover src={item.image}/><p>{item.content}</p>
    <a className="block font-bold text-blue-700 underline" href={item.url} target="_blank" rel="noopener noreferrer">Leer en la web original <ExternalLink size={15} className="inline"/></a>
    <form className="flex flex-wrap gap-2" onSubmit={e=>{e.preventDefault();setSearch(query.trim())}}>
      <input className={button+' min-w-0 flex-1'} placeholder="Película o serie de la noticia" aria-label="Título relacionado" maxLength={100} value={query} onChange={e=>setQuery(e.target.value)}/>
      <button disabled={!query.trim()} className={button}>Buscar ficha</button>
    </form>
    {search && <Titles key={search} path={'search/multi?query='+encodeURIComponent(search)}/>}
  </article>
}

function Interests({articles}) {
  const [terms,setTerms] = useState(null)
  useEffect(()=>scheduleLoad(async signal=>{
    const {data:{session}} = await supabase.auth.getSession()
    if (!session) return setTerms([])
    const {data,error} = await supabase.from('watchlist').select('media_items(title)').eq('user_id',session.user.id).abortSignal(signal)
    if (!signal.aborted) setTerms(error ? false : (data || []).map(x=>x.media_items?.title).filter(Boolean))
  }),[])
  if (terms===null) return <p>Consultando tus pendientes…</p>
  if (!terms) return <p>No se pudo cargar tu lista.</p>
  if (!terms.length) return <p>Inicia sesión y añade títulos a Pendientes para ver noticias relacionadas.</p>
  const matches = articles.filter(a=>terms.some(t=>fold(a.title+' '+a.summary).includes(fold(t))))
  return <><p className="text-sm">Noticias sobre tus títulos pendientes</p>
    {matches.length ? matches.map(a=><a key={a.url} href={a.url} target="_blank" rel="noopener noreferrer" className={button+' block'}>{a.title} <ExternalLink size={15} className="inline"/></a>) : <p>No hay coincidencias entre las noticias recientes.</p>}</>
}

export default function News() {
  const [channel,select] = useState('Actualidad')
  const [feed,setFeed] = useState(null)
  const [attempt,retry] = useState(0)
  const [item,open] = useState(null)
  const [filter,setFilter] = useState('')
  const [page,setPage] = useState(1)
  useEffect(()=>scheduleLoad(async signal=>{
    const result = await fetchArticles(signal)
    if (!signal.aborted) setFeed(result)
  }),[attempt])
  const articles = (feed?.articles || []).filter(a=>fold(a.title+' '+a.source+' '+a.summary).includes(fold(filter.trim())))
  const pages = Math.ceil(articles.length/10)
  const refresh = () => {setFeed(null);setPage(1);retry(n=>n+1)}
  const go = n => {setPage(n);window.scrollTo(0,0)}
  if (item) return <Article item={item} back={()=>open(null)}/>
  return <div className="space-y-5 text-gray-900">
    <div className="flex flex-wrap gap-2">{Object.keys(channels).map(name=>
      <button key={name} aria-pressed={name===channel} className={name===channel?'px-4 py-3 rounded-xl text-sm font-bold bg-blue-700 text-white':button}
        onClick={()=>select(name)}>{name}</button>)}</div>
    {channel==='Tráileres' ? <Trailers/> : channels[channel] ? <Titles key={channel} channel={channel} path={channels[channel]}/> :
      !feed ? <p role="status">Recopilando noticias de cine…</p> : <>
        {!!feed.unavailable.length && <div className="flex flex-wrap items-center gap-2 text-sm text-gray-600">
          Fuentes no disponibles · {feed.unavailable.join(', ')}
          <button className="underline font-bold" onClick={refresh}>Reintentar</button></div>}
        {channel==='Mis intereses' ? <Interests articles={feed.articles}/> : <>
          <input type="search" className={button+' w-full'} aria-label="Buscar noticias" placeholder="Buscar por tema o medio" value={filter} onChange={e=>{setFilter(e.target.value);setPage(1)}}/>
          {!articles.length && <p>{filter?'No hay coincidencias.':'No se han recibido noticias.'}</p>}
          <div className="news-grid grid sm:grid-cols-2 gap-5">
            {articles.slice((page-1)*10,page*10).map(a=><button key={a.url} className="rounded-2xl bg-white overflow-hidden shadow-sm text-left border border-gray-200" onClick={()=>{open(a);window.scrollTo(0,0)}}>
              <Cover src={a.image}/><div className="p-5">
              <span className="font-bold text-xs text-blue-700">{a.source} · {date(a.date)}</span>
              <h3 className="font-bold mt-2">{a.title}</h3><p className="line-clamp-3 text-sm text-gray-600 mt-2">{a.summary}</p></div>
            </button>)}
          </div>
          {pages>1 && <div className="flex items-center justify-between"><button className={button} disabled={page===1} onClick={()=>go(page-1)}>Anterior</button>
            <span>{page} / {pages}</span><button className={button} disabled={page===pages} onClick={()=>go(page+1)}>Siguiente</button></div>}
        </>}
      </>}
  </div>
}
