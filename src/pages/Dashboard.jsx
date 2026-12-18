import { scheduleLoad } from '../services/scheduleLoad.js';
import { lazy, useEffect, useRef, useState } from 'react';
import { compareFeedTitles, enrichFeedCard, enrichFeedIndex, feedGenres } from '../services/feedMetadata.js';
import { FEED_PAGE_SIZE as PAGE_SIZE, fetchFeedCards } from '../services/reviewFeed.js';
import { supabase } from '../services/supabaseClient.js';
import * as Sentry from "@sentry/react";
const Trailers = lazy(() => import('../components/Trailers.jsx'));
const Upcoming = lazy(() => import('../components/Upcoming.jsx'));
const Rankings = lazy(() => import('../components/Rankings.jsx'));
const UserLeaderboard = lazy(() => import('../components/UserLeaderboard.jsx'));
const News = lazy(() => import('../components/News.jsx'));
const SuggestionsPage = lazy(() => import('../components/SuggestionsPage.jsx'));

export default function Dashboard({ onViewMovie, userIdFilter = null, onBack, isAdmin, activeTab }) {
  const [sortBy, setSortBy] = useState('recent');
  const [filterType, setFilterType] = useState('all');
  const [filterGenre, setFilterGenre] = useState('all');
  const [searchTerm, setSearchTerm] = useState('');
  const [page, setPage] = useState(0);
  const [revision, setRevision] = useState(0);
  const indexCache = useRef({ revision: -1 });
  const [titleDetails, setTitleDetails] = useState(null);
  const [result, setResult] = useState(null);
  const isFeed = activeTab === 'feed';
  const needsLocalizedTitle = !!searchTerm.trim();
  const needsMetadata = filterGenre !== 'all' || sortBy.startsWith('year_') || needsLocalizedTitle;
  const alphabetical = sortBy === 'title' || sortBy === 'title_desc';
  const titleDirection = sortBy === 'title_desc' ? -1 : 1;
  const serverPaged = !userIdFilter && !needsMetadata && !alphabetical;
  const titlesOnly = !userIdFilter && !needsMetadata && alphabetical;
  const fetchPage = serverPaged ? page : 0;
  const fetchType = serverPaged ? filterType : 'all';
  const fetchSort = serverPaged ? sortBy : 'recent';
  const requestKey = JSON.stringify([userIdFilter, fetchPage, fetchType, fetchSort, serverPaged, titlesOnly, needsLocalizedTitle, revision]);
  const current = result?.key === requestKey ? result : null;
  const loading = isFeed && !current;

  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [page]);

  useEffect(() => {
    if (!isFeed) return;
    return scheduleLoad(async signal => {
      if (indexCache.current.revision !== revision) indexCache.current = { revision };
      const cache = indexCache.current;
      async function loadLegacy() {
        let query = supabase.from('media_items')
          .select('id,api_id,media_type,title,poster_url,reviews(id,comment,rating,created_at,user_id,is_spoiler)')
          .order('id');
        if (fetchType !== 'all') query = query.eq('media_type', fetchType);
        const { data, error } = await query.abortSignal(signal);
        if (error) throw error;
        return data.map(item => {
          const reviews = [...(item.reviews || [])].sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
          const own = userIdFilter ? reviews.find(r => r.user_id === userIdFilter) : null;
          return {
            ...item,
            poster_url: item.poster_url || '',
            avg: reviews.length ? reviews.reduce((acc, r) => acc + Number(r.rating), 0) / reviews.length : 0,
            firstReview: own || reviews[0],
            year: 0,
            genres: [],
            hasUserReview: !userIdFilter || !!own,
            tmdbLoaded: false
          };
        });
      }
      async function loadCards() {
        if (userIdFilter) return { items: await loadLegacy(), count: null, paged: false };
        try {
          if (serverPaged) {
            return { ...await fetchFeedCards({ page: fetchPage, type: fetchType, sort: fetchSort, signal }), paged: true };
          }
          // Share the same compact catalogue across the advanced filter combinations.
          if (cache.cards) return cache.cards;
          const pageSize = 250;
          const items = [];
          for (let p = 0; !signal.aborted; p++) {
            const batch = await fetchFeedCards({ page: p, pageSize, type: fetchType, sort: fetchSort, signal, indexed: true });
            items.push(...batch.items);
            if (items.length >= batch.count || batch.items.length < pageSize) break;
          }
          const cards = { items, count: items.length, paged: false };
          if (!signal.aborted) cache.cards = cards;
          return cards;
        } catch (error) {
          // Keep the site usable if the optional database view has not been applied locally.
          if (!['PGRST205', '42P01'].includes(error.code)) throw error;
          return { items: await loadLegacy(), count: null, paged: false };
        }
      }
      try {
        const { items, count, paged } = await loadCards();
        if (signal.aborted) return;
        if (paged && fetchPage > 0 && !items.length) {
          setPage(Math.max(0, Math.ceil(count / PAGE_SIZE) - 1));
          return;
        }
        let rows = items.filter(item => item.hasUserReview);
        if (!serverPaged && !userIdFilter) {
          if (!titlesOnly) {
            const kind = needsLocalizedTitle ? 'localized' : 'enriched';
            rows = cache[kind] || await enrichFeedIndex(rows, signal, needsLocalizedTitle);
            if (signal.aborted) return;
            if (rows.every(row => needsLocalizedTitle ? !!row.localizedTitle : row.metadataAvailable)) cache[kind] = rows;
          }
          setResult({ key: requestKey, rows, count, paged });
          return;
        }

        // Do not delay the ordinary 16-card feed or the personal library.
        setResult({ key: requestKey, rows, count, paged });
        for (let start = 0; start < rows.length; start += 6) {
          if (signal.aborted) return;
          const batch = await Promise.all(rows.slice(start, start + 6).map(item => enrichFeedCard(item, signal)));
          if (signal.aborted) return;
          rows = [...rows.slice(0, start), ...batch, ...rows.slice(start + batch.length)];
          setResult({ key: requestKey, rows, count, paged });
        }
      } catch (error) {
        if (signal.aborted) return;
        Sentry.captureException(error);
        setResult({ key: requestKey, rows: [], count: 0, paged: false, error: true });
      }
    });
  }, [fetchPage, fetchType, fetchSort, isFeed, needsLocalizedTitle, requestKey, revision, serverPaged, titlesOnly, userIdFilter]);

  const handleDeleteMediaItem = async (itemId, title, e) => {
    e.stopPropagation(); 
    if (!window.confirm(`¿ELIMINAR DEFINITIVAMENTE "${title}"?`)) return;
    
    try {
      await supabase.from('reviews').delete().eq('media_id', itemId);
      await supabase.from('watchlist').delete().eq('media_item_id', itemId);
      const { error } = await supabase.from('media_items').delete().eq('id', itemId);
      
      if (error) {
        alert("Error al borrar: " + error.message);
        Sentry.captureException(error);
      } else {
        setRevision(value => value + 1);
      }
    } catch (catchError) {
      console.error("Error crítico en el borrado:", catchError);
      Sentry.captureException(catchError);
      alert("Ocurrió un error inesperado al intentar borrar el elemento.");
    }
  };

  const items = current?.rows || [];
  const normalizedSearch = searchTerm.trim().toLocaleLowerCase('es');

  const filteredAndSortedItems = current?.paged ? items : items
    .filter(item => {
      const matchType = filterType === 'all' || item.media_type === filterType;
      const matchGenre = filterGenre === 'all' || item.genres.includes(filterGenre);
      const matchSearch = [item.title, item.catalogTitle, item.localizedTitle]
        .some(title => title?.toLocaleLowerCase('es').includes(normalizedSearch));
      return matchType && matchGenre && item.hasUserReview && matchSearch;
    })
    .sort((a, b) => {
      if (sortBy === 'rating') return b.avg - a.avg;
      if (alphabetical) return titleDirection * compareFeedTitles(a, b);
      if (sortBy.startsWith('year_')) {
        // Unknown years shouldn't be the oldest title in the catalogue.
        if (!a.year || !b.year) return Number(!a.year) - Number(!b.year) || compareFeedTitles(a, b);
        return (sortBy === 'year_new' ? b.year - a.year : a.year - b.year) || compareFeedTitles(a, b);
      }
      if (sortBy === 'recent') {
        const dateA = a.firstReview ? new Date(a.firstReview.created_at) : new Date(0);
        const dateB = b.firstReview ? new Date(b.firstReview.created_at) : new Date(0);
        return dateB - dateA;
      }
      return 0;
    });

  const pageItems = current?.paged ? items : filteredAndSortedItems.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE);

  // The alphabetic view sorts all stored titles first. Only the visible cards
  // request year, genres and posters, without replacing the label that was sorted.
  const titlePageKey = titlesOnly && current && !current.error
    ? JSON.stringify([current.key, filterType, page, titleDirection])
    : null;
  const titleSource = titlePageKey ? items : null;
  useEffect(() => {
    if (!titlePageKey || !titleSource) return;
    return scheduleLoad(async signal => {
      const rows = titleSource
        .filter(item => filterType === 'all' || item.media_type === filterType)
        .sort((a, b) => titleDirection * compareFeedTitles(a, b))
        .slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE);
      const enriched = await Promise.all(rows.map(item => enrichFeedCard(item, signal, true)));
      if (!signal.aborted) setTitleDetails({ key: titlePageKey, rows: enriched });
    });
  }, [filterType, page, titleDirection, titlePageKey, titleSource]);

  const paginatedItems = titlePageKey && titleDetails?.key === titlePageKey ? titleDetails.rows : pageItems;
  const totalItems = current?.paged ? current.count : filteredAndSortedItems.length;

  // 🧮 CÁLCULO DE PÁGINAS Y NÚMEROS A MOSTRAR (Máximo 5 botones numéricos)
  const totalPages = Math.ceil(totalItems / PAGE_SIZE);

  const getPageNumbers = () => {
    const maxButtons = 5; 
    let startPage = Math.max(0, page - 2);
    let endPage = Math.min(totalPages - 1, startPage + maxButtons - 1);

    if (endPage - startPage + 1 < maxButtons) {
      startPage = Math.max(0, endPage - maxButtons + 1);
    }

    const pages = [];
    for (let i = startPage; i <= endPage; i++) {
      pages.push(i);
    }
    return pages;
  };


  return (
    <div className="max-w-7xl mx-auto px-2 sm:px-4 py-0">
      {userIdFilter && onBack && (
        <div className="mb-4">
          <button onClick={onBack} className="group inline-flex items-center gap-2 bg-white text-gray-600 hover:text-blue-600 px-4 py-2.5 rounded-xl text-xs font-bold border border-gray-200 shadow-sm hover:shadow transition-all">
            <span className="inline-block transform group-hover:-translate-x-1 transition-transform">←</span> Volver atrás
          </button>
        </div>
      )}

      <div className="flex flex-col gap-4 mb-6 sm:mb-8">
        <h1 className="text-2xl sm:text-3xl font-black text-gray-900 tracking-tight mt-2">
          {userIdFilter ? 'Tu Biblioteca' : activeTab === 'feed' ? 'Feed de Reseñas' : activeTab === 'rankings' ? 'Mejores Valoradas' : activeTab === 'leaderboard' ? 'Ranking de Críticos' : activeTab === 'upcoming' ? 'Próximos Estrenos' : activeTab === 'news' ? 'Noticias de Cine' : activeTab === 'suggestions' ? 'Sugerencias para ti' : 'Próximos Tráilers'}
        </h1>

        {activeTab === 'feed' && (
          <div className="flex flex-col lg:flex-row justify-between items-stretch lg:items-center gap-3 w-full">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 w-full lg:w-auto">
              <select 
                className="w-full bg-white border border-gray-200 text-gray-700 py-2.5 px-4 rounded-xl shadow-sm outline-none text-base sm:text-sm font-semibold cursor-pointer" 
                value={filterType} 
                onChange={(e) => {setFilterType(e.target.value); setPage(0);}}
              >
                <option value="all">Todo el contenido</option>
                <option value="movie">Películas</option>
                <option value="tv">Series</option>
              </select>
              
              <select 
                className="w-full bg-white border border-gray-200 text-gray-700 py-2.5 px-4 rounded-xl shadow-sm outline-none text-base sm:text-sm font-semibold cursor-pointer" 
                value={filterGenre} 
                onChange={(e) => {setFilterGenre(e.target.value); setPage(0);}}
              >
                <option value="all">Todos los géneros</option>
                {feedGenres.map(g => <option key={g} value={g}>{g}</option>)}
              </select>
              
              <select 
                className="w-full bg-white border border-gray-200 text-gray-700 py-2.5 px-4 rounded-xl shadow-sm outline-none text-base sm:text-sm font-semibold cursor-pointer" 
                value={sortBy} 
                onChange={(e) => {setSortBy(e.target.value); setPage(0);}}
              >
                <option value="recent">Última reseña</option>
                <option value="year_new">Año (Más reciente)</option>
                <option value="year_old">Año (Más antiguo)</option>
                <option value="rating">Mejor puntuación</option>
                <option value="title">Alfabético (A–Z)</option>
                <option value="title_desc">Alfabético (Z–A)</option>
              </select>
            </div>
            
            <input 
              type="text" 
              placeholder="Buscar título..." 
              className="w-full lg:w-64 p-2.5 sm:p-2 border border-gray-200 rounded-xl shadow-sm outline-none text-base sm:text-sm font-medium" 
              value={searchTerm} 
              onChange={(e) => {setSearchTerm(e.target.value); setPage(0);}} 
            />
          </div>
        )}
      </div>

      {activeTab === 'feed' ? (
        <div>
          {loading && <p role="status" className="py-6 text-center text-gray-600">{needsMetadata && !userIdFilter ? 'Preparando filtros del catálogo…' : 'Cargando reseñas…'}</p>}
          {current?.error && (
            <p role="alert" className="py-6 text-center text-gray-600">
              No se pudieron cargar las reseñas.{' '}
              <button onClick={() => setRevision(value => value + 1)} className="font-bold text-blue-600">Reintentar</button>
            </p>
          )}
          {!loading && !current?.error && !totalItems && <p className="py-6 text-center text-gray-600">No hay títulos que coincidan.</p>}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 sm:gap-6">
              {paginatedItems.map(m => (
                <div key={m.id} className="group bg-white rounded-2xl shadow-sm hover:shadow-2xl transition-all duration-300 border border-gray-100 cursor-pointer flex flex-col relative overflow-hidden" onClick={() => onViewMovie(m.id, m.media_type === 'tv' ? 'tv' : 'movie')}>
                  <div className="relative h-60 sm:h-64 overflow-hidden rounded-t-2xl bg-gray-100">
                    
                    {/* 🎬 Control de renderizado del Póster o carga progresiva */}
                    {m.poster_url ? (
                      <img 
                        src={m.poster_url} 
                        alt={m.title} 
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" 
                        loading="lazy" 
                      />
                    ) : (
                      <div className="w-full h-full flex flex-col items-center justify-center bg-gradient-to-br from-gray-800 to-gray-900 p-4 text-center">
                        <svg className="animate-spin h-6 w-6 text-blue-500 mb-2" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                          <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                          <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                        </svg>
                        <span className="text-gray-400 text-xs font-bold uppercase tracking-wider animate-pulse">Cargando...</span>
                      </div>
                    )}

                    <div className="absolute top-3 left-3 flex gap-1.5 items-center">
                      <span className="bg-black/60 backdrop-blur-md text-white text-[10px] font-bold px-3 py-1 rounded-full uppercase tracking-wider">{m.media_type === 'tv' ? 'Serie' : 'Película'}</span>
                    </div>
                    {isAdmin && (
                      <button 
                        onClick={(e) => handleDeleteMediaItem(m.id, m.title, e)} 
                        className="absolute top-3 right-3 bg-black/60 hover:bg-red-600 text-white w-9 h-9 sm:w-8 sm:h-8 rounded-xl flex items-center justify-center transition-all z-10 sm:opacity-0 sm:group-hover:opacity-100 active:scale-90"
                        title="Eliminar contenido"
                      >
                        <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className="w-4 h-4"><path strokeLinecap="round" strokeLinejoin="round" d="M14.74 9l-.346 9m-4.788 0L9.26 9m9.968-3.21c.342.052.682.107 1.022.166m-1.022-.165L18.16 19.673a2.25 2.25 0 01-2.244 2.077H8.084a2.25 2.25 0 01-2.244-2.077L4.772 5.79m14.456 0a48.108 48.108 0 00-3.478-.397m-12 .562c.34-.059.68-.114 1.022-.165m0 0a48.11 48.11 0 013.478-.397m7.5 0v-.916c0-1.18-.91-2.164-2.09-2.201a51.964 51.964 0 00-3.32 0c-1.18.037-2.09 1.022-2.09 2.201v.916m7.5 0a48.667 48.667 0 00-7.5 0" /></svg>
                      </button>
                    )}
                  </div>
                  <div className="p-4 sm:p-5 flex-grow flex flex-col">
                    <h2 className="font-bold text-gray-900 text-base sm:text-lg truncate">{m.title}</h2>
                    <p className="text-gray-500 text-xs sm:text-sm mb-1">{m.year > 0 ? m.year : m.tmdbLoaded ? 'Año no disponible' : 'Cargando año...'}</p>
                    <p className="text-[10px] text-blue-600 font-bold uppercase tracking-wide mb-3">
                      {m.genres && m.genres.length > 0 ? m.genres.slice(0, 2).join(' • ') : m.tmdbLoaded ? '' : 'Cargando géneros...'}
                    </p>
                    {m.firstReview?.comment && !m.firstReview.is_spoiler && <p className="text-xs text-gray-400 italic mb-4 line-clamp-2 border-t pt-3">"{m.firstReview.comment}"</p>}
                    <div className="flex items-center gap-1 font-bold text-yellow-500 mt-auto text-sm sm:text-base">★ <span className="text-gray-900">{m.avg > 0 ? m.avg.toFixed(1) : '0.0'}</span></div>
                  </div>
                </div>
              ))}
          </div>

          {/* 🔘 BOTONERA DE PAGINACIÓN OPTIMIZADA Y CENTRADA (FIJA EN FILA ÚNICA) */}
          {totalPages > 1 && (
            <div className="flex flex-col items-center justify-center mt-8 sm:mt-12 pt-6 border-t border-gray-100 gap-4">
              
              {/* Controles de página en fila única */}
              <div className="flex items-center gap-1 sm:gap-1.5 flex-nowrap justify-center w-full overflow-x-auto py-1">
                
                {/* Ir al Principio */}
                <button 
                  disabled={page === 0} 
                  onClick={() => setPage(0)} 
                  className="w-8 h-8 sm:w-10 sm:h-10 shrink-0 flex items-center justify-center bg-gray-100 text-gray-700 disabled:opacity-40 disabled:cursor-not-allowed text-xs sm:text-sm font-black rounded-lg sm:rounded-xl hover:bg-gray-200 active:scale-95 transition-all"
                  title="Primera página"
                >
                  «
                </button>

                {/* Anterior */}
                <button 
                  disabled={page === 0} 
                  onClick={() => setPage(page - 1)} 
                  className="px-2 sm:px-3 h-8 sm:h-10 shrink-0 flex items-center justify-center bg-gray-100 text-gray-700 disabled:opacity-40 disabled:cursor-not-allowed text-xs sm:text-sm font-bold rounded-lg sm:rounded-xl hover:bg-gray-200 active:scale-95 transition-all"
                  title="Página anterior"
                >
                  ‹ <span className="hidden sm:inline ml-1">Anterior</span>
                </button>

                {/* Páginas numéricas dinámicas */}
                {getPageNumbers().map(p => (
                  <button
                    key={p}
                    onClick={() => setPage(p)}
                    className={`w-8 h-8 sm:w-10 sm:h-10 shrink-0 flex items-center justify-center rounded-lg sm:rounded-xl text-xs sm:text-sm font-bold transition-all active:scale-95 ${
                      page === p 
                        ? 'bg-blue-600 text-white shadow-md shadow-blue-500/20 font-black' 
                        : 'bg-white border border-gray-200 text-gray-600 hover:bg-gray-50'
                    }`}
                  >
                    {p + 1}
                  </button>
                ))}

                {/* Siguiente */}
                <button 
                  disabled={page === totalPages - 1} 
                  onClick={() => setPage(page + 1)} 
                  className="px-2 sm:px-3 h-8 sm:h-10 shrink-0 flex items-center justify-center bg-blue-600 text-white disabled:bg-gray-100 disabled:text-gray-400 disabled:opacity-40 disabled:cursor-not-allowed text-xs sm:text-sm font-bold rounded-lg sm:rounded-xl hover:bg-blue-700 active:scale-95 transition-all"
                  title="Siguiente página"
                >
                  <span className="hidden sm:inline mr-1">Siguiente</span> ›
                </button>

                {/* Ir al Final */}
                <button 
                  disabled={page === totalPages - 1} 
                  onClick={() => setPage(totalPages - 1)} 
                  className="w-8 h-8 sm:w-10 sm:h-10 shrink-0 flex items-center justify-center bg-gray-100 text-gray-700 disabled:opacity-40 disabled:cursor-not-allowed text-xs sm:text-sm font-black rounded-lg sm:rounded-xl hover:bg-gray-200 active:scale-95 transition-all"
                  title="Última página"
                >
                  »
                </button>

              </div>

              {/* Información del progreso */}
              <span className="text-xs sm:text-sm font-bold text-gray-500">
                Mostrando {page * PAGE_SIZE + 1} - {Math.min((page + 1) * PAGE_SIZE, totalItems)} de {totalItems} títulos
              </span>

            </div>
          )}
        </div>
      ) : activeTab === 'rankings' ? (
        <Rankings onViewMovie={onViewMovie} />
      ) : activeTab === 'leaderboard' ? (
        <UserLeaderboard onViewMovie={onViewMovie} />
      ) : activeTab === 'upcoming' ? (
        <Upcoming onViewMovie={onViewMovie} />
      ) : activeTab === 'news' ? (
        <News />
      ) : activeTab === 'suggestions' ? (
        <SuggestionsPage onViewMovie={onViewMovie} />
      ) : (
        <Trailers />
      )}
    </div>
  );
}