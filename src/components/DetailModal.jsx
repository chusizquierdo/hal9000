import { Modal, Poster } from './Interface.jsx'
import { tmdbUrl, fetchCatalog } from '../services/tmdb';
import { useState, useEffect } from 'react';


export default function DetailModal({ movie, onClose }) {
  const [details, setDetails] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchDetails = async () => {
      setLoading(true);
      try {
        const res = await fetchCatalog(tmdbUrl(`movie/${movie.api_id}?language=es-ES&append_to_response=credits`));
        const data = await res.json();
        setDetails(data);
      } catch {
        console.error("Error cargando detalles");
      } finally {
        setLoading(false);
      }
    };
    fetchDetails();
  }, [movie]);

  const director = details?.credits?.crew?.find(person => person.job === "Director")?.name || "Desconocido";
  const cast = details?.credits?.cast?.slice(0, 5).map(c => c.name).join(", ") || "No disponible";
  const year = details?.release_date ? new Date(details?.release_date).getFullYear() : "N/A";
  const runtime = details?.runtime ? `${Math.floor(details?.runtime / 60)}h ${details?.runtime % 60}m` : "N/A";

  return <Modal title={movie.title} onClose={onClose}>
    {loading ? <p role="status">Cargando detalles...</p> : !details ? <p role="alert">No se pudieron cargar los detalles.</p> :
      <div className="collection-detail">
        <Poster src={details.poster_path && 'https://image.tmdb.org/t/p/w342'+details.poster_path}/>
        <h2>{details.title}</h2>
        <p>{year} · {runtime}</p>
        <p>{details.genres?.map(g=>g.name).join(', ')}</p>
        <p><em>{details.tagline}</em></p>
        <dl>
          <dt>Director</dt><dd>{director}</dd>
          <dt>Reparto principal</dt><dd>{cast}</dd>
          <dt>Sinopsis</dt><dd>{details.overview || "Sin descripción disponible."}</dd>
        </dl>
      </div>}
  </Modal>
}
