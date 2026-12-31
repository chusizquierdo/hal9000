import { useEffect, useState } from 'react';
import { Link, Navigate, useParams } from 'react-router-dom';
import { supabase } from '../services/supabaseClient.js';
import AwardStandings from '../components/AwardStandings.jsx';
import demoEdition from '../data/goya2027.json';
import AwardChooser, { AwardPending } from '../components/AwardChooser.jsx';

const awards = [
  { path: 'goya', slug: demoEdition.slug, name: 'Premios Goya', edition: 41, source: 'https://www.premiosgoya.com/' },
  { path: 'oscars', slug: 'oscars-2027', name: 'Premios Óscar', edition: 99, source: 'https://www.oscars.org/oscars' },
  { path: 'emmys', slug: 'emmys-2027', name: 'Premios Emmy', edition: 79, source: 'https://www.televisionacademy.com/awards' },
];

const liveEnabled = import.meta.env.VITE_AWARD_PREDICTIONS_LIVE === 'true';
const missingTableCodes = new Set(['42P01', 'PGRST205']);
const card = 'rounded-2xl border border-gray-200 bg-white p-4 text-gray-900 shadow-sm sm:p-6 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100';
const button = 'rounded-xl bg-blue-700 px-4 py-2 font-semibold text-white hover:bg-blue-800 disabled:cursor-not-allowed disabled:opacity-50';
const muted = 'text-gray-600 dark:text-slate-300';

function cutoff(instant) {
  return `${new Intl.DateTimeFormat('es-ES', {
    dateStyle: 'long', timeStyle: 'short', timeZone: 'Atlantic/Canary'
  }).format(new Date(instant))} (hora canaria)`;
}

function EditionBallot({ award, userId, isAdmin, onSignIn }) {
  const [editions, setEditions] = useState(liveEnabled ? null : [demoEdition]);
  const selected = award?.slug;
  const [preview, setPreview] = useState(!liveEnabled);
  const [selection, setSelection] = useState(null);
  const [loadError, setLoadError] = useState('');
  const [ballotError, setBallotError] = useState('');
  const [notice, setNotice] = useState('');
  const [saving, setSaving] = useState(false);
  const [revision, setRevision] = useState(0);
  const [clock, setClock] = useState(() => Date.now());

  useEffect(() => {
    if (!liveEnabled) return undefined;
    let live = true;
    const controller = new AbortController();
    async function fetchEditions() {
      const { data, error } = await supabase.from('award_prediction_editions')
        .select('slug,title,closes_at,source_url,categories,winners,published_at')
        .in('slug', selected ? [selected] : awards.map(item => item.slug))
        .abortSignal(controller.signal);
      if (!live) return;
      if (missingTableCodes.has(error?.code)) {
        setPreview(true);
        setEditions([demoEdition]);
      } else if (error) {
        setLoadError('No se pudieron cargar las porras. Inténtalo otra vez.');
      } else {
        setPreview(false);
        setLoadError('');
        setEditions(data || []);
      }
    }
    void fetchEditions();
    return () => { live = false; controller.abort(); };
  }, [revision, selected]);

  const edition = editions?.find(item => item.slug === selected && item.categories?.length);
  const publishedAt = edition?.published_at;
  const closesAt = Date.parse(edition?.closes_at);
  const closed = Boolean(publishedAt) || clock >= closesAt;
  useEffect(() => {
    if (!selected || !edition || preview) return undefined;
    let live = true;
    const controller = new AbortController();
    async function fetchSelection() {
      const response = closed
        ? (publishedAt || userId
          ? await supabase.rpc('award_prediction_results', { edition_id: selected }).abortSignal(controller.signal)
          : { data: [] })
        : (userId
          ? await supabase.from('award_prediction_ballots').select('picks')
            .eq('edition_slug', selected).eq('user_id', userId).maybeSingle().abortSignal(controller.signal)
          : { data: null });
      if (!live) return;
      setSelection({
        edition, closed, picks: !closed ? response.data?.picks || {} : {},
        ranking: closed ? response.data || [] : [],
        loadPicksError: !closed && !!response.error, loadRankingError: closed && !!response.error
      });
    }
    void fetchSelection();
    return () => { live = false; controller.abort(); };
  }, [selected, edition, userId, preview, publishedAt, closed]);

  // El selector y la papeleta deben cambiar de estado aunque se queden abiertos.
  const nextClose = Math.min(...(editions || []).map(item => Date.parse(item.closes_at)).filter(time => time > clock));
  useEffect(() => {
    if (!Number.isFinite(nextClose)) return;
    const check = () => setClock(Date.now());
    // Los temporizadores del navegador tienen un límite de unos 24 días.
    const timer = setTimeout(check, Math.min(2147483647, Math.max(0, nextClose - Date.now())));
    window.addEventListener('focus', check);
    return () => { clearTimeout(timer); window.removeEventListener('focus', check); };
  }, [nextClose, clock]);

  // Al cerrar, volver a leer el voto guardado y descartar cambios sin enviar.
  // Mantener los desplegables abiertos durante las comprobaciones periódicas.
  const sameStage = closed && selection?.edition.published_at === publishedAt;
  const current = selection?.closed === closed && (selection.edition === edition || sameStage) ? selection : null;
  const picks = current?.picks || {};
  const canPick = Boolean(userId && !preview && current && !current.loadPicksError && !closed);
  const waiting = editions?.some(item => !item.published_at && clock >= Date.parse(item.closes_at));
  useEffect(() => {
    if (preview || !waiting) return;
    const timer = setInterval(() => setRevision(x => x + 1), 60000);
    return () => clearInterval(timer);
  }, [preview, waiting]);

  function choose(category, nominee) {
    setNotice('');
    setBallotError('');
    setSelection(previous => ({ ...previous, picks: { ...previous.picks, [category]: nominee } }));
  }

  async function save(event) {
    event.preventDefault();
    if (!canPick || !Object.keys(picks).length || saving) return;
    setSaving(true);
    setBallotError('');
    setNotice('');
    try {
      const { error } = await supabase.from('award_prediction_ballots')
        .upsert({ edition_slug: selected, user_id: userId, picks }, { onConflict: 'edition_slug,user_id' });
      if (error) {
        setClock(Date.now());
        setBallotError('No se pudo guardar. Comprueba que la porra sigue abierta e inténtalo otra vez.');
      } else {
        setNotice('Pronóstico guardado. Puedes cambiarlo hasta el cierre.');
      }
    } catch {
      setBallotError('No se pudo guardar. Comprueba tu conexión.');
    } finally {
      setSaving(false);
    }
  }

  if (loadError) return (
    <div className={card}>
      <p role="alert">{loadError}</p>
      <button className={`${button} mt-3`} onClick={() => setRevision(x => x + 1)}>Reintentar</button>
    </div>
  );
  if (!editions) return <p className={card} role="status">Cargando las porras…</p>;
  if (!award) return <AwardChooser awards={awards} editions={editions} preview={preview} now={clock} />;
  if (!edition) return <AwardPending award={award} />;

  return (
    <section aria-label={edition.title} className="mx-auto max-w-4xl space-y-4 pb-8">
      {!closed && <div className={card}>
        <h1 className="text-3xl font-black">{edition.title}</h1>
        <p className={muted}>Un punto por cada categoría acertada. Puedes guardar un pronóstico parcial.</p>
        <p className="my-1 font-semibold">{edition.categories.length} categorías · {edition.categories.reduce((sum, c) => sum + c.nominees.length, 0)} nominaciones</p>
        <p className={muted}>Cierre: {cutoff(edition.closes_at)}</p>
        <a className="inline-block py-2 font-semibold text-blue-700 underline dark:text-blue-300" href={edition.source_url} target="_blank" rel="noreferrer">Nominaciones oficiales</a>
        {import.meta.env.DEV && !preview && <p role="note" className="mt-2 rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900 dark:border-amber-700 dark:bg-slate-950 dark:text-amber-300">Modo de prueba local conectado a Supabase. Si usas la base de producción, guardarás tu pronóstico real.</p>}
        {preview ? <p className={muted}>Vista previa de los nominados. Todavía no se pueden guardar pronósticos en este entorno.</p> :
          !userId ? (
            <p className={muted}>{onSignIn ?
              <button type="button" className="font-semibold text-blue-700 underline dark:text-blue-300" onClick={onSignIn}>Inicia sesión</button>
              : 'Inicia sesión desde el menú'} para participar.</p>
          ) : null}
        {!preview && <p className={muted}>Puedes cambiar tu pronóstico hasta el cierre. Después, las cuentas registradas podrán ver tu nombre de usuario y tus elecciones. Al publicarse los resultados, los pronósticos y la clasificación serán públicos.</p>}
        {current?.loadPicksError && <p role="alert">No se pudo cargar tu pronóstico. <button className="underline" onClick={() => setRevision(x => x + 1)}>Reintentar</button></p>}
      </div>}

      {closed && <AfterVoting key={selected} edition={edition} selection={current}
        preview={preview} userId={userId} onSignIn={onSignIn} retry={() => setRevision(x => x + 1)} />}

      {!preview && closed && isAdmin && (
        <details className={card} key={selected + Boolean(publishedAt)}>
          <summary className="cursor-pointer font-bold">{publishedAt ? 'Corregir resultados oficiales' : 'Introducir resultados oficiales'}</summary>
          <AwardResults edition={edition} onPublished={() => {
            setRevision(x => x + 1);
            window.scrollTo({ top: 0, behavior: 'smooth' });
          }} />
        </details>
      )}

      {!closed && <form onSubmit={save} className="space-y-4">
        <div className="grid gap-3 sm:grid-cols-2">
          {edition.categories.map(category => (
            <fieldset key={category.key} disabled={!canPick || saving} className={`${card} min-w-0`}>
              <legend className="rounded-lg border border-gray-200 bg-white px-2 font-bold dark:border-slate-700 dark:bg-slate-900">{category.label}</legend>
              {category.nominees.map(nominee => {
                const chosen = picks[category.key] === nominee.key;
                return (
                  <label key={nominee.key} className={`mb-1 flex min-h-11 items-center gap-3 rounded-lg border px-3 py-2 text-sm ${chosen ? 'border-blue-600' : 'border-transparent'} ${canPick ? 'cursor-pointer hover:border-blue-400' : ''}`}>
                    {userId && !preview && <input type="radio" name={category.key} value={nominee.key}
                      className="size-4 shrink-0 accent-blue-700" checked={chosen} onChange={() => choose(category.key, nominee.key)} />}
                    <span className="break-words">
                      <span className="font-semibold">{nominee.name}</span>
                      {nominee.work && <span className={`block ${muted}`}>{nominee.work}</span>}
                      {chosen && <span className="block font-semibold text-blue-700 dark:text-blue-300">Tu elección</span>}
                    </span>
                  </label>
                );
              })}
            </fieldset>
          ))}
        </div>
        {canPick && <div className={`${card} ballot-actions sticky flex flex-wrap items-center justify-between gap-2 shadow-lg`}>
          <p>{Object.keys(picks).length} de {edition.categories.length} categorías elegidas</p>
          <button type="submit" className={button} disabled={saving || !Object.keys(picks).length}>{saving ? 'Guardando…' : 'Guardar mi pronóstico'}</button>
          {notice && <p role="status">{notice}</p>}
        </div>}
        {ballotError && <p role="alert" className={card}>{ballotError}</p>}
      </form>}
    </section>
  );
}

function ClosedPicks({ edition, participants }) {
  const mine = participants.find(person => person.mine);
  const others = participants.filter(person => !person.mine);
  return (
    <div className="space-y-3">
      <h3 className="text-xl font-black">Pronósticos de los participantes</h3>
      {!mine && <p className={muted}>No guardaste ningún pronóstico para esta edición.</p>}
      {(mine ? [mine, ...others] : others).map((person, i) => {
        const saved = edition.categories.filter(category => person.picks[category.key]);
        return (
          <details key={person.username + i} className={card}>
            <summary className="cursor-pointer break-words font-bold">
              {person.mine ? 'Ver mi pronóstico' : person.username} · {saved.length} de {edition.categories.length}
            </summary>
            <dl className="mt-3 divide-y divide-gray-200 text-sm">
              {saved.map(category => {
                const pick = category.nominees.find(n => n.key === person.picks[category.key]);
                return <div key={category.key} className="py-2">
                  <dt className={muted}>{category.label}</dt>
                  <dd className="font-semibold">{[pick?.name, pick?.work].filter(Boolean).join(' · ')}</dd>
                </div>;
              })}
            </dl>
          </details>
        );
      })}
    </div>
  );
}

function AfterVoting({ edition, selection, preview, userId, onSignIn, retry }) {
  if (edition.published_at) {
    return (
      <div className="space-y-4">
        <h2 className="text-2xl font-black">{edition.title} · Clasificación final</h2>
        {!selection ? <p role="status">Cargando clasificación…</p>
          : selection.loadRankingError ? <p role="alert" className={card}>No se pudo cargar la clasificación. <button className="underline" onClick={retry}>Reintentar</button></p>
          : <AwardStandings edition={edition} ranking={selection.ranking} />}
      </div>
    );
  }

  return (
    <section aria-label="Votación cerrada" className="space-y-4">
      <div className="rounded-3xl bg-gradient-to-br from-slate-950 via-slate-900 to-indigo-950 px-5 py-9 text-center text-white">
        <svg aria-hidden="true" viewBox="0 0 48 48" className="mx-auto mb-4 size-12 text-amber-300" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
          <circle cx="24" cy="24" r="20" /><path d="M24 12v13l8 5" />
        </svg>
        <p className="text-sm font-bold uppercase tracking-widest text-amber-300">{edition.title}</p>
        <h2 className="my-3 text-3xl font-black tracking-tight sm:text-5xl">Votación cerrada</h2>
        <p className="font-bold text-amber-200">Esperando resultados</p>
        <p className="mx-auto mt-3 max-w-md text-sm text-slate-200">Cuando se publiquen los premios, aquí verás quién ha ganado la porra y la clasificación completa.</p>
      </div>
      {!preview && (!userId
        ? <p className={card}><button type="button" className="font-semibold underline" onClick={onSignIn}>Inicia sesión</button> para ver los pronósticos antes de la publicación de los resultados.</p>
        : !selection ? <p role="status">Consultando los pronósticos…</p>
        : selection.loadRankingError ? <p role="alert" className={card}>No se pudieron cargar los pronósticos. <button className="underline" onClick={retry}>Reintentar</button></p>
        : <ClosedPicks edition={edition} participants={selection.ranking} />)}
    </section>
  );
}

function AwardResults({ edition, onPublished }) {
  const [winners, setWinners] = useState(() => edition.winners || {});
  const [result, setResult] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const complete = edition.categories.every(category => winners[category.key]);

  async function publishResults(event) {
    event.preventDefault();
    if (!complete || isSaving) return;
    setIsSaving(true);
    setResult('');
    try {
      const { data, error } = await supabase.from('award_prediction_editions')
        .update({ winners, published_at: new Date().toISOString() })
        .eq('slug', edition.slug).select('slug').maybeSingle();
      if (error || !data) {
        setResult('No se pudieron publicar los resultados. Comprueba los permisos y que la porra esté cerrada.');
      } else {
        setResult('Resultados y clasificación publicados.');
        onPublished();
      }
    } catch {
      setResult('No se pudieron publicar los resultados. Comprueba tu conexión.');
    } finally {
      setIsSaving(false);
    }
  }

  return (
    <form className="mt-4 space-y-3" onSubmit={publishResults}>
      <h3 className="text-xl font-bold">Administrar resultados</h3>
      <p className={muted}>Comprueba los ganadores oficiales antes de publicarlos.</p>
      {edition.categories.map(category => (
        <label key={category.key} className="block min-w-0 font-semibold">{category.label}
          <select className="mt-1 w-full rounded-lg border border-gray-300 p-2 dark:bg-slate-900"
            value={winners[category.key] || ''} disabled={isSaving}
            onChange={(event) => setWinners(previous => ({ ...previous, [category.key]: event.target.value }))}>
            <option value="">Elige a quien ganó</option>
            {category.nominees.map(nominee => (
              <option key={nominee.key} value={nominee.key}>{nominee.name}{nominee.work && ` · ${nominee.work}`}</option>
            ))}
          </select>
        </label>
      ))}
      <button type="submit" className={button} disabled={!complete || isSaving}>{edition.published_at ? 'Actualizar resultados' : 'Publicar resultados'}</button>
      {result && <p role="status">{result}</p>}
    </form>
  );
}

export default function AwardPredictions({ session, isAdmin = false, onSignIn }) {
  const { award: path } = useParams();
  const award = awards.find(item => item.path === path);
  if (path && !award) return <Navigate to="/porras" replace />;
  const userId = !session?.isGuest && !session?.user?.is_anonymous ? session?.user?.id : null;
  return (
    <>
      {award && <Link className="mb-4 inline-block font-semibold text-blue-700 hover:underline dark:text-blue-300" to="/porras">← Todas las porras</Link>}
      <EditionBallot key={`${userId}-${path}`} award={award} userId={userId} isAdmin={isAdmin} onSignIn={onSignIn} />
    </>
  );
}
