import { Check, RotateCcw, Search } from 'lucide-react'
import { Button, CatalogCard, EmptyState, Pager, Skeleton } from './Interface.jsx'
import { scheduleLoad } from '../services/scheduleLoad.js';
import { tmdbUrl, fetchCatalog } from '../services/tmdb';
import { useCallback, useEffect, useState } from 'react';
import * as Sentry from "@sentry/react";

import netflixLogo from '../assets/netflix.jpg';
import disneyLogo from '../assets/disney.svg';
import primeLogo from '../assets/prime.jpg';
import hboLogo from '../assets/hbo.png';
import skyLogo from '../assets/sky.png';
import filminLogo from '../assets/filmin.jpg';
import appleLogo from '../assets/apple.jpg';

const PROVIDERS = [
  { id: 8, name: "Netflix", img: netflixLogo },
  { id: 337, name: "Disney+", img: disneyLogo },
  { id: 119, name: "Prime Video", img: primeLogo },
  { id: 1899, name: "HBO Max", img: hboLogo },
  { id: 1773, name: "SkyShowtime", img: skyLogo },
  { id: 63, name: "Filmin", img: filminLogo },
  { id: 350, name: "Apple TV+", img: appleLogo },
];

const GENRES = [
  { id: 28, name: "Acción" }, { id: 12, name: "Aventura" }, { id: 16, name: "Animación" },
  { id: 35, name: "Comedia" }, { id: 80, name: "Crimen" }, { id: 99, name: "Documental" },
  { id: 18, name: "Drama" }, { id: 10751, name: "Familia" }, { id: 14, name: "Fantasía" },
  { id: 36, name: "Historia" }, { id: 27, name: "Terror" }, { id: 10402, name: "Música" },
  { id: 9648, name: "Misterio" }, { id: 10749, name: "Romance" }, { id: 878, name: "Ciencia ficción" },
  { id: 10770, name: "Película de TV" }, { id: 53, name: "Suspense" }, { id: 10752, name: "Bélica" },
  { id: 37, name: "Western" }
];

const initialFilters = { genre:'', year:'', personId:'', personQuery:'', providers:[], minRating:'6' }

export default function SuggestionsPage({ onViewMovie }) {
  const [movies, setMovies] = useState([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  
  const [totalPages, setTotalPages] = useState(1);
  const [totalResults, setTotalResults] = useState(0);

  const [filters, setFilters] = useState(initialFilters);
  const [failed,setFailed] = useState(false)
  const [personMessage,setPersonMessage] = useState('')
  const [attempt,retry] = useState(0)

  // ✅ AUTO-SCROLL TOP: Se activa cada vez que cambia la página
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, [page]);

  const updateFilter = (newFilters) => {
    setFilters(newFilters);
    setPage(1); 
  };

  const fetchMovies = useCallback(async (signal) => {
    setLoading(true);
    setFailed(false)
    const today = new Date().toISOString().split('T')[0];
    
    let url = tmdbUrl(`discover/movie?language=es-ES&sort_by=popularity.desc&vote_count.gte=50&primary_release_date.lte=${today}&watch_region=ES&with_watch_monetization_types=flatrate|rent|buy|free|ads&page=${page}`);
    
    url += `&vote_average.gte=${filters.minRating || 6}`;

    if (filters.genre) url += `&with_genres=${filters.genre}`;
    if (filters.year) url += `&primary_release_year=${filters.year}`;
    if (filters.personId) url += `&with_people=${filters.personId}`;
    if (filters.providers.length > 0) url += `&with_watch_providers=${filters.providers.join('|')}`;

    try {
      const res = await fetchCatalog(url, { signal });
      if (!res.ok) throw new Error('No se pudo consultar el catálogo')
      const data = await res.json();
      if (signal.aborted) return
      
      setTotalPages(data.total_pages || 1);
      setTotalResults(data.total_results || 0);

      const filteredResults = (data.results || []).filter(m => (m.release_date || '9999-12-31') <= today);
      setMovies(filteredResults.sort(() => Math.random() - 0.5));
    } catch (err) {
      if (!signal.aborted) { setFailed(true); Sentry.captureException(err) }
    } finally {
      if (!signal.aborted) setLoading(false);
    }
  }, [page, filters.genre, filters.year, filters.personId, filters.providers, filters.minRating]);

  useEffect(() => { 
    return scheduleLoad(fetchMovies);
  }, [fetchMovies,attempt]);


  const handlePersonSearch = async event => {
    event.preventDefault()
    const name=filters.personQuery.trim()
    if(!name) return updateFilter({...filters,personId:''})
    try {
      const res = await fetchCatalog(tmdbUrl('search/person?query='+encodeURIComponent(name)))
      if(!res.ok) throw new Error('Error al buscar a la persona')
      const person=(await res.json()).results?.[0]
      if (!person) return setPersonMessage('No encontramos ese nombre.')
      setFilters(current => current.personQuery.trim()===name ? {...current,personId:person.id} : current)
      setPage(1)
      setPersonMessage('')
    } catch (err) {
      setPersonMessage('No se pudo buscar ese nombre.')
      Sentry.captureException(err)
    }
  }

  return <section>
    <div className="discover">
      <fieldset><legend>Mis plataformas</legend>
        <div className="discover-providers">{PROVIDERS.map(({id,name,img})=>{
          const active=filters.providers.includes(id)
          return <button key={id} aria-pressed={active} onClick={()=>updateFilter({...filters,
            providers:active ? filters.providers.filter(v=>v!==id) : [...filters.providers,id]})}>
            <img src={img} alt=""/>{name}{active && <Check size={16}/>}
          </button>
        })}</div>
      </fieldset>
      <div className="discover-fields">
        <label>Género<select className="hal-input" value={filters.genre} onChange={e=>updateFilter({...filters,genre:e.target.value})}>
          <option value="">Todos los géneros</option>
          {GENRES.map(g=><option key={g.id} value={g.id}>{g.name}</option>)}
        </select></label>
        <label>Año<input className="hal-input" type="number" placeholder="Todos" value={filters.year}
          onChange={e=>updateFilter({...filters,year:e.target.value})}/></label>
        <label>Nota mínima<input className="hal-input" type="number" step="0.1" min="0" max="10" value={filters.minRating}
          onChange={e=>updateFilter({...filters,minRating:e.target.value})}/></label>
        <form onSubmit={handlePersonSearch}>
          <label>Actor o director<input className="hal-input" type="search" placeholder="Nombre o apellido"
            value={filters.personQuery} onChange={e=>{
              setPersonMessage('')
              setFilters({...filters,personQuery:e.target.value,personId:''})
              if(filters.personId) setPage(1)
            }}/></label>
          <Button type="submit" variant="secondary" aria-label="Buscar persona"><Search size={19}/></Button>
        </form>
        <Button variant="secondary" onClick={()=>{updateFilter(initialFilters);setPersonMessage('')}}>
          <RotateCcw size={16}/>Limpiar filtros
        </Button>
      </div>
      {personMessage && <p role="status">{personMessage}</p>}
    </div>
    {loading ? <Skeleton>Buscando recomendaciones...</Skeleton> : failed
      ? <EmptyState error action={<Button onClick={()=>retry(n=>n+1)}>Reintentar</Button>}>No pudimos cargar las recomendaciones.</EmptyState>
      : <>
        {movies.length ? <>
          <p role="status" className="catalog-detail">{totalResults.toLocaleString('es-ES')} películas encontradas</p>
          <div className="cinema-grid">{movies.map(m=>
            <CatalogCard key={m.id} title={m.title} poster={m.poster_path && 'https://image.tmdb.org/t/p/w500'+m.poster_path}
              detail={m.release_date?.slice(0,4)} score={m.vote_average} onOpen={()=>onViewMovie(m.id)}/>)}</div>
        </> : <EmptyState>No hay películas con estos filtros.</EmptyState>}
        <Pager page={page} total={Math.min(500,totalPages)} onChange={setPage}/>
      </>}
  </section>
}
