import { scheduleLoad } from '../services/scheduleLoad.js';
import { tmdbUrl, fetchCatalog } from '../services/tmdb.js';
import { useCallback, useEffect, useState } from 'react';
import { supabase } from '../services/supabaseClient.js';
import * as Sentry from "@sentry/react"; // IMPORTAMOS SENTRY

export default function Watchlist({ onViewMovie, userId, onBack }) {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);

  const fetchWatchlist = useCallback(async () => {
    setLoading(true);
    try {
      const { data: watchlistData, error: dbError } = await supabase
        .from('watchlist')
        .select(`id, media_item_id, media_items (*)`)
        .eq('user_id', userId);

      if (dbError) throw dbError;

      if (watchlistData) {
        const hydratedItems = await Promise.all(watchlistData.map(async (row) => {
          const m = row.media_items;
          let year = 0;
          let title = m.title;
          let genres = [];

          try {
            const type = m.media_type === 'tv' ? 'tv' : 'movie';
            const res = await fetchCatalog(tmdbUrl(`${type}/${m.api_id}?language=es-ES`));
            
            if (!res.ok) throw new Error(`Fallo al consultar TMDb para el recurso ${type} con ID ${m.api_id}`);
            
            const data = await res.json();
            const date = data.release_date || data.first_air_date;
            year = date ? parseInt(date.substring(0, 4)) : 0;
            title = data.title || data.name;
            genres = data.genres ? data.genres.map(g => g.name) : [];
          } catch (e) { 
            console.error("Error obteniendo datos de TMDB:", e); 
            Sentry.captureException(e); // Capturamos fallos individuales al hidratar datos desde TMDb
          }

          return { watchlistRowId: row.id, ...m, year, title, genres };
        }));
        setItems(hydratedItems);
      }
    } catch (err) {
      console.error("Error al cargar la watchlist de Supabase:", err);
      Sentry.captureException(err); // Capturamos fallos de lectura de la base de datos de la lista de seguimiento
    } finally {
      setLoading(false);
    }
  }, [userId]);

  useEffect(() => {
    return scheduleLoad(fetchWatchlist);
  }, [fetchWatchlist]);

  const removeFromWatchlist = async (e, watchlistRowId) => {
    e.stopPropagation();
    try {
      const { error } = await supabase
        .from('watchlist')
        .delete()
        .eq('id', watchlistRowId);

      if (error) throw error;

      setItems(prev => prev.filter(item => item.watchlistRowId !== watchlistRowId));
    } catch (err) {
      console.error("Error al eliminar elemento de la watchlist:", err);
      Sentry.captureException(err); // Capturamos fallos al intentar borrar películas pendientes
    }
  };

  if (loading) {
    return (
      <div className="text-center py-12">
        <p className="text-gray-500 font-mono animate-pulse">Sincronizando con HAL9000...</p>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 py-4">
      {/* Botón de retorno adaptado para el historial de navegación */}
      {onBack && (
        <div className="mb-4">
          <button 
            onClick={onBack} 
            className="group inline-flex items-center gap-2 bg-white text-gray-600 hover:text-blue-600 px-4 py-2 rounded-xl text-xs font-bold border border-gray-200 shadow-sm hover:shadow transition-all"
          >
            <span className="inline-block transform group-hover:-translate-x-1 transition-transform">←</span> 
            Volver
          </button>
        </div>
      )}

      <div className="mb-8">
        <h1 className="text-3xl font-extrabold text-gray-900 tracking-tight">Películas Pendientes</h1>
        <p className="text-gray-500 text-sm mt-1">Tu lista de seguimiento personal y títulos por reseñar.</p>
      </div>

      {items.length === 0 ? (
        <div className="text-center py-12 bg-white rounded-2xl border border-gray-100 shadow-sm">
          <p className="text-gray-500 font-medium">No tienes ninguna película o serie pendiente.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
          {items.map(m => (
            <div key={m.id} className="group bg-white rounded-2xl shadow-sm hover:shadow-2xl transition-all duration-300 border border-gray-100 cursor-pointer flex flex-col relative" onClick={() => onViewMovie(m.id)}>
              <div className="relative h-64">
                <img src={m.poster_url} alt={m.title} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500 rounded-t-2xl" />
                <div className="absolute top-3 left-3 flex justify-between w-[calc(100%-24px)] items-center">
                  <span className="bg-black/60 backdrop-blur-md text-white text-[10px] font-bold px-3 py-1 rounded-full uppercase">
                    {m.media_type === 'tv' ? 'Serie' : 'Película'}
                  </span>
                  <button 
                    onClick={(e) => removeFromWatchlist(e, m.watchlistRowId)}
                    className="bg-red-600/90 hover:bg-red-700 text-white p-2 rounded-full shadow-md backdrop-blur-sm transition-colors"
                    title="Quitar de pendientes"
                  >
                    ✕
                  </button>
                </div>
              </div>
              <div className="p-5 flex-grow flex flex-col justify-between">
                <div>
                  <h2 className="font-bold text-gray-900 text-lg truncate">{m.title}</h2>
                  <p className="text-gray-500 text-sm mb-1">{m.year > 0 ? m.year : 'N/A'}</p>
                  <p className="text-[10px] text-blue-600 font-bold uppercase tracking-wide">{m.genres?.slice(0, 2).join(' • ')}</p>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}