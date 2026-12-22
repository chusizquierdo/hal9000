import { Link } from 'react-router-dom';
import goya from '../assets/awards/goya.png';
import oscars from '../assets/awards/oscars.jpg';
import emmy from '../assets/awards/emmy.png';

const artwork = {
  goya: {
    image: goya,
    theme: 'bg-[radial-gradient(ellipse_at_top,#993c47,#541327_70%)]',
    size: 'w-4/5 max-w-40',
  },
  oscars: {
    image: oscars,
    theme: 'bg-black',
    size: 'w-full scale-[1.35] [clip-path:inset(3px)] md:scale-[1.07]',
  },
  emmys: {
    image: emmy,
    theme: 'bg-[radial-gradient(ellipse_at_top,#2e568a,#101e43_70%)]',
    size: 'h-20 sm:h-24',
  },
};

function AwardLogo({ award, compact = false }) {
  const { theme, image, size } = artwork[award];
  return (
    <div className={`flex shrink-0 items-center justify-center gap-2 overflow-hidden ${theme} ${compact ? 'w-[37%] min-h-32 md:h-44 md:w-full lg:h-52' : 'h-44'}`}>
      <img src={image} alt="" className={`shrink-0 object-contain ${size}`} />
      {award === 'emmys' && <span aria-hidden="true" className={`text-3xl font-semibold tracking-widest text-white ${compact ? 'hidden md:inline' : ''}`}>EMMYS</span>}
    </div>
  );
}

export function AwardPending({ award }) {
  return (
    <section className="mx-auto max-w-xl overflow-hidden rounded-3xl border border-gray-200 bg-white shadow-sm">
      <AwardLogo award={award.path} />
      <div className="space-y-3 p-6 text-center">
        <h1 className="text-2xl font-black text-gray-900">{award.name} 2027</h1>
        <p className="font-bold text-gray-700">Pendiente de nominaciones</p>
        <p className="text-sm text-gray-600">La porra se abrirá aquí cuando estén disponibles las candidaturas oficiales.</p>
        <a className="inline-block font-semibold text-blue-700 underline" href={award.source} target="_blank" rel="noreferrer">Web oficial de los premios</a>
      </div>
    </section>
  );
}

export default function AwardChooser({ awards, editions, preview, now }) {
  return (
    <section aria-labelledby="porras-title" className="space-y-4 md:space-y-6">
      <header>
        <h1 id="porras-title" className="text-2xl font-black tracking-tight text-gray-900 sm:text-4xl">Porras de cine y televisión</h1>
        <p className="mt-2 text-gray-600">Elige una gala para ver su porra.</p>
      </header>
      <div className="grid gap-3 md:grid-cols-3 md:gap-5">
        {awards.map(award => {
          const edition = editions.find(item => item.slug === award.slug && item.categories?.length);
          const closed = edition && now >= Date.parse(edition.closes_at);
          const status = !edition ? 'Pendiente de nominaciones' : edition.published_at ? 'Ver clasificación'
            : closed ? 'Votación cerrada' : preview ? 'Ver nominaciones' : 'Participar en la porra';
          return (
            <Link key={award.path} to={`/porras/${award.path}`}
              className="group flex min-w-0 overflow-hidden rounded-2xl border border-gray-200 bg-white shadow-sm transition hover:-translate-y-1 hover:shadow-lg focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-blue-600 motion-reduce:transform-none md:flex-col md:rounded-3xl">
              <AwardLogo award={award.path} compact />
              <div className="flex min-w-0 grow flex-col p-4 md:p-5 lg:p-6">
                <h2 className="text-xl font-black tracking-tight text-gray-900 md:text-2xl">{award.name}</h2>
                <p className="mt-1 text-sm font-medium text-gray-600">{award.edition}.ª edición · 2027</p>
                <div className="mt-auto flex items-center justify-between gap-2 pt-2 md:pt-5">
                  <span className={`text-xs font-bold sm:text-sm ${edition ? 'text-blue-700' : 'text-gray-600'}`}>{status}</span>
                  <span aria-hidden="true" className="flex size-7 shrink-0 items-center justify-center rounded-full bg-blue-50 text-xl text-blue-700 transition group-hover:bg-blue-600 group-hover:text-white md:size-9">→</span>
                </div>
              </div>
            </Link>
          );
        })}
      </div>
    </section>
  );
}
