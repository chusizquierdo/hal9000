import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { supabase } from '../services/supabaseClient.js';
import demoEdition from '../data/goya2027.json';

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

function EditionBallot({ userId, isAdmin, onSignIn }) {
  const [editions, setEditions] = useState(liveEnabled ? null : [demoEdition]);
  const [selected, setSelected] = useState(demoEdition.slug);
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
        .order('closes_at', { ascending: false }).abortSignal(controller.signal);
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
        setSelected(current => data?.some(edition => edition.slug === current) ? current : data?.[0]?.slug);
      }
    }
    void fetchEditions();
    return () => { live = false; controller.abort(); };
  }, [revision]);

  const edition = editions?.find(item => item.slug === selected);
  const publishedAt = edition?.published_at;
  useEffect(() => {
    if (!selected || !edition || preview) return undefined;
    let live = true;
    const controller = new AbortController();
    async function fetchSelection() {
      const [ballot, ranking] = await Promise.all([
        userId ? supabase.from('award_prediction_ballots').select('picks')
          .eq('edition_slug', selected).eq('user_id', userId).maybeSingle().abortSignal(controller.signal)
          : { data: null, error: null },
        publishedAt ? supabase.rpc('award_prediction_ranking', { edition_id: selected }).abortSignal(controller.signal)
          : { data: [], error: null }
      ]);
      if (!live) return;
      setSelection({
        editionId: selected, picks: ballot.data?.picks || {}, ranking: ranking.data || [],
        loadPicksError: !!ballot.error, loadRankingError: !!ranking.error
      });
    }
    void fetchSelection();
    return () => { live = false; controller.abort(); };
  }, [selected, edition, userId, preview, publishedAt, revision]);

  useEffect(() => {
    if (!edition) return undefined;
    const check = () => setClock(Date.now());
    const timer = setInterval(check, 15000);
    window.addEventListener('focus', check);
    return () => { clearInterval(timer); window.removeEventListener('focus', check); };
  }, [edition]);

  const current = selection?.editionId === selected ? selection : null;
  const picks = current?.picks || {};
  const closed = edition ? clock >= new Date(edition.closes_at).valueOf() : false;
  const canPick = Boolean(userId && !preview && current && !current.loadPicksError && !closed && !publishedAt);
  const correctPicks = publishedAt ? edition.categories.filter(category => picks[category.key] && picks[category.key] === edition.winners?.[category.key]).length : null;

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

  return (
    <section aria-labelledby="award-predictions-title" className="mx-auto max-w-4xl space-y-4 pb-8">
      <header className={card}>
        <p className="mb-1 text-sm font-bold uppercase tracking-wider text-blue-700 dark:text-blue-300">Premios</p>
        <h2 id="award-predictions-title" className="text-3xl font-black">Porras de cine y televisión</h2>
        <p className={`mt-2 ${muted}`}>Elige quién crees que ganará. Un punto por acierto, sin apuestas ni premios en dinero.</p>
        <Link to="/oscars" className="mt-3 inline-block font-semibold text-blue-700 underline dark:text-blue-300">Consultar el histórico de los Óscar</Link>
      </header>

      {loadError ? (
        <div className={card}><p role="alert">{loadError}</p><button className={`mt-3 ${button}`} onClick={() => setRevision(x => x + 1)}>Reintentar</button></div>
      ) : !editions ? (
        <p className={card} role="status">Cargando las porras…</p>
      ) : !edition ? (
        <p className={card}>No hay porras disponibles por ahora.</p>
      ) : (
        <>
          <div className={card}>
            {editions.length > 1 && <label className="mb-4 block font-semibold">Edición
              <select className="ml-2 rounded-lg border p-2 dark:bg-slate-900" value={selected} disabled={saving} onChange={(event) => {
                setSelected(event.target.value); setNotice(''); setBallotError('');
              }}>
                {editions.map(item => <option key={item.slug} value={item.slug}>{item.title}</option>)}
              </select>
            </label>}
            <h3 className="text-2xl font-bold">{edition.title}</h3>
            <p className={muted}>{publishedAt ? 'Resultados publicados' : closed ? 'Porra cerrada. Los resultados aún no se han publicado.' : `Cierre: ${cutoff(edition.closes_at)}`}</p>
            <a className="inline-block py-2 font-semibold text-blue-700 underline dark:text-blue-300" href={edition.source_url} target="_blank" rel="noreferrer">Nominaciones oficiales</a>
            {import.meta.env.DEV && !preview && <p role="note" className="mt-2 rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900 dark:border-amber-700 dark:bg-slate-950 dark:text-amber-300">Modo de prueba local conectado a Supabase. Si usas la base de producción, guardarás tu pronóstico real.</p>}
            {preview ? <p className={muted}>Vista previa de los nominados. Todavía no se pueden guardar pronósticos en este entorno.</p> :
              !userId && !closed && !publishedAt ? (
                <p className={muted}>{onSignIn ?
                  <button type="button" className="font-semibold text-blue-700 underline dark:text-blue-300" onClick={onSignIn}>Inicia sesión</button>
                  : 'Inicia sesión desde el menú'} para participar. Los demás no pueden ver tus elecciones.</p>
              ) : null}
            {current?.loadPicksError && <p role="alert">No se pudo cargar tu pronóstico. <button className="underline" onClick={() => setRevision(x => x + 1)}>Reintentar</button></p>}
          </div>

          <form onSubmit={save} className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-2">
              {edition.categories.map(category => (
                <fieldset key={category.key} disabled={!canPick || saving} className={`${card} min-w-0`}>
                  <legend className="rounded-lg border border-gray-200 bg-white px-2 font-bold dark:border-slate-700 dark:bg-slate-900">{category.label}</legend>
                  {category.nominees.map(nominee => {
                    const chosen = picks[category.key] === nominee.key;
                    const winner = Boolean(publishedAt && edition.winners?.[category.key] === nominee.key);
                    return (
                      <label key={nominee.key} className={`mb-1 flex min-h-11 items-center gap-3 rounded-lg border px-3 py-2 text-sm ${winner ? 'border-green-600' : chosen ? 'border-blue-600' : 'border-transparent'} ${canPick ? 'cursor-pointer hover:border-blue-400' : ''}`}>
                        {userId && !preview && <input type="radio" name={category.key} value={nominee.key}
                          className="size-4 shrink-0 accent-blue-700" checked={chosen} onChange={() => choose(category.key, nominee.key)} />}
                        <span className="break-words">
                          <span className="font-semibold">{nominee.name}</span>
                          {nominee.work && <span className={`block ${muted}`}>{nominee.work}</span>}
                          {winner && <span className="block font-bold text-green-700 dark:text-green-300">Ganó</span>}
                          {chosen && <span className="block font-semibold text-blue-700 dark:text-blue-300">{winner ? 'Acertaste' : 'Tu elección'}</span>}
                        </span>
                      </label>
                    );
                  })}
                </fieldset>
              ))}
            </div>
            {canPick && <div className={`${card} flex flex-wrap items-center gap-3`}>
              <p>{Object.keys(picks).length} de {edition.categories.length} categorías elegidas</p>
              <button type="submit" className={button} disabled={saving || !Object.keys(picks).length}>{saving ? 'Guardando…' : 'Guardar mi pronóstico'}</button>
              {notice && <p role="status">{notice}</p>}
            </div>}
            {ballotError && <p role="alert" className={card}>{ballotError}</p>}
          </form>

          {publishedAt && <section className={card} aria-labelledby="award-ranking-title">
            <h3 id="award-ranking-title" className="text-xl font-bold">Clasificación</h3>
            {current && !current.loadPicksError && Object.keys(picks).length > 0 && <p className="mb-3 font-semibold">Tu resultado: {correctPicks} de {edition.categories.length} aciertos.</p>}
            {current?.loadRankingError ? <p role="alert">No se pudo cargar la clasificación.</p> : !current ? <p role="status">Cargando clasificación…</p>
              : current.ranking.length ? <>
                <p className={`mb-2 ${muted}`}>Resultados de los 100 mejores pronósticos como máximo. Los empates comparten puesto.</p>
                <ol className="space-y-2">{current.ranking.map(({ place, username, points }, index) => <li key={index} className="flex items-center justify-between gap-3">
                  <span>{place}. {username}</span><strong>{points} {points === 1 ? 'punto' : 'puntos'}</strong>
                </li>)}</ol>
              </> : <p>Aún no hay participantes en esta edición.</p>}
          </section>}

          {!preview && closed && isAdmin && <AwardResults key={selected} edition={edition} onPublished={() => setRevision(x => x + 1)} />}
        </>
      )}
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
    <form className={`${card} space-y-3`} onSubmit={publishResults}>
      <h3 className="text-xl font-bold">Administrar resultados</h3>
      <p className={muted}>Comprueba los ganadores oficiales antes de publicarlos.</p>
      {edition.categories.map(category => (
        <label key={category.key} className="block font-semibold">{category.label}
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
  const userId = !session?.isGuest && !session?.user?.is_anonymous ? session?.user?.id : null;
  return <EditionBallot key={userId || 'guest'} userId={userId} isAdmin={isAdmin} onSignIn={onSignIn} />;
}
