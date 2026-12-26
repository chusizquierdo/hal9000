import { ensureCatalogItem } from '../services/catalogMediaFields.js'
import { useState, useRef } from 'react';
import { insertReviewOnce } from '../services/reviewWrites.js';
import { supabase } from '../services/supabaseClient';
import * as Sentry from "@sentry/react"; // IMPORTAMOS SENTRY

export default function ReviewForm({ media, onReviewCreated }) {
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [loading, setLoading] = useState(false);
  const submitting = useRef(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (submitting.current) return;
    submitting.current = true;
    setLoading(true);

    try {
      const { data: { user }, error: userError } = await supabase.auth.getUser();
      if (userError || !user) throw userError || new Error("No se pudo obtener la sesión del usuario actual.");

      // 1. Guardar o obtener el media_id
      const { data: mediaItem, error: mediaError } = await ensureCatalogItem(supabase, {api_id:String(media.id),title:media.title || media.name,media_type:media.media_type || 'movie'});

      if (mediaError) throw mediaError;

      // 2. Guardar la reseña
      const { error: reviewError } = await insertReviewOnce(supabase, {
          user_id: user.id,
          media_id: mediaItem.id,
          rating,
          comment
        });

      if (reviewError) throw reviewError;

      alert('¡Reseña publicada!');
      onReviewCreated(); // Refresca el dashboard
      setComment(''); // Limpiamos el campo tras publicar con éxito
    } catch (error) {
      console.error("Error al publicar la reseña:", error);
      Sentry.captureException(error); // Capturamos fallos en cascada de autenticación, upsert o claves foráneas
      alert(error.message || 'Error inesperado al intentar publicar la reseña.');
    } finally {
      submitting.current = false;
      setLoading(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="p-4 border rounded bg-white shadow-sm">
      <h3 className="font-bold mb-2">Reseñar: {media.title}</h3>
      <select 
        className="border p-1 mb-2" 
        value={rating}
        onChange={(e) => setRating(Number(e.target.value))}
      >
        {[1,2,3,4,5].map(n => <option key={n} value={n}>{n} estrellas</option>)}
      </select>
      <textarea 
        className="w-full border p-2" 
        placeholder="Tu opinión..." 
        value={comment}
        onChange={(e) => setComment(e.target.value)}
      />
      <button disabled={loading} className="bg-green-600 text-white p-2 mt-2 w-full">
        {loading ? 'Publicando...' : 'Publicar Reseña'}
      </button>
    </form>
  );
}