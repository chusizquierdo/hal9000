import { ArrowLeft } from 'lucide-react'
import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { tmdbUrl, fetchCatalog } from '../services/tmdb.js';

const groups = [
  ['flatrate', 'Incluida en suscripción'], ['rent', 'Alquiler'],
  ['buy', 'Compra'], ['free', 'Gratis'], ['ads', 'Gratis con publicidad']
];
const image = (path, size = 'w185') => 'https://image.tmdb.org/t/p/' + size + path;
const money = value => new Intl.NumberFormat('es-ES', { style: 'currency', currency: 'USD', minimumFractionDigits: 0, maximumFractionDigits: 0 }).format(value);
async function request(path, signal, language = true) {
  const params = new URLSearchParams();
  if (language) params.set('language', 'es-ES');
  const response = await fetchCatalog(tmdbUrl(path + '?' + params), { signal });
  if (!response.ok) throw new Error('TMDB HTTP ' + response.status);
  return response.json();
}

export default function WhereToWatchDetails() {
  const { type, id } = useParams();
  const [data, setData] = useState(null);
  const [country, setCountry] = useState('ES');
  const [error, setError] = useState('');
  const [retry, setRetry] = useState(0);
  const valid = ['movie', 'tv'].includes(type) && /^\d+$/.test(id || '');
  const identity = type + '/' + id;
  useEffect(() => {
    if (!valid) return;
    const controller = new AbortController();
    const signal = controller.signal;
    Promise.allSettled([
      request(identity, signal), request(identity + '/credits', signal),
      request(identity + '/watch/providers', signal, false),
      request(identity + '/videos', signal), request('watch/providers/regions', signal)
    ]).then(results => {
      if (signal.aborted) return;
      if (results[0].status !== 'fulfilled') {
        setError(identity); return;
      }
      const value = index => results[index].status === 'fulfilled' ? results[index].value : null;
      setData({ identity, media: value(0), credits: value(1), providers: value(2), videos: value(3), regions: value(4) });
    });
    return () => controller.abort();
  }, [identity, valid, retry]);
  const back = <Link to="/donde-esta" className="back-link"><ArrowLeft size={18}/>Nueva búsqueda</Link>;
  if (!valid) return <section>{back}<p className="mt-4">Título no válido.</p></section>;
  if (error === identity) return <section>{back}<p className="mt-4 text-red-600">No se pudo cargar la ficha.</p><button className="text-blue-600 font-bold" onClick={() => { setError(''); setRetry(n => n + 1); }}>Reintentar</button></section>;
  if (!data || data.identity !== identity) return <section>{back}<p className="py-12 text-center text-gray-500 animate-pulse">Cargando ficha y plataformas...</p></section>;
  const { media, credits, providers, videos, regions } = data;
  const title = media.title || media.name;
  const year = (media.release_date || media.first_air_date || '').slice(0, 4);
  const director = type === 'movie' ? credits?.crew?.filter(p => p.job === 'Director').map(p => p.name).join(', ') : media.created_by?.map(p => p.name).join(', ');
  const availability = providers?.results?.[country];
  const hasProviders = groups.some(([key]) => availability?.[key]?.length);
  const countries = [...new Map([{ iso_3166_1: 'ES', native_name: 'España' }, ...(regions?.results || [])].map(r => [r.iso_3166_1, r])).values()].sort((a,b) => (a.native_name || a.english_name || '').localeCompare(b.native_name || b.english_name || '', 'es'));
  const trailer = videos?.results?.find(v => v.site === 'YouTube' && v.type === 'Trailer' && /^[\w-]{11}$/.test(v.key));
  return (
    <section className="max-w-5xl mx-auto space-y-5">
      {back}
      <div className="bg-white rounded-3xl border border-gray-100 shadow-sm p-4 sm:p-8 flex items-start">
        {media.poster_path && <img src={image(media.poster_path, 'w342')} alt={title} className="mr-4 w-20 sm:w-48 aspect-[2/3] rounded-xl object-contain self-start" />}
        <div className="min-w-0 space-y-2 wrap-anywhere">
          <h1 className="text-2xl sm:text-4xl font-black text-gray-900">{title}</h1>
          <p className="text-gray-500 font-bold">{[year, type === 'movie' ? 'Película' : 'Serie', media.runtime ? media.runtime + ' min' : media.episode_run_time?.length ? media.episode_run_time.join('–') + ' min/episodio' : null].filter(Boolean).join(' · ')}</p>
          <p className="text-sm text-gray-600">{media.genres?.map(g => g.name).join(' · ')}</p>
          <p className="text-sm"><strong>{type === 'movie' ? 'Dirección' : 'Creación'}:</strong> {director || 'No disponible'}</p>
          {type === 'movie' ? <p className="text-sm"><strong>Recaudación:</strong> {media.revenue > 0 ? money(media.revenue) : 'No disponible'}</p> : <p className="text-sm">{media.number_of_seasons ?? '—'} temporadas · {media.number_of_episodes ?? '—'} episodios</p>}
        </div>
      </div>
      <div className="bg-white rounded-3xl border border-gray-100 shadow-sm p-5 sm:p-8 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-xl sm:text-2xl font-black text-gray-900">¿Dónde verla?</h2>
          <label className="text-sm font-bold text-gray-600">País <select className="ml-2 border rounded-lg p-2 max-w-48" value={country} onChange={e => setCountry(e.target.value)}>{countries.map(r => <option key={r.iso_3166_1} value={r.iso_3166_1}>{r.iso_3166_1 === 'ES' ? 'España' : r.native_name || r.english_name}</option>)}</select></label>
        </div>
        {!providers ? <p className="text-red-600">No se pudo consultar la disponibilidad. Inténtalo más tarde.</p> : !hasProviders ? <p className="bg-gray-50 rounded-xl p-4 text-gray-600">No hay plataformas registradas para este título en el país seleccionado.</p> : groups.map(([key, label]) => availability?.[key]?.length > 0 && (
          <div key={key} className="space-y-3">
            <h3 className="font-black text-gray-800">{label}</h3>
            <div className="grid grid-cols-3 sm:grid-cols-5 md:grid-cols-7 gap-3">
              {availability[key].map(p => <div key={p.provider_id} className="text-center bg-gray-50 rounded-xl p-2"><img loading="lazy" src={image(p.logo_path, 'w92')} alt="" className="w-14 h-14 rounded-xl mx-auto object-contain" /><p className="text-xs font-bold mt-2 break-words">{p.provider_name}</p></div>)}
            </div>
          </div>
        ))}
        {availability?.link && /^https:\/\/www\.themoviedb\.org\//.test(availability.link) && <a className="inline-block bg-blue-600 text-white rounded-xl px-4 py-2 font-bold text-sm" href={availability.link} target="_blank" rel="noopener noreferrer">Consultar opciones de reproducción ↗</a>}
        <p className="text-xs text-gray-500">Datos de disponibilidad proporcionados por <a className="underline" href="https://www.justwatch.com/es" target="_blank" rel="noopener noreferrer">JustWatch</a> a través de TMDB. Pueden variar y no garantizan la disponibilidad de todas las temporadas.</p>
      </div>
      <div className="bg-white rounded-3xl border border-gray-100 shadow-sm p-5 sm:p-8 space-y-4">
        <h2 className="text-xl font-black">Sinopsis</h2><p className="text-gray-700 leading-relaxed">{media.overview || 'Sinopsis no disponible.'}</p>
        <h2 className="text-xl font-black">Reparto</h2>
        <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 gap-3">
          {credits?.cast?.slice(0,12).map(p => <Link key={p.credit_id || p.id} to={'/actor/' + p.id} className="bg-gray-50 rounded-xl overflow-hidden hover:shadow-md">{p.profile_path ? <img loading="lazy" src={image(p.profile_path)} alt={p.name} className="w-full aspect-[2/3] object-cover" /> : <div className="aspect-[2/3] bg-gray-200" />}<div className="p-2"><p className="font-bold text-sm">{p.name}</p><p className="text-xs text-gray-500">{p.character}</p></div></Link>)}
        </div>
        {!credits?.cast?.length && <p className="text-gray-500 text-sm">Reparto no disponible.</p>}
        {trailer && <><h2 className="text-xl font-black">Tráiler</h2><iframe title={'Tráiler de ' + title} className="w-full aspect-video rounded-xl" loading="lazy" src={'https://www.youtube-nocookie.com/embed/' + trailer.key} allowFullScreen /></>}
      </div>
    </section>
  );
}
