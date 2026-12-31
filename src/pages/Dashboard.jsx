import { ArrowLeft, LayoutGrid, List, Search, SlidersHorizontal, X } from 'lucide-react'
import { SectionTitle, Button, Pager, EmptyState, Skeleton } from '../components/Interface.jsx'
import ReviewShelf from '../components/ReviewShelf.jsx'
import './feed.css'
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

export default function Dashboard({ userId, onViewMovie, userIdFilter = null, onBack, isAdmin, activeTab }) {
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
    window.scrollTo(0,0);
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

  const totalPages = Math.ceil(totalItems / PAGE_SIZE)
  const [filters,setFilters] = useState(false)
  const [view,setView] = useState(()=>{
    try { return localStorage.getItem('hal9000.feed.view')==='list'?'list':'grid' } catch { return 'grid' }
  })
  function chooseView(value) {
    setView(value)
    try { localStorage.setItem('hal9000.feed.view',value) } catch { /* Private session */ }
  }
  const sortNames = {title:'A–Z',title_desc:'Z–A',rating:'Mejor puntuación',year_new:'Más recientes',year_old:'Más antiguas'}
  const active = [
    filterType!=='all' && (filterType==='movie'?'Películas':'Series'),
    filterGenre!=='all'&&filterGenre, sortNames[sortBy]
  ].filter(Boolean)
  const titles = {feed:userIdFilter?'Mis reseñas':'Últimas reseñas',rankings:'Rankings Globales',
    leaderboard:'Ranking de Críticos',upcoming:'Próximos Estrenos',news:'Noticias de Cine',suggestions:'Sugerencias para ti',trailers:'Próximos Tráilers'}
  const clear = <button className="clear-filters" onClick={()=>{
    setSearchTerm(''); setFilterGenre('all'); setFilterType('all'); setSortBy('recent'); setPage(0)
  }}><X size={15}/>Limpiar filtros</button>
  return <div className="dashboard">
    {userIdFilter&&onBack&&<button className="back-link" onClick={onBack}><ArrowLeft size={18}/>Volver atrás</button>}
    <SectionTitle actions={isFeed&&<div className="view-switch" role="group" aria-label="Vista de las reseñas">
      <button aria-pressed={view==='grid'} aria-label="Vista de cuadrícula" onClick={()=>chooseView('grid')}><LayoutGrid/></button>
      <button aria-pressed={view==='list'} aria-label="Vista de lista" onClick={()=>chooseView('list')}><List/></button>
    </div>}>{titles[activeTab]}</SectionTitle>
    {isFeed ? <>
      <div className="shelf-tools">
        <label className="shelf-search"><Search size={19}/>
          <input type="search" placeholder="Buscar título..." aria-label="Buscar título" value={searchTerm}
            onChange={e=>{setSearchTerm(e.target.value); setPage(0)}}/>
        </label>
        <Button variant="secondary" aria-expanded={filters} aria-controls="feed-filters" onClick={()=>setFilters(!filters)}>
          <SlidersHorizontal size={17}/>Filtros{active.length>0&&' · '+active.length}
        </Button>
      </div>
      <div className="filter-fields" id="feed-filters" hidden={!filters}>
        <label>Tipo<select className="hal-input" value={filterType}
        onChange={(e) => {setFilterType(e.target.value); setPage(0);}}
        >
        <option value="all">Todo el contenido</option>
        <option value="movie">Películas</option>
        <option value="tv">Series</option>
        </select></label>
        <label>Género<select className="hal-input" value={filterGenre}
        onChange={(e) => {setFilterGenre(e.target.value); setPage(0);}}
        >
        <option value="all">Todos los géneros</option>
        {feedGenres.map(g => <option key={g} value={g}>{g}</option>)}
        </select></label>
        <label>Ordenar por<select className="hal-input" value={sortBy}
        onChange={(e) => {setSortBy(e.target.value); setPage(0);}}
        >
        <option value="recent">Última reseña</option>
        <option value="year_new">Año (Más reciente)</option>
        <option value="year_old">Año (Más antiguo)</option>
        <option value="rating">Mejor puntuación</option>
        <option value="title">Alfabético (A–Z)</option>
        <option value="title_desc">Alfabético (Z–A)</option>
        </select></label>
      </div>
      {(!!active.length||searchTerm)&&<div className="active-filters">{active.map(label=><span key={label}>{label}</span>)}{clear}</div>}
      {loading?<Skeleton>{needsMetadata&&!userIdFilter?'Preparando filtros del catálogo…':'Cargando reseñas…'}</Skeleton>
        :current?.error?<EmptyState error action={<Button onClick={()=>setRevision(value=>value+1)}>Reintentar</Button>}>No se pudieron cargar las reseñas.</EmptyState>
        :!totalItems?<EmptyState>No hay títulos que coincidan.</EmptyState>
        :<ReviewShelf items={paginatedItems} {...{userId,view,isAdmin,onViewMovie}} personal={!!userIdFilter} onDelete={handleDeleteMediaItem}/>}
      {totalPages>1&&<>
        <Pager page={page+1} total={totalPages} onChange={n=>setPage(n-1)}/>
        <p className="page-status">Mostrando {page*PAGE_SIZE+1} - {Math.min((page+1)*PAGE_SIZE,totalItems)} de {totalItems} títulos</p>
      </>}
    </> : activeTab === 'rankings' ? (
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
}
