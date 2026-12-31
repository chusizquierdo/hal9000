import { SectionTitle } from '../components/Interface.jsx'
import { useNavigate } from 'react-router-dom';
import MediaSearch from '../components/MediaSearch';

export default function WhereToWatch() {
  const navigate = useNavigate();
  return (
    <section className="max-w-3xl mx-auto space-y-5">
      <SectionTitle>¿Dónde está?</SectionTitle>
      <p className="text-gray-500">Busca una película o serie y descubre dónde verla legalmente.</p>
      <MediaSearch onSelect={item => navigate('/donde-esta/' + item.media_type + '/' + item.id)} />
    </section>
  );
}
