import { Clapperboard, ExternalLink, Trophy } from 'lucide-react'
import { scheduleLoad } from '../services/scheduleLoad.js';
import { tmdbUrl, fetchCatalog } from '../services/tmdb.js';
import { supabase } from '../services/supabaseClient.js';
import { oscarCategoryLabel } from '../services/oscarArchive.js';
import { ageAt, collectCredits, creditStats, creditTitle, creditDate, creditKey, featuredCredits, sortCredits, matchOscarCredits, profileLinks } from '../services/actorProfile.js';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import * as Sentry from '@sentry/react';

const panel = 'min-w-0 rounded-2xl border border-slate-200 bg-white p-4 dark:bg-slate-900 dark:border-slate-700';
const muted = 'text-sm text-slate-600 dark:text-slate-300';
const blue = 'font-bold text-blue-700 dark:text-blue-300 hover:underline';
const field = 'rounded-xl border border-slate-300 bg-white p-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100';
const dateText = value => value ? value.split('-').reverse().join('-') : 'No disponible';
const departments = { Acting: 'Interpretación', Directing: 'Dirección', Production: 'Producción', Writing: 'Guion', Sound: 'Sonido', Camera: 'Fotografía', Editing: 'Montaje', Art: 'Arte', Costume: 'Vestuario', 'Visual Effects': 'Efectos visuales', Crew: 'Equipo técnico' };
const imageUrl = (path, size) => `https://image.tmdb.org/t/p/${size}${path}`;

async function getCatalog(path, signal) {
  const response = await fetchCatalog(tmdbUrl(path), { signal });
  if (!response.ok) throw new Error('No se pudo recuperar el catálogo del artista');
  return response.json();
}

function CreditCard({ credit }) {
  return <Link to={`/media/${credit.media_type}/${credit.id}`} className="group block min-w-0 w-32 shrink-0 text-center" title={creditTitle(credit)}>
    <div className="relative aspect-[2/3] overflow-hidden rounded-xl border border-slate-200 bg-slate-100 dark:border-slate-700 dark:bg-slate-800">
      {credit.poster_path ? <img src={imageUrl(credit.poster_path, 'w200')} alt="" loading="lazy" className="h-full w-full object-contain" /> : <div className="grid h-full place-items-center text-xs text-slate-500">Sin cartel</div>}
    </div>
    <p className="mt-2 text-xs font-bold break-words group-hover:underline">{creditTitle(credit)}</p>
    <p className={muted + ' text-xs'}>{credit.media_type === 'tv' ? 'Serie' : 'Película'}{creditDate(credit) ? ` · ${creditDate(credit).slice(0,4)}` : ''}{credit.vote_count >= 100 && credit.vote_average > 0 ? ` · ${credit.vote_average.toFixed(1)}` : ''}</p>
    {credit.roles.length > 0 && <p className="text-xs text-slate-500 dark:text-slate-400 break-words">{credit.roles.join(' / ')}</p>}
  </Link>;
}

function OscarPanel({ name, credits }) {
  const [result, setResult] = useState(null);
  useEffect(() => {
    const controller = new AbortController();
    async function read() {
      try {
        const { data, error } = await supabase.from('historic_oscars').select('Ceremony,Year,CanonicalCategory,Film,Name,Winner').eq('Name', name).order('Ceremony', { ascending:false }).abortSignal(controller.signal);
        if (error) throw error;
        if (!controller.signal.aborted) setResult({ rows: matchOscarCredits(data || [], credits) });
      } catch {
        if (!controller.signal.aborted) setResult({ error: true });
      }
    }
    void read();
    return () => controller.abort();
  }, [name, credits]);
  const rows = result?.rows || [];
  const wins = rows.filter(row => row.Winner === 'True').length;
  const nominations = rows.filter(row => row.Film && !/HONORARY|SPECIAL|MEMORIAL|HUMANITARIAN|COMMENDATION/i.test(row.CanonicalCategory || '')).length;
  return <section className={panel}>
    <h2 className="text-xl font-black"><Trophy className="inline mr-1" size={21}/> Histórico de los Óscar</h2>
    {!result ? <p className={muted}>Consultando el archivo…</p> : result.error ? <p className={muted}>No se pudo consultar el histórico.</p> : rows.length ? <>
      <p className="mt-2 text-lg font-bold text-amber-700 dark:text-amber-300">{wins} {wins === 1 ? 'premio' : 'premios'} · {nominations} {nominations === 1 ? 'nominación' : 'nominaciones'}</p>
      <ul className="mt-3 divide-y divide-slate-200 dark:divide-slate-700">
        {rows.map((row,i) => <li key={i} className="flex flex-wrap justify-between gap-2 py-2 text-sm"><span><strong>{row.displayFilm || row.Film || oscarCategoryLabel(row.CanonicalCategory)}</strong><br/><span className={muted}>{row.Year} · {oscarCategoryLabel(row.CanonicalCategory)}</span></span><span className={row.Winner === 'True' ? 'font-bold text-amber-700 dark:text-amber-300' : muted}>{row.Winner === 'True' ? 'Ganador' : 'Nominación'}</span></li>)}
      </ul>
    </> : <p className={muted}>No se encontraron coincidencias verificables en nuestro archivo.</p>}
    <p className="mt-3 text-xs text-slate-500 dark:text-slate-400">Coincidencias por nombre y película acreditada; el histórico puede omitir premios colectivos o variantes del nombre.</p>
    <Link to="/oscars" className={blue + ' mt-2 inline-block text-sm'}>Consultar histórico completo</Link>
  </section>;
}

function ArtistProfile({ info, creditsData, onBack }) {
  const credits = useMemo(() => collectCredits(creditsData), [creditsData]);
  const stats = creditStats(credits);
  const featured = featuredCredits(credits);
  const age = ageAt(info.birthday, info.deathday || undefined);
  const links = profileLinks({...info.external_ids, imdb_id:info.external_ids?.imdb_id || info.imdb_id});
  const photos = [...new Set((info.images?.profiles || []).map(p => p.file_path).filter(p => p && p !== info.profile_path))].slice(0,12);
  const [expanded, setExpanded] = useState(false);
  const [type, setType] = useState('all');
  const [sort, setSort] = useState('recent');
  const [limit, setLimit] = useState(24);
  const sorted = sortCredits(credits.filter(c => type === 'all' || c.media_type === type), sort);
  return <div className="mx-auto max-w-5xl space-y-5 rounded-3xl border border-slate-200 bg-white p-4 text-slate-900 shadow-sm dark:border-slate-700 dark:bg-slate-950 dark:text-slate-100 sm:p-6">
    <button onClick={onBack} className={blue}>← Volver</button>
    <div className="flex flex-col gap-6 md:flex-row">
      {info.profile_path ? <img src={imageUrl(info.profile_path,'w300')} alt={info.name} className="mx-auto h-80 w-56 shrink-0 rounded-2xl bg-slate-100 object-cover shadow-md md:m-0"/> : <div className="mx-auto grid h-80 w-56 shrink-0 place-items-center rounded-2xl bg-slate-100 dark:bg-slate-800">Sin foto</div>}
      <div className="min-w-0 flex-1">
        <h1 className="text-3xl font-black break-words sm:text-4xl">{info.name}</h1>
        <dl className="mt-4 grid grid-cols-2 gap-3 rounded-2xl bg-slate-50 p-4 text-sm dark:bg-slate-900">
          <div><dt className={muted}>Nacimiento</dt><dd className="font-bold">{dateText(info.birthday)}</dd></div>
          {age !== null && <div><dt className={muted}>{info.deathday ? 'Edad al fallecer' : 'Edad'}</dt><dd className="font-bold">{age} años</dd></div>}
          {info.deathday && <div><dt className={muted}>Fallecimiento</dt><dd className="font-bold">{dateText(info.deathday)}</dd></div>}
          {info.known_for_department && <div><dt className={muted}>Profesión principal</dt><dd className="font-bold">{departments[info.known_for_department] || info.known_for_department}</dd></div>}
          <div className="col-span-2"><dt className={muted}>Lugar de nacimiento</dt><dd className="font-bold break-words">{info.place_of_birth || 'No disponible'}</dd></div>
        </dl>
        {links.length > 0 && <div className="mt-3 flex flex-wrap gap-2" aria-label="Perfiles externos">{links.map(([label,url]) => <a key={label} href={url} target="_blank" rel="noopener noreferrer" className={field + ' ' + blue}>{label} <ExternalLink size={15} className="inline"/></a>)}</div>}
        <h2 className="mt-5 text-lg font-bold">Biografía</h2><p className="mt-2 whitespace-pre-line text-sm leading-relaxed break-words">{info.biography || 'No hay biografía disponible en español para este artista en los archivos de TMDB.'}</p>
      </div>
    </div>
    {creditsData ? <>
      <section className={panel}><h2 className="text-xl font-black">Trayectoria</h2><div className="mt-3 grid grid-cols-2 gap-3 text-sm">
        <div><strong className="block text-2xl">{stats.movies}</strong>Películas estrenadas</div><div><strong className="block text-2xl">{stats.series}</strong>Series estrenadas</div>
      </div><p className="mt-2 text-xs text-slate-500 dark:text-slate-400">Títulos únicos registrados en TMDB, tanto reparto como equipo técnico.</p></section>
      <OscarPanel name={info.name} credits={credits}/>
      {stats.upcoming.length > 0 && <section className={panel}><h2 className="text-xl font-black">Próximos estrenos</h2><ul className="mt-3 space-y-2">{stats.upcoming.map(c => <li key={creditKey(c)} className="flex flex-wrap gap-2 justify-between text-sm"><Link className={blue} to={`/media/${c.media_type}/${c.id}`}>{creditTitle(c)}</Link><span>{dateText(creditDate(c))}</span></li>)}</ul><p className="mt-2 text-xs text-slate-500 dark:text-slate-400">Fechas anunciadas por TMDB, sujetas a cambios.</p></section>}
      {featured.length > 0 && <section className={panel}><h2 className="mb-4 text-xl font-black"><Clapperboard className="inline mr-1" size={21}/> Filmografía Destacada</h2><div className="flex gap-4 overflow-x-auto pb-2">{featured.map(c => <CreditCard key={creditKey(c)} credit={c}/>)}</div></section>}
      {credits.length > 0 && <section className={panel}>
        <button type="button" className="flex w-full items-center justify-between gap-2 text-left text-xl font-black" aria-expanded={expanded} onClick={() => setExpanded(!expanded)}>Filmografía completa ({credits.length}) <span aria-hidden="true">{expanded ? '−' : '+'}</span></button>
        {expanded && <><div className="my-3 flex flex-wrap gap-2"><label className={muted}>Tipo <select className={field} value={type} onChange={event => {setType(event.target.value); setLimit(24);}}><option value="all">Todo</option><option value="movie">Películas</option><option value="tv">Series</option></select></label><label className={muted}>Orden <select className={field} value={sort} onChange={event => {setSort(event.target.value);setLimit(24);}}><option value="recent">Más recientes</option><option value="rating">Mejor valoradas (mín. 100 votos)</option></select></label></div>
          <p className={muted}>{sorted.length} {sorted.length === 1 ? 'título' : 'títulos'}{sort === 'rating' ? ' · títulos con menos de 100 votos al final' : ''}</p><div className="mt-4 flex flex-wrap justify-center gap-3 sm:justify-start">{sorted.slice(0,limit).map(c => <CreditCard key={creditKey(c)} credit={c}/>)}</div>{sorted.length > limit && <button className={field + ' mt-4 w-full font-bold'} onClick={() => setLimit(n => n+24)}>Ver más títulos</button>}</>}
      </section>}
    </> : <p className={muted}>No se pudo cargar la filmografía.</p>}
    {photos.length > 0 && <section className={panel}><h2 className="mb-3 text-xl font-black">Galería de fotos</h2><div className="flex overflow-x-auto gap-3 pb-2">{photos.map((path,i) => <a key={path} href={imageUrl(path,'original')} target="_blank" rel="noopener noreferrer" className="shrink-0"><img src={imageUrl(path,'w185')} loading="lazy" className="h-44 w-28 rounded-xl object-cover" alt={`${info.name} · foto ${i+1}`}/></a>)}</div></section>}
  </div>;
}

export default function ActorDetailsPage({ actorId, onBack }) {
  const [result, setResult] = useState(null);
  const [retry, setRetry] = useState(0);
  const fetchActorData = useCallback(async signal => {
    try {
      const [info, credits] = await Promise.allSettled([
        getCatalog(`person/${actorId}?language=es-ES&append_to_response=images,external_ids`, signal),
        getCatalog(`person/${actorId}/combined_credits?language=es-ES`, signal)
      ]);
      if (signal.aborted) return;
      if (info.status !== 'fulfilled' || !info.value.name) throw new Error('No se pudo cargar el artista');
      setResult({ actorId, retry, info:info.value, credits:credits.status === 'fulfilled' ? credits.value : null });
    } catch (error) {
      if (!signal.aborted) { Sentry.captureException(error); setResult({ actorId, retry, error:true }); }
    }
  }, [actorId,retry]);
  useEffect(() => scheduleLoad(fetchActorData), [fetchActorData]);
  if (result?.actorId !== actorId || result.retry !== retry) return <p role="status" className="p-8 text-center">Sincronizando expediente del artista...</p>;
  if (result.error) return <div className={panel}><p>No se pudo encontrar información sobre este actor.</p><button className={blue} onClick={() => setRetry(n => n+1)}>Reintentar</button> · <button className={blue} onClick={onBack}>Volver atrás</button></div>;
  return <ArtistProfile key={actorId} info={result.info} creditsData={result.credits} onBack={onBack}/>;
}
