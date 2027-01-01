import { Star, Ticket, Trophy } from 'lucide-react'
import { useEffect, useState } from 'react';
import * as Sentry from '@sentry/react';
import { scheduleLoad } from '../services/scheduleLoad.js';
import { BASE_SCORE, RATING_RULES, fetchRatings, fetchBoxOfficePage, mergeBoxOffice } from '../services/rankings.js';

// Mapa unificado de IDs para mostrar los nombres de los géneros en los chips de la lista
const GENRE_MAP = {
  28: "Acción", 12: "Aventura", 16: "Animación", 35: "Comedia", 80: "Crimen",
  99: "Documental", 18: "Drama", 10751: "Familiar", 14: "Fantasía", 36: "Historia",
  27: "Terror", 10402: "Música", 9648: "Misterio", 10749: "Romance", 878: "Ciencia Ficción",
  10770: "Película de TV", 53: "Suspense", 10752: "Bélica", 37: "Western",
  10759: "Acción y Aventura", 10762: "Infantil", 10763: "Noticias", 10764: "Reality",
  10765: "Sci-Fi y Fantasía", 10766: "Telenovela", 10767: "Charla", 10768: "Política"
};

const MOVIE_GENRES = [
  { id: 28, name: "Acción" }, { id: 12, name: "Aventura" }, { id: 16, name: "Animación" },
  { id: 35, name: "Comedia" }, { id: 80, name: "Crimen" }, { id: 99, name: "Documental" },
  { id: 18, name: "Drama" }, { id: 10751, name: "Familiar" }, { id: 14, name: "Fantasía" },
  { id: 36, name: "Historia" }, { id: 27, name: "Terror" }, { id: 10402, name: "Música" },
  { id: 9648, name: "Misterio" }, { id: 10749, name: "Romance" }, { id: 878, name: "Ciencia Ficción" },
  { id: 53, name: "Suspense" }, { id: 10752, name: "Bélica" }, { id: 37, name: "Western" }
];

const TV_GENRES = [
  { id: 10759, name: "Acción y Aventura" }, { id: 16, name: "Animación" }, { id: 35, name: "Comedia" },
  { id: 80, name: "Crimen" }, { id: 99, name: "Documental" }, { id: 18, name: "Drama" },
  { id: 10751, name: "Familiar" }, { id: 10762, name: "Infantil" }, { id: 9648, name: "Misterio" },
  { id: 10763, name: "Noticias" }, { id: 10764, name: "Reality" }, { id: 10765, name: "Sci-Fi y Fantasía" },
  { id: 10766, name: "Telenovela" }, { id: 10767, name: "Charla" }, { id: 10768, name: "Política" },
  { id: 37, name: "Western" }
];

const dollars = new Intl.NumberFormat('es-ES', {
  style: 'currency', currency: 'USD', currencyDisplay: 'code', minimumFractionDigits: 0, maximumFractionDigits: 0,
});
const average = new Intl.NumberFormat('es-ES', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
const score = new Intl.NumberFormat('es-ES', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const medals = [1,2,3].map(n=><span key={n} className={'podium place-'+n}>{n}</span>)

function RankingRow({ item, index, isBoxOffice, onClick }) {
  const title = item.title || item.name;
  const year = (item.release_date || item.first_air_date)?.slice(0, 4);
  const genres = item.genres?.map(g => g.name) || item.genre_ids?.map(id => GENRE_MAP[id]).filter(Boolean) || [];
  return (
    <li>
      <button onClick={onClick} className={`w-full items-center gap-x-2 gap-y-1 sm:gap-4 p-3 sm:p-4 text-left hover:bg-gray-50 transition-colors cursor-pointer group ${isBoxOffice ? 'grid grid-cols-[auto_auto_1fr] sm:flex' : 'flex'}`}>
        <span className="row-span-2 w-7 sm:w-12 text-center font-black shrink-0 text-xl sm:text-2xl">
          {medals[index] || <span className="text-xs sm:text-sm text-gray-500">#{index + 1}</span>}
        </span>
        <span className="row-span-2 w-12 aspect-[2/3] sm:w-16 rounded-lg overflow-hidden bg-gray-100 shrink-0 border border-gray-200">
          {item.poster_path && <img src={`https://image.tmdb.org/t/p/w500${item.poster_path}`} alt="" loading="lazy" className="w-full h-full object-contain group-hover:scale-105 transition-transform" />}
        </span>
        <span className="grow min-w-0">
          <span className="font-bold text-gray-900 text-sm sm:text-base leading-tight group-hover:text-blue-600 line-clamp-3 sm:line-clamp-2">{title}</span>
          <span className="flex items-center gap-2 mt-1 text-xs text-gray-500">
            {year}
            <span className="truncate hidden sm:block">{genres.join(' • ')}</span>
          </span>
          {!isBoxOffice && (
            <span className="block mt-1 text-xs text-gray-600">
              TMDB {average.format(item.vote_average)} · {item.vote_count.toLocaleString('es-ES')} votos
            </span>
          )}
        </span>
        {isBoxOffice ? (
          <span className="shrink-0 sm:text-right font-black tabular-nums text-emerald-700 text-sm sm:text-base">
            {dollars.format(item.revenue)}
          </span>
        ) : (
          <span className="shrink-0 text-right">
            <span className="block text-xs text-gray-500">Ajustada</span>
            <span className="font-black tabular-nums text-gray-900 text-base sm:text-lg">
              <Star className="inline text-amber-700" size={16} fill="currentColor"/> {score.format(item.score)}
            </span>
          </span>
        )}
      </button>
    </li>
  );
}

const PAGE_SIZE = 25;

function RankingRows({ items, mediaType, isBoxOffice, onViewMovie }) {
  const [page, setPage] = useState(0);
  const pages = isBoxOffice ? 1 : Math.ceil(items.length / PAGE_SIZE);
  const start = page * PAGE_SIZE;
  const rows = isBoxOffice ? items : items.slice(start, start + PAGE_SIZE);

  function goTo(next) {
    setPage(next);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  const button = 'h-9 min-w-0 flex-1 sm:flex-none sm:px-3 rounded-lg text-sm font-bold disabled:opacity-40';
  const controls = pages > 1 && (
    <nav aria-label="Páginas del ranking" className="flex items-center justify-center gap-1 sm:gap-2">
      <button className={`${button} bg-gray-100 text-gray-700`} aria-label="Página anterior" disabled={!page} onClick={() => goTo(page - 1)}>
        ‹ <span className="hidden sm:inline">Anterior</span>
      </button>
      {Array.from({ length: pages }, (_, i) => (
        <button key={i} aria-label={`Página ${i + 1}`} aria-current={page === i ? 'page' : undefined}
          className={`${button} ${page === i ? 'bg-blue-600 text-white' : 'bg-white border border-gray-200 text-gray-700'}`}
          onClick={() => goTo(i)}>{i + 1}</button>
      ))}
      <button className={`${button} bg-blue-600 text-white`} aria-label="Siguiente página" disabled={page === pages - 1} onClick={() => goTo(page + 1)}>
        <span className="hidden sm:inline">Siguiente</span> ›
      </button>
    </nav>
  );
  return (
    <>
      {pages > 1 && (
        <div className="space-y-2">
          <p aria-live="polite" className="text-center text-sm font-bold text-gray-600">Puestos {start + 1}–{start + rows.length} de {items.length}</p>
          {controls}
        </div>
      )}
      <ol start={start + 1} className="bg-white rounded-2xl border border-gray-100 shadow-sm overflow-hidden divide-y divide-gray-100">
        {rows.map((item, index) => (
          <RankingRow key={item.id} item={item} index={start + index} isBoxOffice={isBoxOffice}
            onClick={() => onViewMovie?.(item.id, isBoxOffice ? 'movie' : mediaType)} />
        ))}
      </ol>
      {controls}
    </>
  );
}

function RankingList({ mediaType, selectedGenre, isBoxOffice, onViewMovie }) {
  const [page, setPage] = useState(1);
  const [result, setResult] = useState({ items: [], page: 0 });
  const [failed, setFailed] = useState(false);
  const loading = !failed && result.page !== page;

  useEffect(() => {
    if (failed) return;
    return scheduleLoad(async signal => {
      try {
        if (isBoxOffice) {
          const next = await fetchBoxOfficePage(page, signal);
          if (!signal.aborted) setResult(previous => ({
            page,
            items: mergeBoxOffice(previous.items, next.items),
            incomplete: previous.incomplete || next.incomplete,
            hasMore: next.hasMore,
          }));
        } else {
          const items = await fetchRatings(mediaType, selectedGenre, signal);
          if (!signal.aborted) setResult({ items, page });
        }
      } catch (error) {
        if (signal.aborted) return;
        Sentry.captureException(error);
        setFailed(true);
      }
    });
  }, [mediaType, selectedGenre, isBoxOffice, page, failed]);

  return (
    <>
      {result.items.length > 0 && (
        <RankingRows items={result.items} mediaType={mediaType} isBoxOffice={isBoxOffice} onViewMovie={onViewMovie} />
      )}
      <div className="text-center text-sm text-gray-600 space-y-3">
        {result.incomplete && <p>La lista está incompleta. Solo se muestran películas con recaudación disponible.</p>}
        {failed ? (
          <p role="alert">No se pudo cargar el ranking. <button className="text-blue-700 font-bold" onClick={() => setFailed(false)}>Reintentar</button></p>
        ) : loading ? (
          <p role="status">Cargando datos…</p>
        ) : result.hasMore ? (
          <button className="px-5 py-2 bg-white border border-gray-200 font-bold rounded-xl" onClick={() => setPage(page + 1)}>Ver más películas</button>
        ) : !result.items.length && !result.incomplete && <p>No hay resultados para esta selección.</p>}
      </div>
    </>
  );
}

export default function Rankings({ onViewMovie }) {
  const [mediaType, setMediaType] = useState('movie');
  const [selectedGenre, setSelectedGenre] = useState('all');
  const [isBoxOffice, setIsBoxOffice] = useState(false);
  const currentGenresList = mediaType === 'movie' ? MOVIE_GENRES : TV_GENRES;
  const { thresholds, weight, limit } = RATING_RULES[mediaType];

  return (
    <div className="space-y-6">
      <div className="bg-white p-4 rounded-2xl border border-gray-100 shadow-sm">
        <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4">
          <div>
            <h2 className="text-xl font-bold text-gray-900">{isBoxOffice ? 'Taquilla histórica' : 'Mejores Valoradas'}</h2>
            <p className="text-sm text-gray-600 mt-1">
              {isBoxOffice ? 'Top 100 mundial · Recaudación en dólares sin ajustar por inflación · TMDB'
                : `Top ${limit} por nota ajustada · Mínimo de ${thresholds[0]} votos en TMDB`}
            </p>
          </div>
          <div className="ranking-filters flex flex-wrap items-center gap-2 w-full lg:w-auto">
            <button onClick={() => setIsBoxOffice(!isBoxOffice)} className="grow lg:grow-0 min-h-11 px-4 py-2 rounded-xl text-xs font-bold border text-emerald-700 border-emerald-200 hover:bg-emerald-50">
              {isBoxOffice ? <><Trophy size={17} className="inline"/> Ver Rankings</> : <><Ticket size={17} className="inline"/> Ver Taquilla</>}
            </button>
            {!isBoxOffice && (
              <>
                <select aria-label="Tipo de contenido" className="grow lg:grow-0 min-h-11 bg-gray-50 border border-gray-200 py-2 px-3 rounded-xl text-xs font-bold" value={mediaType} onChange={(e) => { setMediaType(e.target.value); setSelectedGenre('all'); }}>
                  <option value="movie">Películas</option>
                  <option value="tv">Series</option>
                </select>
                <select aria-label="Género" className="grow lg:grow-0 min-h-11 bg-gray-50 border border-gray-200 py-2 px-3 rounded-xl text-xs font-bold" value={selectedGenre} onChange={(e) => setSelectedGenre(e.target.value)}>
                  <option value="all">Todos los géneros</option>
                  {currentGenresList.map(g => <option key={g.id} value={g.id}>{g.name}</option>)}
                </select>
              </>
            )}
          </div>
        </div>
        {!isBoxOffice && (
          <details className="mt-2 text-sm text-gray-600">
            <summary className="cursor-pointer font-semibold text-blue-700">¿Cómo se calcula la nota?</summary>
            <p className="mt-2 max-w-prose">
              Partimos de una nota de {BASE_SCORE} sobre 10 con el peso de {weight.toLocaleString('es-ES')} votos.
              Cuantos más votos reales tiene un título, más se acerca su nota ajustada a la media de TMDB.
              El año de estreno no influye.
            </p>
          </details>
        )}
      </div>
      <RankingList key={`${isBoxOffice}-${mediaType}-${selectedGenre}`}
        mediaType={mediaType} selectedGenre={selectedGenre} isBoxOffice={isBoxOffice} onViewMovie={onViewMovie} />
    </div>
  );
}
