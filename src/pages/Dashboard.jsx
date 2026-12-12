import { tmdbUrl } from '../services/tmdb.js';
import { useEffect, useState } from 'react';
import { supabase } from '../services/supabaseClient.js';
import * as Sentry from "@sentry/react";
import Trailers from '../components/Trailers'; 
import Upcoming from '../components/Upcoming';
import Rankings from '../components/Rankings';
import UserLeaderboard from '../components/UserLeaderboard';
import News from '../components/News'; 
import SuggestionsPage from '../components/SuggestionsPage';

// 💾 FUNCIONES DE CACHÉ EN SESIÓN (Para evitar consultas repetitivas a TMDB)
const getCachedTmdb = (type, apiId) => {
  try {
    const cached = sessionStorage.getItem(`tmdb_${type}_${apiId}`);
    return cached ? JSON.parse(cached) : null;
  } catch (e) {
    return null;
  }
};

const setCachedTmdb = (type, apiId, data) => {
  try {
    sessionStorage.setItem(`tmdb_${type}_${apiId}`, JSON.stringify(data));
  } catch (e) {}
};

export default function Dashboard({ onViewMovie, userIdFilter = null, onBack, isAdmin, activeTab }) {
  const [items, setItems] = useState([]);
  const [sortBy, setSortBy] = useState('recent');
  const [filterType, setFilterType] = useState('all');
  const [filterGenre, setFilterGenre] = useState('all');
  const [searchTerm, setSearchTerm] = useState('');
  const [page, setPage] = useState(0);
  const PAGE_SIZE = 16;

  // ✅ AUTO-SCROLL TOP: Se activa cada vez que cambia la página del Feed
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }, [page]);

  useEffect(() => {
    let isMounted = true;
    fetchMediaWithData(isMounted);
    return () => {
      isMounted = false;
    };
  }, [userIdFilter]);

  const fetchMediaWithData = async (isMounted) => {
    console.log("⏱️ [Dashboard] Iniciando fetchMediaWithData optimizado...");
    const startTime = performance.now();

    // 1. Obtener datos rápidos de Supabase
    const { data: itemsFromDb, error } = await supabase
      .from('media_items')
      .select(`*, reviews (id, comment, rating, created_at, user_id)`);
    
    if (error) {
      console.error("❌ [Dashboard] Error al cargar datos de Supabase:", error);
      Sentry.captureException(error);
      return;
    }
    
    if (!itemsFromDb) return;
    if (!isMounted) return;

    const dbTime = performance.now();
    console.log(`📊 [Dashboard] Supabase devolvió ${itemsFromDb.length} elementos en ${((dbTime - startTime)).toFixed(0)}ms.`);

    // 2. Procesar inmediatamente los datos de Supabase para renderizar la UI al instante
    const initialItems = itemsFromDb.map(m => {
      const sortedReviews = (m.reviews || []).sort((a, b) => new Date(b.created_at) - new Date(a.created_at));
      const userReview = userIdFilter ? (m.reviews || []).find(r => r.user_id === userIdFilter) : null;
      const avg = sortedReviews.length > 0 ? (sortedReviews.reduce((acc, r) => acc + r.rating, 0) / sortedReviews.length) : 0;
      
      return {
        ...m,
        poster_url: m.poster_url || '',
        avg,
        firstReview: userReview || sortedReviews[0],
        year: 0, 
        title: m.title, // Usamos el título por defecto guardado en la base de datos
        genres: [],
        hasUserReview: userIdFilter ? !!userReview : true,
        tmdbLoaded: false
      };
    });

    // Pintar la interfaz inmediatamente (Carga en < 1 segundo)
    setItems(initialItems);

    // 3. Organizar cola de peticiones a TMDB: Priorizar elementos de la vista/página actual
    const startIndex = page * PAGE_SIZE;
    const endIndex = startIndex + PAGE_SIZE;

    // Hacemos una estimación rápida de qué se verá en pantalla inicialmente
    const initialFiltered = initialItems.filter(item => {
      const matchType = filterType === 'all' || item.media_type === filterType;
      const matchSearch = item.title.toLowerCase().includes(searchTerm.toLowerCase());
      return matchType && item.hasUserReview && matchSearch;
    });

    const visibleItems = initialFiltered.slice(startIndex, endIndex);
    const visibleIds = new Set(visibleItems.map(item => item.id));

    // Dividimos la carga: lo que ve el usuario va primero, el resto de fondo
    const priorityItems = initialItems.filter(item => visibleIds.has(item.id));
    const backgroundItems = initialItems.filter(item => !visibleIds.has(item.id));
    const orderedFetchList = [...priorityItems, ...backgroundItems];

    console.log(`⚡ [Dashboard] Iniciando carga de TMDB en segundo plano (Prioritarios: ${priorityItems.length}, Background: ${backgroundItems.length})...`);

    // Función auxiliar para obtener datos de un solo elemento (con control de caché)
    const fetchSingleTmdb = async (m) => {
      const type = m.media_type === 'tv' ? 'tv' : 'movie';
      const cached = getCachedTmdb(type, m.api_id);
      
      if (cached) {
        return { id: m.id, data: cached };
      }

      try {
        const res = await fetch(tmdbUrl(`${type}/${m.api_id}?language=es-ES`));
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data = await res.json();
        setCachedTmdb(type, m.api_id, data);
        return { id: m.id, data };
      } catch (e) {
        console.error(`❌ [TMDB] Error para ID API ${m.api_id} ("${m.title}"):`, e.message || e);
        return { id: m.id, data: null };
      }
    };

    // Procesar en chunks de 6 (Respetando el límite máximo de conexiones paralelas del navegador)
    const CHUNK_SIZE = 6;
    let currentItems = [...initialItems];

    for (let i = 0; i < orderedFetchList.length; i += CHUNK_SIZE) {
      if (!isMounted) return;

      const chunk = orderedFetchList.slice(i, i + CHUNK_SIZE);
      const results = await Promise.all(chunk.map(item => fetchSingleTmdb(item)));

      // Actualizar progresivamente los elementos con los datos de TMDB obtenidos
      currentItems = currentItems.map(item => {
        const result = results.find(r => r.id === item.id);
        if (result && result.data) {
          const data = result.data;
          const date = data.release_date || data.first_air_date;
          const year = date ? parseInt(date.substring(0, 4)) : 0;
          const title = data.title || data.name || item.title;
          const genres = data.genres ? data.genres.map(g => g.name) : [];
          const poster_url = item.poster_url || (data.poster_path ? `https://image.tmdb.org/t/p/w500${data.poster_path}` : '');

          return {
            ...item,
            poster_url,
            year,
            title,
            genres,
            tmdbLoaded: true
          };
        }
        return item;
      });

      // Guardar el estado actualizado progresivamente sin interrumpir al usuario
      if (isMounted) {
        setItems([...currentItems]);
      }
    }

    const endTime = performance.now();
    console.log(`🚀 [Dashboard] ¡PROCESO COMPLETADO EN SEGUNDO PLANO!`);
    console.log(`⏱️ [Dashboard] Tiempo total acumulado de procesamiento: ${((endTime - startTime) / 1000).toFixed(2)} segundos.`);
  };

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
        await fetchMediaWithData(true);
      }
    } catch (catchError) {
      console.error("Error crítico en el borrado:", catchError);
      Sentry.captureException(catchError);
      alert("Ocurrió un error inesperado al intentar borrar el elemento.");
    }
  };

  const allGenres = [...new Set(items.flatMap(item => item.genres || []))].sort();

  const filteredAndSortedItems = items
    .filter(item => {
      const matchType = filterType === 'all' || item.media_type === filterType;
      const matchGenre = filterGenre === 'all' || item.genres.includes(filterGenre);
      const matchSearch = item.title.toLowerCase().includes(searchTerm.toLowerCase());
      return matchType && matchGenre && item.hasUserReview && matchSearch;
    })
    .sort((a, b) => {
      if (sortBy === 'rating') return b.avg - a.avg;
      if (sortBy === 'title') return a.title.localeCompare(b.title);
      if (sortBy === 'year_new') return b.year - a.year;
      if (sortBy === 'year_old') return a.year - b.year;
      if (sortBy === 'recent') {
        const dateA = a.firstReview ? new Date(a.firstReview.created_at) : new Date(0);
        const dateB = b.firstReview ? new Date(b.firstReview.created_at) : new Date(0);
        return dateB - dateA;
      }
      return 0;
    });

  const paginatedItems = filteredAndSortedItems.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE);

  // 🧮 CÁLCULO DE PÁGINAS Y NÚMEROS A MOSTRAR (Máximo 5 botones numéricos)
  const totalPages = Math.ceil(filteredAndSortedItems.length / PAGE_SIZE);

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
                {allGenres.map(g => <option key={g} value={g}>{g}</option>)}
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
                <option value="title">Alfabético</option>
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
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 sm:gap-6">
              {paginatedItems.map(m => (
                <div key={m.id} className="group bg-white rounded-2xl shadow-sm hover:shadow-2xl transition-all duration-300 border border-gray-100 cursor-pointer flex flex-col relative overflow-hidden" onClick={() => onViewMovie(m.id)}>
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
                    <p className="text-gray-500 text-xs sm:text-sm mb-1">{m.year > 0 ? m.year : 'Cargando año...'}</p>
                    <p className="text-[10px] text-blue-600 font-bold uppercase tracking-wide mb-3">
                      {m.genres && m.genres.length > 0 ? m.genres.slice(0, 2).join(' • ') : 'Cargando géneros...'}
                    </p>
                    {m.firstReview && <p className="text-xs text-gray-400 italic mb-4 line-clamp-2 border-t pt-3">"{m.firstReview.comment}"</p>}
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
                Mostrando {page * PAGE_SIZE + 1} - {Math.min((page + 1) * PAGE_SIZE, filteredAndSortedItems.length)} de {filteredAndSortedItems.length} películas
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