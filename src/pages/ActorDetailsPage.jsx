import { scheduleLoad } from '../services/scheduleLoad.js';
import { tmdbUrl, fetchCatalog } from '../services/tmdb.js';
import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import * as Sentry from "@sentry/react";

export default function ActorDetailsPage({ actorId, onBack }) {
  const navigate = useNavigate();
  const [actorInfo, setActorInfo] = useState(null);
  const [movieCredits, setMovieCredits] = useState([]);
  const [loading, setLoading] = useState(true);

  const fetchActorData = useCallback(async () => {
    setLoading(true);
    try {
      // 1. Obtener biografía e información general
      const infoRes = await fetchCatalog(
        tmdbUrl(`person/${actorId}?language=es-ES`)
      );
      
      if (!infoRes.ok) throw new Error(`Error HTTP al solicitar información del actor con ID ${actorId}`);
      
      const infoData = await infoRes.json();
      setActorInfo(infoData);

      // 2. Obtener filmografía completa
      const creditsRes = await fetchCatalog(
        tmdbUrl(`person/${actorId}/combined_credits?language=es-ES`)
      );
      
      if (!creditsRes.ok) throw new Error(`Error HTTP al solicitar créditos del actor con ID ${actorId}`);
      
      const creditsData = await creditsRes.json();
      
      // 3. Filtrado y ordenación
      const sortedCredits = (creditsData.cast || [])
        .filter(c => c.poster_path)
        .filter(c => c.vote_count && c.vote_count > 100)
        .filter(c => !c.character?.toLowerCase().includes('self'))
        .sort((a, b) => {
          const scoreA = a.vote_count * (a.vote_average / 10);
          const scoreB = b.vote_count * (b.vote_average / 10);
          return scoreB - scoreA;
        })
        .slice(0, 15);

      setMovieCredits(sortedCredits);
    } catch (error) {
      console.error("Error al recuperar datos del actor:", error);
      Sentry.captureException(error);
    } finally {
      setLoading(false);
    }
  }, [actorId]);

  const formatDate = (dateString) => {
    if (!dateString) return 'No disponible';
    const parts = dateString.split('-');
    if (parts.length !== 3) return dateString;
    return `${parts[2]}-${parts[1]}-${parts[0]}`;
  };

  const handleMediaClick = (media) => {
    const mediaType = media.media_type || 'movie';
    const tmdbId = media.id;
    // Navegamos directamente usando la URL correcta
    navigate(`/media/${mediaType}/${tmdbId}`);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  useEffect(() => {
    return scheduleLoad(fetchActorData);
  }, [fetchActorData]);

  if (loading) {
    return <div className="p-8 text-center text-gray-500 font-medium">Sincronizando expediente del artista...</div>;
  }

  if (!actorInfo) {
    return (
      <div className="max-w-4xl mx-auto p-6 bg-white rounded-3xl border border-gray-100 text-center">
        <p className="text-gray-500 font-bold">No se pudo encontrar información sobre este actor.</p>
        <button onClick={onBack} className="text-blue-600 font-bold mt-4 underline">Volver atrás</button>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto p-6 bg-white rounded-3xl shadow-sm border border-gray-100">
      <button onClick={onBack} className="text-blue-600 mb-6 font-bold hover:underline inline-flex items-center gap-1">
        ← Volver
      </button>

      <div className="flex gap-8 flex-col md:flex-row">
        <img 
          src={actorInfo.profile_path ? `https://image.tmdb.org/t/p/w300${actorInfo.profile_path}` : 'https://via.placeholder.com/300x450?text=Sin+Foto'} 
          alt={actorInfo.name} 
          className="w-64 h-96 rounded-2xl shadow-lg shrink-0 object-cover bg-gray-100" 
        />

        <div className="flex flex-col justify-start flex-grow">
          <h1 className="text-4xl font-black text-gray-900 tracking-tight">{actorInfo.name}</h1>
          
          <div className="mt-4 grid grid-cols-2 gap-4 bg-gray-50 p-4 rounded-2xl border border-gray-100 text-sm">
            <div>
              <p className="text-gray-400 font-bold uppercase text-[10px] tracking-wider">Fecha de nacimiento</p>
              <p className="text-gray-800 font-semibold mt-0.5">{formatDate(actorInfo.birthday)}</p>
            </div>

            {actorInfo.deathday && (
              <div>
                <p className="text-gray-400 font-bold uppercase text-[10px] tracking-wider">Fecha de fallecimiento</p>
                <p className="text-gray-800 font-semibold mt-0.5">{formatDate(actorInfo.deathday)}</p>
              </div>
            )}

            <div className={actorInfo.deathday ? "col-span-2" : ""}>
              <p className="text-gray-400 font-bold uppercase text-[10px] tracking-wider">Lugar de procedencia</p>
              <p className="text-gray-800 font-semibold mt-0.5 truncate" title={actorInfo.place_of_birth}>{actorInfo.place_of_birth || 'No disponible'}</p>
            </div>

            <div className="col-span-2">
              <p className="text-gray-400 font-bold uppercase text-[10px] tracking-wider">Popularidad en la Industria</p>
              <p className="text-blue-600 font-extrabold mt-0.5">📈 {actorInfo.popularity ? actorInfo.popularity.toFixed(1) : 'N/A'} puntos</p>
            </div>
          </div>

          <h2 className="text-lg font-bold text-gray-900 mt-6 mb-2">Biografía</h2>
          <p className="text-gray-700 leading-relaxed text-sm whitespace-pre-line">
            {actorInfo.biography || "No hay biografía disponible en español para este artista en los archivos de TMDB."}
          </p>
        </div>
      </div>

      {movieCredits.length > 0 && (
        <div className="mt-8 border-t border-gray-100 pt-6">
          <h2 className="text-xl font-extrabold text-gray-900 mb-4 tracking-tight">🎬 Filmografía Destacada</h2>
          <div className="flex overflow-x-auto gap-4 pb-3 scrollbar-thin scrollbar-thumb-gray-200 snap-x">
            {movieCredits.map((media) => (
              <div 
                key={media.id} 
                onClick={() => handleMediaClick(media)}
                className="w-32 shrink-0 group snap-start text-center cursor-pointer"
              >
                <div className="relative h-44 w-full rounded-xl overflow-hidden shadow-sm border border-gray-100 bg-gray-50">
                  <img 
                    src={`https://image.tmdb.org/t/p/w200${media.poster_path}`} 
                    alt={media.title || media.name} 
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300" 
                  />
                </div>
                <p className="text-[11px] font-bold text-gray-800 mt-2 truncate px-1 group-hover:text-blue-600 transition-colors" title={media.title || media.name}>
                  {media.title || media.name}
                </p>
                {media.character && (
                  <p className="text-[10px] text-gray-400 truncate px-1 italic" title={`como ${media.character}`}>
                    como {media.character}
                  </p>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}