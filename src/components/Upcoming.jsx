import { Button, CatalogCard, EmptyState, Skeleton } from './Interface.jsx'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { tmdbUrl, fetchCatalog } from '../services/tmdb';
import { useEffect, useState } from 'react';
import * as Sentry from "@sentry/react"; // IMPORTAMOS SENTRY

export default function Upcoming({ onViewMovie }) {
  const [upcoming, setUpcoming] = useState([]);
  const [loading, setLoading] = useState(true);
  const [periodOffset, setPeriodOffset] = useState(0); // 0 = Próximos 2 meses, 1 = Siguientes 2 meses, etc.

  // Lógica inteligente: extraer los meses presentes en los resultados
  const getPeriodLabel = () => {
    if (upcoming.length === 0) {
      const today = new Date();
      const startDate = new Date(today.getFullYear(), today.getMonth() + (periodOffset * 2), 1);
      const endDate = new Date(startDate.getFullYear(), startDate.getMonth() + 1, 1);
      
      const format = (d) => d.toLocaleDateString('es-ES', { month: 'long' });
      return `${format(startDate).charAt(0).toUpperCase() + format(startDate).slice(1)} - ${format(endDate).charAt(0).toUpperCase() + format(endDate).slice(1)}`;
    }

    const uniqueMonths = Array.from(new Set(upcoming.map(m => {
      const [y, mo, d] = m.release_date.split('-').map(Number);
      return new Date(y, mo - 1, d).toLocaleDateString('es-ES', { month: 'long' });
    })));

    const capitalizedMonths = uniqueMonths.map(m => m.charAt(0).toUpperCase() + m.slice(1));
    return capitalizedMonths.length > 1 
      ? `${capitalizedMonths[0]} - ${capitalizedMonths[capitalizedMonths.length - 1]}`
      : capitalizedMonths[0];
  };

  useEffect(() => {
    const fetchUpcoming = async () => {
      setLoading(true);
      try {
        const today = new Date();
        today.setHours(0, 0, 0, 0); 
        
        const startDate = new Date(today.getFullYear(), today.getMonth() + (periodOffset * 2), 1);
        const endDate = new Date(startDate.getFullYear(), startDate.getMonth() + 2, 0);

        const formatYYYYMMDD = (dateObj) => {
          const y = dateObj.getFullYear();
          const m = String(dateObj.getMonth() + 1).padStart(2, '0');
          const d = String(dateObj.getDate()).padStart(2, '0');
          return `${y}-${m}-${d}`;
        };

        const startStr = periodOffset === 0 ? formatYYYYMMDD(today) : formatYYYYMMDD(startDate);
        const endStr = formatYYYYMMDD(endDate);

        let allResults = [];
        
        for (let i = 1; i <= 4; i++) {
          const url = tmdbUrl(`discover/movie?language=es-ES&region=ES&sort_by=release_date.asc&release_date.gte=${startStr}&release_date.lte=${endStr}&page=${i}&with_release_type=3|2`);
          const res = await fetchCatalog(url);
          if (!res.ok) throw new Error(`Error en la respuesta de discover de estrenos, página ${i}.`);
          
          const data = await res.json();
          
          if (data.results && data.results.length > 0) {
            allResults = [...allResults, ...data.results];
          } else {
            break; 
          }
          if (data.page >= data.total_pages) break;
        }
        
        const validResults = allResults.filter(m => {
          if (!m.release_date) return false;
          
          const [year, month, day] = m.release_date.split('-').map(Number);
          const movieDate = new Date(year, month - 1, day);
          
          const minAllowedDate = periodOffset === 0 ? today : startDate;
          
          return movieDate >= minAllowedDate;
        });
        
        const uniqueUpcoming = Array.from(new Map(validResults.map(m => [m.id, m])).values());
        const sorted = uniqueUpcoming.sort((a, b) => new Date(a.release_date) - new Date(b.release_date));
        setUpcoming(sorted);
      } catch (e) { 
        console.error("Error al cargar estrenos:", e); 
        Sentry.captureException(e); // Capturamos fallos de red o parseo en el feed iterativo de próximos estrenos
      } finally {
        setLoading(false);
      }
    };

    fetchUpcoming();
  }, [periodOffset]);


  function periodControls(bottom=false) {
    const change = offset => {
      setPeriodOffset(value=>Math.max(0,value+offset))
      if (bottom) window.scrollTo(0,0)
    }
    return <div className="release-picker">
      <Button variant="secondary" onClick={()=>change(-1)} disabled={periodOffset===0||loading}>
        <ChevronLeft size={17}/>Anterior
      </Button>
      <span>{getPeriodLabel()}</span>
      <Button variant="secondary" disabled={loading} onClick={()=>change(1)}>
        Siguientes<ChevronRight size={17}/>
      </Button>
    </div>
  }
  return <section>
    {periodControls()}
    {loading ? <Skeleton>Cargando estrenos del periodo seleccionado...</Skeleton>
      : !upcoming.length ? <EmptyState>No se han encontrado estrenos programados para este rango de meses.</EmptyState>
      : <div className="space-y-12">
        {Object.entries(
            upcoming.reduce((acc, m) => {
              if (!m.release_date) return acc;
              const [year, month, day] = m.release_date.split('-').map(Number);
              const date = new Date(year, month - 1, day);
              const monthYear = date.toLocaleDateString('es-ES', { month: 'long', year: 'numeric' });
              const capitalized = monthYear.charAt(0).toUpperCase() + monthYear.slice(1);
              if (!acc[capitalized]) acc[capitalized] = [];
              acc[capitalized].push(m);
              return acc;
            }, {})
          ).map(([month, movies]) => (
            <div key={month}>

              <h2 className="text-xl font-bold mb-5">{month}</h2>
              <div className="cinema-grid">
                {movies.map(m => <CatalogCard key={m.id} title={m.title} onOpen={()=>onViewMovie?.(m.id)}
                  poster={m.poster_path && 'https://image.tmdb.org/t/p/w500'+m.poster_path}
                  detail={new Date(m.release_date+'T12:00:00').toLocaleDateString('es-ES',{weekday:'long',day:'numeric',month:'long'})}/>)}
              </div>
            </div>
          ))}
          {periodControls(true)}
        </div>}
  </section>
}
