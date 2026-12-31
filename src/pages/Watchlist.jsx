import { ArrowLeft, BookmarkMinus } from 'lucide-react'
import { CatalogCard, EmptyState, SectionTitle, Skeleton } from '../components/Interface.jsx'
import { scheduleLoad } from '../services/scheduleLoad.js';
import { tmdbUrl, fetchCatalog } from '../services/tmdb.js';
import { useCallback, useEffect, useState } from 'react';
import { supabase } from '../services/supabaseClient.js';
import * as Sentry from "@sentry/react"; // IMPORTAMOS SENTRY

export default function Watchlist({ onViewMovie, userId, onBack }) {
  const [items, setItems] = useState([]);
  const [failed,setFailed] = useState(false)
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
      setFailed(true)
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


  if (loading) return <Skeleton>Sincronizando con HAL9000...</Skeleton>
  return <section>
    {onBack && <button className="back-link" onClick={onBack}><ArrowLeft size={18}/>Volver</button>}
    <SectionTitle>Películas Pendientes</SectionTitle>
    {failed ? <EmptyState error>No se pudieron cargar tus pendientes.</EmptyState>
      : !items.length ? <EmptyState>No tienes ninguna película o serie pendiente.</EmptyState>
      : <div className="cinema-grid">
        {items.map(m=><CatalogCard key={m.id} title={m.title} poster={m.poster_url} onOpen={()=>onViewMovie(m.id)}
          detail={[m.media_type==='tv'?'Serie':'Película',m.year,m.genres?.slice(0,2).join(', ')].filter(Boolean).join(' · ')}>
          <button className="save-title" onClick={e=>removeFromWatchlist(e,m.watchlistRowId)}
            title="Quitar de pendientes" aria-label={'Quitar de pendientes · '+m.title}><BookmarkMinus/></button>
        </CatalogCard>)}
      </div>}
  </section>
}
