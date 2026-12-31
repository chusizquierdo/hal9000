import { FilmHero, FilmInfo, ReleaseNotice } from '../components/Film.jsx'
import ReviewEditor from '../components/ReviewEditor.jsx'
import { ArrowLeft } from 'lucide-react'
import { ensureCatalogItem, saveWithCatalogMetadata } from '../services/catalogMediaFields.js';
import { scheduleLoad } from '../services/scheduleLoad.js';
import { tmdbUrl, fetchCatalog } from '../services/tmdb.js';
import { useCallback, useState, useEffect, useRef } from 'react';
import { insertReviewOnce } from '../services/reviewWrites.js';
import { supabase } from '../services/supabaseClient.js';
import * as Sentry from "@sentry/react";
import MediaSearch from '../components/MediaSearch';

export default function CreateReviewPage({ userId, onReviewCreated }) {
  const [selectedMedia, setSelectedMedia] = useState(null);
  const [comment, setComment] = useState('');
  const [rating, setRating] = useState(5.0); 
  const [loading, setLoading] = useState(false);
  const submitting = useRef(false);
  const [isInWatchlist, setIsInWatchlist] = useState(false);
  const [watchlistId, setWatchlistId] = useState(null);
  const [watchlistLoading, setWatchlistLoading] = useState(false);

  // --- Estados de información extendida del diseño premium ---
  const [movieData, setMovieData] = useState(null);
  const [director, setDirector] = useState('');
  const [cast, setCast] = useState([]);
  const [watchProviders, setWatchProviders] = useState([]);
  const [trailerKey, setTrailerKey] = useState('');
  const [recommendations, setRecommendations] = useState([]);
  const [detailsLoading, setDetailsLoading] = useState(false);
  
  // Instanciamos el hook de navegación para cambiar las URLs

  const [draftStatus, setDraftStatus] = useState('');
  const draftKey = media => userId && media?.id
    ? `hal9000.draft.${userId}.${media.media_type || 'movie'}.${media.id}` : null;

  function selectMedia(media) {
    setDetailsLoading(true);
    setSelectedMedia(media);
    setComment('');
    setRating(5);
    setDraftStatus('');
    const key = draftKey(media);
    if (!key) return;
    try {
      const draft = JSON.parse(localStorage.getItem(key));
      if (typeof draft?.comment === 'string' && Number.isFinite(draft.rating)
          && draft.rating >= 0.5 && draft.rating <= 10) {
        setComment(draft.comment);
        setRating(draft.rating);
        setDraftStatus('Borrador recuperado de este dispositivo');
      }
    } catch {
      setDraftStatus('No se pudo leer el borrador local');
    }
  }

  function storeDraft(text, score) {
    const key = draftKey(selectedMedia);
    if (!key) return;
    try {
      if (!text && score === 5) {
        localStorage.removeItem(key);
        setDraftStatus('');
      } else {
        localStorage.setItem(key, JSON.stringify({comment:text, rating:score, savedAt:Date.now()}));
        setDraftStatus('Borrador guardado en este dispositivo hasta cerrar sesión o durante 7 días');
      }
    } catch {
      setDraftStatus('No se pudo guardar el cambio en este dispositivo');
    }
  }

  function editComment(text) {
    setComment(text);
    storeDraft(text, rating);
  }

  function editRating(score) {
    setRating(score);
    storeDraft(comment, score);
  }

  // --- Consulta de datos en TMDb ---
  const fetchMediaDetails = useCallback(async () => {

    const type = selectedMedia.media_type || 'movie';
    const tmdbId = selectedMedia.id;

    try {
      const res = await fetchCatalog(tmdbUrl(`${type}/${tmdbId}?language=es-ES`));
      const tmdbData = await res.json();
      setMovieData(tmdbData);

      const creditsRes = await fetchCatalog(tmdbUrl(`${type}/${tmdbId}/credits?language=es-ES`));
      const creditsData = await creditsRes.json();
      setCast(creditsData.cast?.slice(0, 12) || []);

      if (type === 'movie') {
        const movieDirector = creditsData.crew?.find(member => member.job === 'Director');
        setDirector(movieDirector ? movieDirector.name : 'No disponible');
      } else {
        const tvCreators = tmdbData.created_by?.map(c => c.name).join(', ');
        setDirector(tvCreators || 'No disponible');
      }
    } catch (e) { 
      console.error("❌ Error al obtener créditos o detalles principales:", e); 
      Sentry.captureException(e); 
    }

    try {
      const providersRes = await fetchCatalog(tmdbUrl(`${type}/${tmdbId}/watch/providers`));
      const providersData = await providersRes.json();
      setWatchProviders(providersData.results?.ES?.flatrate || []);
    } catch (e) { 
      console.error("❌ Error al obtener proveedores de streaming:", e); 
      Sentry.captureException(e); 
    }

    try {
      let videoRes = await fetchCatalog(tmdbUrl(`${type}/${tmdbId}/videos?language=es-ES`));
      let videoData = await videoRes.json();
      let trailer = videoData.results?.find(v => v.type === 'Trailer' && v.site === 'YouTube');

      if (!trailer) {
        videoRes = await fetchCatalog(tmdbUrl(`${type}/${tmdbId}/videos`));
        videoData = await videoRes.json();
        trailer = videoData.results?.find(v => v.type === 'Trailer' && v.site === 'YouTube');
      }
      setTrailerKey(trailer ? trailer.key : '');
    } catch (e) { 
      console.error("❌ Error al obtener el trailer oficial:", e);
      setTrailerKey(''); 
      Sentry.captureException(e); 
    }

    try {
      const recRes = await fetchCatalog(tmdbUrl(`${type}/${tmdbId}/recommendations?language=es-ES`));
      const recData = await recRes.json();
      setRecommendations(recData.results?.slice(0, 8) || []);
    } catch (e) { 
      console.error("❌ Error al obtener recommendations:", e);
      setRecommendations([]); 
      Sentry.captureException(e); 
    }

    setDetailsLoading(false);
  }, [selectedMedia]);

  const checkWatchlist = useCallback(async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      const { data: existingItem } = await supabase
        .from('media_items')
        .select('id')
        .eq('api_id', String(selectedMedia.id))
        .maybeSingle();

      if (existingItem) {
        const { data } = await supabase
          .from('watchlist')
          .select('id')
          .eq('user_id', user.id)
          .eq('media_item_id', existingItem.id)
          .maybeSingle();
        
        if (data) { 
          setIsInWatchlist(true); 
          setWatchlistId(data.id); 
          return;
        }
      }
      setIsInWatchlist(false);
      setWatchlistId(null);
    } catch (err) {
      console.error("⚠️ Error silencioso al verificar la watchlist:", err);
      Sentry.captureException(err); 
    }
  }, [selectedMedia]);

  useEffect(() => {
    if (!selectedMedia) return;
    return scheduleLoad(() => {
      checkWatchlist();
      fetchMediaDetails();
    });
  }, [selectedMedia, checkWatchlist, fetchMediaDetails]);

  const clearMedia = () => {
    setSelectedMedia(null);
    setMovieData(null);
    setCast([]);
    setDirector('');
    setWatchProviders([]);
    setTrailerKey('');
    setRecommendations([]);
    setIsInWatchlist(false);
    setWatchlistId(null);
  };

  const handleToggleWatchlist = async () => {
    setWatchlistLoading(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) { setWatchlistLoading(false); return; }

      if (isInWatchlist) {
        await supabase.from('watchlist').delete().eq('id', watchlistId);
        setIsInWatchlist(false);
        setWatchlistId(null);
      } else {
        const payloadMedia = { 
          api_id: String(selectedMedia.id), 
          title: selectedMedia.title || selectedMedia.name, 
          media_type: selectedMedia.media_type || 'movie',
          poster_url: selectedMedia.poster_path ? `https://image.tmdb.org/t/p/w500${selectedMedia.poster_path}` : null
        };
        
        const { data: m, error: upsertErr } = await saveWithCatalogMetadata(
          payload => ensureCatalogItem(supabase, payload),
          payloadMedia, movieData, selectedMedia
        );
        
        if (upsertErr) throw upsertErr;

        const { data, error: insertErr } = await supabase.from('watchlist').insert({ user_id: user.id, media_item_id: m.id }).select('id').single();
        if (insertErr) throw insertErr;

        setIsInWatchlist(true); 
        setWatchlistId(data.id);
      }
    } catch (error) {
      console.error("❌ Fallo crítico en handleToggleWatchlist:", error);
      Sentry.captureException(error); 
      alert("Error al actualizar la lista de pendientes. Revisa la consola.");
    } finally {
      setWatchlistLoading(false);
    }
  };

  // --- FLUJO DE ENVÍO CON MÁXIMO DIAGNÓSTICO ---
  const handleSubmitReview = async (e) => {
    e.preventDefault();
    if (!selectedMedia || submitting.current) return;
    submitting.current = true;
    setLoading(true);
    
    try {
      const { data: { user }, error: userError } = await supabase.auth.getUser();
      if (userError) {
        console.error("❌ Error de Supabase Auth al obtener el usuario:", userError);
        throw userError;
      }
      if (!user) { 
        setLoading(false); 
        return alert("Debes iniciar sesión."); 
      }

      const apiIdString = selectedMedia.id ? String(selectedMedia.id) : null;
      const finalTitle = selectedMedia.title || selectedMedia.name || movieData?.title || movieData?.name || "Título Desconocido";
      const finalMediaType = selectedMedia.media_type || movieData?.media_type || 'movie';
      const posterPath = selectedMedia.poster_path || movieData?.poster_path;
      const finalPosterUrl = posterPath ? `https://image.tmdb.org/t/p/w500${posterPath}` : null;

      const mediaPayload = { 
          api_id: apiIdString, 
          title: finalTitle, 
          media_type: finalMediaType,
          poster_url: finalPosterUrl
      };
      
      if (!mediaPayload.api_id) {
        const idError = new Error("ERROR CRÍTICO FRONTEND: 'api_id' es null o undefined antes de enviar.");
        console.error("❌", idError.message);
        Sentry.captureException(idError);
        alert("El ID de la película no es válido. Comprueba la consola.");
        setLoading(false);
        return;
      }

      const { data: media, error: mediaError } = await saveWithCatalogMetadata(
        payload => ensureCatalogItem(supabase, payload),
        mediaPayload, movieData, selectedMedia
      );

      if (mediaError) {
        console.error("❌ ERROR RETORNADO POR SUPABASE EN 'media_items':");
        console.dir(mediaError);
        throw mediaError;
      }

      if (!media) {
        const noMediaError = new Error("Supabase no devolvió ningún registro de película tras el upsert.");
        console.error("❌", noMediaError.message);
        throw noMediaError;
      }

      const { data: existing, error: searchError } = await supabase
        .from('reviews')
        .select('id')
        .eq('user_id', user.id)
        .eq('media_id', media.id)
        .maybeSingle();

      if (searchError) {
        console.error("❌ Error al consultar reseñas preexistentes:", searchError);
        throw searchError;
      }

      const parsedRating = parseFloat(rating);

      if (existing) {
          if (window.confirm("¿Sustituir tu reseña anterior existente para este título?")) {
            const { error: updateError } = await supabase
              .from('reviews')
              .update({ 
                comment, 
                rating: parsedRating,
                created_at: new Date().toISOString() 
              })
              .eq('id', existing.id);
            
            if (updateError) {
              console.error("❌ Error al actualizar la reseña existente:", updateError);
              throw updateError;
            }
          } else { 
            setLoading(false); 
            return; 
          }
      } else {
          const { error: insertError } = await insertReviewOnce(supabase, {
              user_id: user.id, 
              media_id: media.id, 
              comment, 
              rating: parsedRating,
              created_at: new Date().toISOString() 
            });
          
          if (insertError) {
            console.error("❌ Error al insertar la nueva reseña:", insertError);
            throw insertError;
          }
      }
      
      storeDraft('', 5);
      onReviewCreated();
      
    } catch (catchError) {
      console.error("💥 EXCEPCIÓN DETECTADA EN EL FLUJO:", catchError);
      Sentry.captureException(catchError);
      alert(`Error al registrar el contenido en la base de datos.\n\nMensaje técnico: ${catchError.message || catchError}`);
    } finally {
      submitting.current = false;
      setLoading(false);
    }
  };

  // --- Estado 1: Buscador inicial si no hay contenido seleccionado ---
  if (!selectedMedia) {
    return (
      <div className="max-w-2xl mx-auto review-search">
        <div className="bg-white p-6 sm:p-8 rounded-3xl shadow-sm border border-gray-100">
          <h2 className="text-2xl sm:text-3xl font-black text-gray-900 mb-6">Nueva Reseña</h2>
          <div className="space-y-4">
            <MediaSearch onSelect={selectMedia} />
            <button onClick={onReviewCreated} className="w-full py-3 text-gray-500 font-bold hover:underline">Cancelar</button>
          </div>
        </div>
      </div>
    );
  }

  // --- Estado 2: Cargando detalles técnicos ---
  if (detailsLoading || !movieData) {
    return <div className="p-8 text-center text-gray-500 font-medium">Cargando el título…</div>;
  }

  const releaseYear = movieData.release_date 
    ? movieData.release_date.substring(0, 4) 
    : movieData.first_air_date 
      ? movieData.first_air_date.substring(0, 4) 
      : 'N/A';

  const rawReleaseDate = movieData.release_date || movieData.first_air_date;
  const isNotReleasedYet = rawReleaseDate ? new Date(rawReleaseDate) > new Date() : false;

  const type = selectedMedia.media_type || 'movie'
  return <div className="compose-page">
    <button className="back-link" onClick={clearMedia}><ArrowLeft size={18}/>Cambiar título</button>
    <div className="compose-panel">
      <FilmHero compact {...{movieData,type,releaseYear,handleToggleWatchlist,watchlistLoading,isInWatchlist}}/>
      {isNotReleasedYet ? <ReleaseNotice date={rawReleaseDate}/> :
        <ReviewEditor comment={comment} rating={rating} onText={editComment} onRating={editRating} onSave={handleSubmitReview}
          label={loading?'Publicando...':'Publicar y registrar título'} busy={loading} required>
          {draftStatus && <div className="draft-info"><span role="status">{draftStatus}</span>
            <button type="button" disabled={loading} onClick={()=>{
              if (!window.confirm('¿Descartar el texto y la puntuación de este borrador?')) return
              setComment('')
              setRating(5)
              storeDraft('',5)
            }}>Descartar borrador</button>
          </div>}
        </ReviewEditor>}
    </div>
    <FilmInfo compact {...{movieData,type,director,cast,watchProviders,trailerKey,recommendations}}/>
  </div>
}
