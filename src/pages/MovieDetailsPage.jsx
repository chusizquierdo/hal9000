import { FilmHero, FilmInfo, ReleaseNotice } from '../components/Film.jsx'
import ReviewEditor from '../components/ReviewEditor.jsx'
import { ArrowLeft, Heart, Star } from 'lucide-react'
import { directory } from '../services/directory.js'
import { ensureCatalogItem, saveWithCatalogMetadata } from '../services/catalogMediaFields.js';
import { scheduleLoad } from '../services/scheduleLoad.js';
import { tmdbUrl, fetchCatalog } from '../services/tmdb.js';
import { useCallback, useEffect, useState, useRef } from 'react';
import { insertReviewOnce } from '../services/reviewWrites.js';
import { supabase } from '../services/supabaseClient.js';
import { useLocation } from 'react-router-dom';

// ✅ Añadimos los nuevos props newReviews y markReviewAsSeen
export default function MovieDetailsPage({ mediaId, onBack, isAdmin, newReviews = [], markReviewAsSeen = () => {} }) {
  const { state } = useLocation();
  const debatePreview = import.meta.env.CATALOG_PREVIEW && state?.fromDebate;
  const [currentUser, setCurrentUser] = useState(null);
  const [movieData, setMovieData] = useState(null);
  const [reviews, setReviews] = useState([]);
  const [userReview, setUserReview] = useState(null);
  const [isEditing, setIsEditing] = useState(false);
  const [savingReview, setSavingReview] = useState(false);
  const submittingReview = useRef(false);
  const [comment, setComment] = useState('');
  const [rating, setRating] = useState(5.0);
  
  const [isInWatchlist, setIsInWatchlist] = useState(false);
  const [watchlistId, setWatchlistId] = useState(null);

  const [director, setDirector] = useState('');
  const [cast, setCast] = useState([]);
  const [watchProviders, setWatchProviders] = useState([]);

  const [currentTmdbId, setCurrentTmdbId] = useState(null);
  const [currentMediaType, setCurrentMediaType] = useState('movie');
  const [supabaseItemId, setSupabaseItemId] = useState(null);
  const [trailerKey, setTrailerKey] = useState('');
  const [recommendations, setRecommendations] = useState([]);

  const renderFormattedComment = (text) => {
    if (!text) return text;

    const renderTokens = (value, level = 0) => {
      if (level >= 3) return value;
      const pattern = /(\[spoiler\]([\s\S]*?)\[\/spoiler\]|\*\*([^*\n]+)\*\*|\*([^*\n]+)\*)/g;
      const nodes = [];
      let cursor = 0;
      for (const match of value.matchAll(pattern)) {
        const index = match.index;
        if (index > cursor) nodes.push(value.slice(cursor, index));
        if (match[2] !== undefined) {
          nodes.push(
            <span key={index} className="spoiler-blur" role="button" tabIndex={0}
              onClick={(event) => event.currentTarget.classList.add('revealed')}
              onKeyDown={(event) => {
                if (event.key === 'Enter' || event.key === ' ') {
                  event.preventDefault();
                  event.currentTarget.classList.add('revealed');
                }
              }}>
              {renderTokens(match[2], level + 1)}
            </span>
          );
        } else if (match[3] !== undefined) {
          nodes.push(<strong key={index}>{match[3]}</strong>);
        } else {
          nodes.push(<em key={index}>{match[4]}</em>);
        }
        cursor = index + match[0].length;
      }
      if (cursor < value.length) nodes.push(value.slice(cursor));
      return nodes;
    };

    return <span className="whitespace-pre-wrap break-words">{renderTokens(String(text))}</span>;
  };

  const formatDate = (dateString) => {
    if (!dateString) return '';
    try {
      const date = new Date(dateString);
      return date.toLocaleString('es-ES', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit'
      });
    } catch {
      return '';
    }
  };

  // --- Resolución del ID Inicial ---
  useEffect(() => {
    let active = true;
    const resolveInitialId = async () => {
      // Determinamos el tipo basándonos en la URL por si no existe en Supabase
      const urlIsTv = window.location.pathname.includes('/tv/');
      const fallbackType = urlIsTv ? 'tv' : 'movie';

      try {
        const { data: item } = await supabase
          .from('media_items')
          .select('api_id, media_type')
          .eq('id', String(mediaId))
          .maybeSingle();
        
        if (!active) return;

        if (item) {
          setCurrentTmdbId(item.api_id);
          setCurrentMediaType(item.media_type === 'tv' ? 'tv' : 'movie');
          setSupabaseItemId(mediaId);
        } else {
          setCurrentTmdbId(mediaId);
          setCurrentMediaType(fallbackType); // Actualizado para evitar bloqueos
          setSupabaseItemId(null);
        }
      } catch (err) {
        console.error("Error resolviendo ID inicial", err);
        if (!active) return;
        setCurrentTmdbId(mediaId);
        setCurrentMediaType(fallbackType); // Actualizado para evitar bloqueos
        setSupabaseItemId(null);
      }
    };
    resolveInitialId();
    return () => {
      active = false;
    };
  }, [mediaId]);

  // --- Carga de datos optimizada en paralelo ---
  const fetchData = useCallback(async (signal) => {
    const type = currentMediaType;
    const tmdbId = currentTmdbId;

    // Wrappers asíncronos para evitar usar .catch() directo sobre los Builders de Supabase
    const getAuthUserSafe = async () => {
      try {
        const { data } = await supabase.auth.getUser();
        return data?.user || null;
      } catch {
        return null;
      }
    };

    const getExistingItemSafe = async () => {
      try {
        const { data } = await supabase
          .from('media_items')
          .select('id')
          .eq('api_id', String(tmdbId))
          .eq('media_type', type)
          .maybeSingle();
        return data || null;
      } catch {
        return null;
      }
    };

    // 1. Cargamos el usuario y la comprobación de existencia en Supabase en paralelo
    const [user, existingItem] = await Promise.all([
      getAuthUserSafe(),
      getExistingItemSafe()
    ]);

    if (signal?.aborted) return;

    setCurrentUser(user);
    const dbItemId = existingItem ? existingItem.id : null;
    setSupabaseItemId(dbItemId);

    // 2. Consulta de detalles de Supabase (Reseñas y Watchlist)
    const fetchSupabaseDetails = async () => {
      if (!dbItemId) {
        if (signal?.aborted) return;
        setReviews([]);
        setUserReview(null);
        setComment('');
        setRating(5.0);
        setIsInWatchlist(false);
        setWatchlistId(null);
        return;
      }

      const getReviewsSafe = async () => {
        try {
          const { data } = await supabase
            .from('reviews')
            .select('*, profiles(username), review_likes(user_id)')
            .eq('media_id', dbItemId);
          const missing = [...new Set(data?.filter(r => !r.profiles && r.user_id).map(r => r.user_id))];
          if (missing.length) {
            const names = new Map();
            for (let i=0; i<missing.length; i+=80) {
              const result = await directory(supabase,'id,username',q=>q.in('id',missing.slice(i,i+80)));
              for (const profile of result.data || []) names.set(profile.id,profile);
            }
            return data.map(r=>({...r, profiles:r.profiles || names.get(r.user_id)}));
          }
          return data || [];
        } catch {
          return [];
        }
      };

      const getWatchlistSafe = async () => {
        if (!user) return null;
        try {
          const { data } = await supabase
            .from('watchlist')
            .select('id')
            .eq('user_id', user.id)
            .eq('media_item_id', dbItemId)
            .maybeSingle();
          return data || null;
        } catch {
          return null;
        }
      };

      const [reviewsData, watchlistData] = await Promise.all([
        getReviewsSafe(),
        getWatchlistSafe()
      ]);

      if (signal?.aborted) return;

      const sortedReviews = [...reviewsData].sort((a, b) => {
        const likesA = a.review_likes?.length || 0;
        const likesB = b.review_likes?.length || 0;
        return likesB - likesA;
      });
      setReviews(sortedReviews);

      const myReview = sortedReviews.find(r => r.user_id === user?.id);
      if (myReview) {
        setUserReview(myReview);
        setComment(myReview.comment);
        setRating(myReview.rating);
      } else {
        setUserReview(null);
        setComment('');
        setRating(5.0);
      }

      if (watchlistData) {
        setIsInWatchlist(true);
        setWatchlistId(watchlistData.id);
      } else {
        setIsInWatchlist(false);
        setWatchlistId(null);
      }
    };

    // Lanzamos la consulta secundaria de Supabase
    const supabasePromise = fetchSupabaseDetails();

    // 3. Auxiliar para fetch con timeout (Evita colgar la interfaz por TMDB)
    const fetchWithTimeout = async (url, timeout = 3000, parentSignal = null) => {
      const controller = new AbortController();
      const id = setTimeout(() => controller.abort(), timeout);
      
      if (parentSignal) {
        if (parentSignal.aborted) {
          controller.abort();
        } else {
          parentSignal.addEventListener('abort', () => controller.abort());
        }
      }

      try {
        const response = await fetchCatalog(debatePreview ? url + '&debate=1' : url, { signal: controller.signal });
        clearTimeout(id);
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        return await response.json();
      } catch (error) {
        clearTimeout(id);
        throw error;
      }
    };

    // 4. Funciones individuales para TMDB
    const fetchMainData = async () => {
      try {
        const tmdbData = await fetchWithTimeout(tmdbUrl(`${type}/${tmdbId}?language=es-ES`), 3500, signal);
        if (signal?.aborted) return null;
        setMovieData(tmdbData);
        return tmdbData;
      } catch (e) {
        if (e.name === 'AbortError') return null;
        console.error("❌ [TMDB] Error o Timeout al cargar info principal", e);
        if (signal?.aborted) return null;
        setMovieData({
          title: "Título no disponible temporalmente",
          overview: "No se pudieron obtener los detalles técnicos de los servidores de TMDB en este momento, pero puedes interactuar con las reseñas.",
          poster_path: null,
          release_date: "",
          first_air_date: ""
        });
        return null;
      }
    };

    const fetchCredits = async (mainTvPromise) => {
      try {
        const creditsData = await fetchWithTimeout(tmdbUrl(`${type}/${tmdbId}/credits?language=es-ES`), 3000, signal);
        if (signal?.aborted) return;
        setCast(creditsData.cast?.slice(0, 12) || []);

        if (type === 'movie') {
          const movieDirector = creditsData.crew?.find(member => member.job === 'Director');
          if (signal?.aborted) return;
          setDirector(movieDirector ? movieDirector.name : 'No disponible');
        } else {
          const mainData = await mainTvPromise;
          if (signal?.aborted) return;
          const tvCreators = mainData?.created_by?.map(c => c.name).join(', ');
          setDirector(tvCreators || 'No disponible');
        }
      } catch (e) {
        if (e.name === 'AbortError') return;
        console.error("❌ [TMDB] Error o Timeout en créditos", e);
        if (signal?.aborted) return;
        setCast([]);
        setDirector('No disponible');
      }
    };

    const fetchProviders = async () => {
      try {
        const providersData = await fetchWithTimeout(tmdbUrl(`${type}/${tmdbId}/watch/providers`), 3000, signal);
        if (signal?.aborted) return;
        setWatchProviders(providersData.results?.ES?.flatrate || []);
      } catch (e) {
        if (e.name === 'AbortError') return;
        console.error("❌ [TMDB] Error o Timeout en proveedores", e);
        if (signal?.aborted) return;
        setWatchProviders([]);
      }
    };

    const fetchTrailers = async () => {
      try {
        let videoData = await fetchWithTimeout(tmdbUrl(`${type}/${tmdbId}/videos?language=es-ES`), 2500, signal);
        if (signal?.aborted) return;
        let trailer = videoData.results?.find(v => v.type === 'Trailer' && v.site === 'YouTube');

        if (!trailer) {
          if (signal?.aborted) return;
          videoData = await fetchWithTimeout(tmdbUrl(`${type}/${tmdbId}/videos`), 2500, signal);
          if (signal?.aborted) return;
          trailer = videoData.results?.find(v => v.type === 'Trailer' && v.site === 'YouTube');
        }
        if (signal?.aborted) return;
        setTrailerKey(trailer ? trailer.key : '');
      } catch (e) {
        if (e.name === 'AbortError') return;
        console.error("❌ [TMDB] Error o Timeout en trailers", e);
        if (signal?.aborted) return;
        setTrailerKey('');
      }
    };

    const fetchRecommendations = async () => {
      try {
        const recData = await fetchWithTimeout(tmdbUrl(`${type}/${tmdbId}/recommendations?language=es-ES`), 3000, signal);
        if (signal?.aborted) return;
        setRecommendations(recData.results?.slice(0, 8) || []);
      } catch (e) {
        if (e.name === 'AbortError') return;
        console.error("❌ [TMDB] Error o Timeout en recomendaciones", e);
        if (signal?.aborted) return;
        setRecommendations([]);
      }
    };

    // Ejecutamos absolutamente todo en paralelo
    const mainPromise = fetchMainData();
    await Promise.all([
      supabasePromise,
      mainPromise,
      fetchCredits(mainPromise),
      fetchProviders(),
      fetchTrailers(),
      fetchRecommendations()
    ]);
  }, [currentTmdbId, currentMediaType, debatePreview]);

  // ✅ NUEVO: Lógica para marcar reseñas como vistas al entrar orgánicamente a la película
  useEffect(() => {
    // Si tenemos reseñas mostrándose, y hay reseñas sin leer pendientes en App.jsx
    if (reviews.length > 0 && newReviews?.length > 0) {
      // Cruzamos los IDs de las reseñas cargadas con las notificaciones no leídas
      const unreadInView = reviews.filter(r => newReviews.some(nr => nr.id === r.id));
      
      // Si hay coincidencia, avisamos a App.jsx para que las marque como leídas
      unreadInView.forEach(unread => {
        markReviewAsSeen(unread.id);
      });
    }
  }, [reviews, newReviews, markReviewAsSeen]);

  const handleToggleLike = async (reviewId, reviewAuthorId, currentLikes) => {
    if (!currentUser) return alert("Debes iniciar sesión para dar me gusta");
    if (currentUser.id === reviewAuthorId) return;

    const hasLiked = currentLikes.some(like => like.user_id === currentUser.id);

    setReviews(prevReviews => prevReviews.map(r => {
      if (r.id === reviewId) {
        const updatedLikes = hasLiked
          ? r.review_likes.filter(l => l.user_id !== currentUser.id)
          : [...(r.review_likes || []), { user_id: currentUser.id }];
        return { ...r, review_likes: updatedLikes };
      }
      return r;
    }));

    if (hasLiked) {
      await supabase.from('review_likes').delete().match({ review_id: reviewId, user_id: currentUser.id });
    } else {
      await supabase.from('review_likes').insert({ review_id: reviewId, user_id: currentUser.id });
    }
  };

  const handleDeleteUserReview = async (reviewId, isAdminAction = false) => {
    const message = isAdminAction 
      ? "⚠️ ACCIÓN DE ADMINISTRADOR:\n\n¿Seguro que quieres eliminar esta reseña de forma permanente?"
      : "¿Seguro que quieres eliminar tu reseña de forma permanente?";

    const confirmed = window.confirm(message);
    if (!confirmed) return;

    const { error } = await supabase
      .from('reviews')
      .delete()
      .eq('id', reviewId);

    if (error) {
      alert("Error al borrar la reseña: " + error.message);
    } else {
      if (!isAdminAction) {
        setIsEditing(false);
      }
      fetchData(); 
    }
  };

  const ensureMediaItemExistsInDb = async () => {
    if (supabaseItemId) return supabaseItemId;

    const title = movieData.title || movieData.name;
    const poster_url = movieData.poster_path ? `https://image.tmdb.org/t/p/w500${movieData.poster_path}` : '';

    const { data, error } = await saveWithCatalogMetadata(
      payload => ensureCatalogItem(supabase, payload),
      { title, media_type: currentMediaType, api_id: String(currentTmdbId), poster_url }, movieData
    );

    if (error) {
      console.error("❌ Error al registrar película en media_items:", error);
      alert("No se pudo vincular la película en la Base de Datos: " + error.message);
      return null;
    }

    if (data) {
      setSupabaseItemId(data.id);
      return data.id;
    }
    return null;
  };

  const handleToggleWatchlist = async () => {
    if (!currentUser) {
      alert("⚠️ Debes iniciar sesión para añadir títulos a tu lista de pendientes.");
      return;
    }

    const dbItemId = await ensureMediaItemExistsInDb();
    if (!dbItemId) return;

    if (isInWatchlist) {
      const { error } = await supabase.from('watchlist').delete().eq('id', watchlistId);
      if (!error) { setIsInWatchlist(false); setWatchlistId(null); }
    } else {
      const { data, error } = await supabase.from('watchlist').insert({ user_id: currentUser.id, media_item_id: dbItemId }).select('id').single();
      if (!error && data) { setIsInWatchlist(true); setWatchlistId(data.id); }
    }
  };

  const handleSaveReview = async () => {
    if (!currentUser) {
      alert("⚠️ Debes iniciar sesión para poder guardar o publicar una reseña.");
      return;
    }

    if (submittingReview.current) return;
    submittingReview.current = true;
    setSavingReview(true);
    try {
      const dbItemId = await ensureMediaItemExistsInDb();
      if (!dbItemId) return;
      if (userReview) {
        const { error } = await supabase
          .from('reviews')
          .update({ 
            comment, 
            rating: parseFloat(rating),
            created_at: new Date().toISOString()
          })
          .eq('id', userReview.id);

        if (error) throw error;
      } else {
        const { error } = await insertReviewOnce(supabase, {
            user_id: currentUser.id, 
            media_id: dbItemId, 
            comment, 
            rating: parseFloat(rating),
            created_at: new Date().toISOString()
          });

        if (error) throw error;
      }

      setIsEditing(false); 
      await fetchData(); // Recargamos para ver los cambios actualizados
    } catch (err) {
      console.error("❌ Error al procesar tu reseña:", err);
      alert("Hubo un fallo al intentar guardar la reseña en Supabase: " + (err.message || err));
    } finally {
      submittingReview.current = false;
      setSavingReview(false);
    }
  };

  useEffect(() => {
    if (currentTmdbId) return scheduleLoad(fetchData);
  }, [currentTmdbId, fetchData]);

  if (!movieData) return <div className="p-8 text-center text-gray-500 font-medium">Cargando ficha…</div>;

  const releaseYear = movieData.release_date 
    ? movieData.release_date.substring(0, 4) 
    : movieData.first_air_date 
      ? movieData.first_air_date.substring(0, 4) 
      : 'N/A';

  const rawReleaseDate = movieData.release_date || movieData.first_air_date;
  const isNotReleasedYet = rawReleaseDate ? new Date(rawReleaseDate) > new Date() : false;

  const type = currentMediaType
  return <div className="detail-page">
    <button className="back-link" onClick={onBack}><ArrowLeft size={18}/>Volver</button>
    <FilmHero {...{movieData,type,releaseYear,handleToggleWatchlist,isInWatchlist,reviews}}
      tmdbId={currentTmdbId} canReview={!!currentUser&&!isNotReleasedYet} hasReview={!!userReview}/>
    <div className="detail-body">
      <FilmInfo key={type+currentTmdbId} {...{movieData,type,director,cast,watchProviders,trailerKey,recommendations}}/>
      <section id="opiniones" tabIndex={-1}>
        <h2>Reseñas de la comunidad</h2>
        <div className="write-review">
          {isNotReleasedYet ? <ReleaseNotice date={rawReleaseDate}/> :
            !currentUser ? <p>Debes iniciar sesión para poder puntuar y escribir una reseña.</p> :
              userReview&&!isEditing ? <><h3>Tu reseña</h3>
              <div>
                <div className="flex items-center gap-3">
                  <p className="score-text font-black text-xl"><Star size={16} className="inline" fill="currentColor"/> {userReview.rating}</p>
                  <span className="text-xs text-gray-400 font-medium">{formatDate(userReview.created_at)}</span>
                </div>
                <div className="italic mt-2 text-gray-700 text-sm sm:text-base">{renderFormattedComment(userReview.comment)}</div>
                <div className="flex items-center gap-4 mt-4">
                  <button onClick={() => setIsEditing(true)} className="text-blue-600 font-bold text-sm underline hover:text-blue-700">Editar mi reseña</button>
                  <button onClick={() => handleDeleteUserReview(userReview.id, false)} className="text-red-600 font-bold text-sm underline hover:text-red-700">Eliminar mi reseña</button>
                </div>
              </div>
              </> :
                <ReviewEditor {...{rating,comment}} onRating={setRating} onText={setComment} onSave={handleSaveReview} busy={savingReview}
                  label={savingReview?'Guardando...':supabaseItemId?'Guardar reseña':'Publicar y registrar título'}/>}
        </div>
        <div className="community-reviews">
        {reviews.filter(r => r.id !== userReview?.id).length > 0 ? (
          reviews.filter(r => r.id !== userReview?.id).map(r => {
            const reviewLikes = r.review_likes || [];
            const hasLiked = currentUser && reviewLikes.some(like => like.user_id === currentUser.id);
            const isOwnReview = currentUser && currentUser.id === r.user_id;

            return (
              <div key={r.id} className="community-review">
                <div className="flex-grow">
                  <div className="flex items-center gap-2 flex-wrap">
                    <p className="font-bold text-gray-900 text-sm">{r.profiles?.username || 'Usuario anónimo'}</p>
                    <span className="text-xs text-gray-400 font-medium">• {formatDate(r.created_at)}</span>
                  </div>
                  <p className="score-text"><Star size={15} className="inline" fill="currentColor"/> {r.rating}</p>
                  <div className="text-gray-600 text-sm mt-1">{renderFormattedComment(r.comment)}</div>

                  <div className="mt-3">
                    <button
                      aria-label={hasLiked?"Quitar me gusta":"Me gusta"} aria-pressed={!!hasLiked}
                      onClick={() => handleToggleLike(r.id, r.user_id, reviewLikes)}
                      disabled={isOwnReview || !currentUser}
                      className={`inline-flex items-center gap-1.5 text-xs font-bold px-2.5 py-1 rounded-full transition-all ${
                        isOwnReview
                          ? 'bg-gray-50 text-gray-400 cursor-not-allowed border border-gray-100'
                          : hasLiked
                            ? 'bg-red-50 text-red-600 border border-red-100 hover:bg-red-100'
                            : 'bg-gray-50 text-gray-600 border border-gray-200 hover:bg-gray-100'
                      }`}
                      title={isOwnReview ? "No puedes darle me gusta a tu propia reseña" : !currentUser ? "Inicia sesión para dar me gusta" : ""}
                    >
                      <Heart size={16} fill={hasLiked?"currentColor":"none"}/>
                      <span>{reviewLikes.length}</span>
                    </button>
                  </div>
                </div>

                {isAdmin && (
                  <button
                    onClick={() => handleDeleteUserReview(r.id, true)}
                    className="text-xs bg-red-50 text-red-600 border border-red-200 px-2.5 py-1 rounded-xl font-bold hover:bg-red-600 hover:text-white transition-all tracking-tight shrink-0 shadow-sm"
                    title="Borrar comentario inapropiado"
                  >
                    Eliminar
                  </button>
                )}
              </div>
            );
          })
        ) : (
          <p className="text-gray-400 text-xs italic font-medium">Aún no hay más reseñas escritas para este título.</p>
        )}
        </div>
      </section>
    </div>
  </div>
}
