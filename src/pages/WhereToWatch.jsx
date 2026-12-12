import { useNavigate } from 'react-router-dom';
import MediaSearch from '../components/MediaSearch';

export default function WhereToWatch() {
  const navigate = useNavigate();
  return (
    <section className="max-w-4xl mx-auto bg-white rounded-3xl shadow-sm border border-gray-100 p-5 sm:p-8 space-y-5">
      <h1 className="text-2xl sm:text-3xl font-black text-gray-900">¿Dónde está?</h1>
      <p className="text-gray-500">Busca una película o serie y descubre dónde verla legalmente.</p>
      <MediaSearch onSelect={item => navigate('/donde-esta/' + item.media_type + '/' + item.id)} />
    </section>
  );
}
