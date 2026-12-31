import { Search } from 'lucide-react'
import { Button, Poster } from './Interface.jsx'
import { tmdbUrl, fetchCatalog } from '../services/tmdb';
import { useState } from 'react';

export default function MediaSearch({ onSelect }) {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(false);
  const [searched, setSearched] = useState(false);
  const [error, setError] = useState('');


  const searchMedia = async (e) => {
    e.preventDefault();
    if (!query.trim()) return;

    setLoading(true);
    setSearched(true);
    setError('');
    setResults([]);
    try {
      // 1. Usamos 'multi' para buscar películas y series
      const res = await fetchCatalog(
        tmdbUrl(`search/multi?query=${encodeURIComponent(query)}&language=es-ES`)
      );
      if (!res.ok) throw new Error('TMDB HTTP ' + res.status);
      const data = await res.json();
      
      // 2. Filtramos para excluir personas y solo mostrar 'movie' o 'tv'
      const filtered = (data.results || []).filter(item => item.media_type === 'movie' || item.media_type === 'tv');
      setResults(filtered);
    } catch (error) {
      console.error("Error buscando en TMDB:", error);
      setError("No se pudo realizar la búsqueda. Inténtalo de nuevo.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="w-full">
      <form onSubmit={searchMedia} className="media-search">
        <input 
          type="search" enterKeyHint="search" aria-label="Busca películas o series" className="hal-input"
          placeholder="Busca películas o series..."
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        <Button type="submit" disabled={loading}>
          <Search size={17}/><span>{loading ? 'Buscando...' : 'Buscar'}</span>
        </Button>
      </form>

      <div aria-live="polite" className="media-results">
        {results.length === 0 && !loading && <p className="text-gray-400 text-sm italic">{error || (searched ? 'No se encontraron películas ni series.' : 'Escribe algo para empezar a buscar...')}</p>}
        {results.map((item) => {
          // 3. Normalizamos datos (título/nombre y fecha)
          const title = item.title || item.name;
          const date = item.release_date || item.first_air_date;
          
          return (
            <button 
              key={`${item.media_type}-${item.id}`}
              onClick={() => onSelect({ 
                id: item.id, 
                title: title, 
                poster_path: item.poster_path, 
                media_type: item.media_type // Enviamos el tipo para que CreateReview lo guarde
              })}
            >
              <div className="w-12 shrink-0 rounded"><Poster src={item.poster_path && 'https://image.tmdb.org/t/p/w92'+item.poster_path}/></div>
              <div className="flex flex-col">
                <span className="font-bold text-sm">{title}</span>
                <span className="text-xs text-gray-500">
                  {item.media_type === 'tv' ? 'Serie' : 'Película'} • {date?.split('-')[0] || 'N/A'}
                </span>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
