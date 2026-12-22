import { useState } from 'react';

function nomineeText(category, key) {
  const match = category.nominees.find(nominee => nominee.key === key);
  return match ? [match.name, match.work].filter(Boolean).join(' · ') : 'Sin pronóstico';
}

function Picks({ edition, participant }) {
  const [filter, setFilter] = useState('all');
  const categories = edition.categories.map(category => {
    const pick = participant.picks[category.key];
    const winner = edition.winners[category.key];
    const status = !pick ? 'Sin voto' : pick === winner ? 'Acierto' : 'Fallo';
    return { category, pick, winner, status };
  });
  const visible = categories.filter(row => filter === 'all' || filter === row.status);

  return (
    <div className="border-t border-gray-200 p-4 text-sm">
      <label className="flex flex-wrap items-center gap-2 font-semibold">
        Pronósticos de {participant.username}
        <select value={filter} onChange={event => setFilter(event.target.value)}
          className="rounded-lg border border-gray-200 bg-white px-3 py-2">
          <option value="all">Todas las categorías</option>
          <option value="Acierto">Aciertos</option>
          <option value="Fallo">Fallos</option>
          <option value="Sin voto">Sin voto</option>
        </select>
      </label>
      <ul className="mt-3 divide-y divide-gray-100">
        {visible.map(({ category, pick, winner, status }) => (
          <li key={category.key} className="flex items-start justify-between gap-3 py-3">
            <div className="min-w-0 break-words">
              <h5 className="font-bold">{category.label}</h5>
              <p>{nomineeText(category, pick)}</p>
              {pick !== winner && <p className="mt-1 text-gray-600">Premio para {nomineeText(category, winner)}</p>}
            </div>
            <span className={`shrink-0 rounded-lg px-2 py-1 text-xs font-bold ${status === 'Acierto'
              ? 'bg-emerald-50 text-emerald-800' : status === 'Fallo' ? 'bg-red-50 text-red-700' : 'bg-gray-100 text-gray-700'}`}>
              {status}
            </span>
          </li>
        ))}
      </ul>
      {!visible.length && <p className="py-2 text-gray-600">Ninguna categoría con este filtro.</p>}
    </div>
  );
}

export default function AwardStandings({ edition, ranking }) {
  const leaders = ranking.filter(person => person.place === 1);
  const others = ranking.filter(person => person.place !== 1);
  const total = edition.categories.length;
  return (
    <section aria-label="Resultados de la porra" className="space-y-4 text-gray-900">
      {leaders.length > 0 && (
        <div className="rounded-3xl bg-gradient-to-br from-slate-950 via-slate-900 to-indigo-950 px-5 py-8 text-center text-white shadow-md sm:py-10">
          <svg aria-hidden="true" viewBox="0 0 48 48" className="mx-auto mb-3 size-14 text-amber-300" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinejoin="round">
            <path d="M13 6H5v5c0 7 4 11 11 12M35 6h8v5c0 7-4 11-11 12M24 30v10M15 42h18"/>
            <path fill="currentColor" d="M13 4h22v8c0 9-5 18-11 18S13 21 13 12Z"/>
          </svg>
          <p className="text-sm font-bold uppercase tracking-widest text-amber-300">
            {leaders.length === 1 ? 'Ganador de la porra' : 'Primer puesto compartido'}
          </p>
          <h3 className="my-3 break-words text-4xl font-black tracking-tight sm:text-6xl">
            {leaders.map(person => person.username).join(' · ')}
          </h3>
          <p className="text-xl font-bold text-amber-200 sm:text-2xl">{leaders[0].points} de {total} aciertos</p>
          {leaders.map((person, i) => (
            <details key={i} className="mx-auto mt-4 max-w-xl rounded-2xl bg-white text-left text-gray-900">
              <summary className="cursor-pointer break-words p-3 text-center font-bold text-blue-700">
                {leaders.length === 1 ? 'Ver pronóstico ganador' : 'Ver pronóstico de ' + person.username}
              </summary>
              <Picks edition={edition} participant={person} />
            </details>
          ))}
        </div>
      )}
      {(others.length > 0 || !ranking.length) && <div className="rounded-2xl border border-gray-200 bg-white shadow-sm">
        <div className="p-5">
          <h3 className="text-xl font-black">Clasificación</h3>
          <p className="mt-1 text-sm text-gray-600">{ranking.length
            ? 'Abre cada pronóstico para comparar sus elecciones con los premios. Los empates comparten puesto.'
            : 'No hubo participantes en esta edición.'}</p>
        </div>
        <ol className="divide-y divide-gray-200">
          {others.map((participant, index) => (
            <li key={index} className="border-t border-gray-100">
              <details>
                <summary className="flex cursor-pointer items-center gap-3 p-4 hover:bg-gray-50 sm:gap-5">
                  <span className="w-8 shrink-0 text-center font-black text-gray-600">{participant.place}º</span>
                  <span className="min-w-0 grow break-words font-bold">
                    {participant.username}
                    <span className="block text-xs font-semibold text-blue-700">Ver pronóstico</span>
                  </span>
                  <span className="shrink-0 text-right text-lg font-black tabular-nums">
                    {participant.points}/{total}
                    <span className="block text-xs font-medium text-gray-600">aciertos</span>
                  </span>
                </summary>
                <Picks edition={edition} participant={participant} />
              </details>
            </li>
          ))}
        </ol>
      </div>}
    </section>
  );
}
