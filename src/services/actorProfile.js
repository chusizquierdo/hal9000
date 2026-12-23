// The TMDB credit list can contain multiple characters or jobs for one title.
export const creditTitle = credit => credit.title || credit.name || 'Sin título';
export const creditDate = credit => credit.release_date || credit.first_air_date || '';
export const creditKey = credit => `${credit.media_type}:${credit.id}`;
const normalized = text => String(text || '').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
const validDate = date => /^\d{4}-\d{2}-\d{2}$/.test(date || '') && Number.isFinite(Date.parse(date));

export function ageAt(birthday, end = new Date().toISOString().slice(0, 10)) {
  if (!validDate(birthday) || !validDate(end) || end < birthday) return null;
  return Number(end.slice(0, 4)) - Number(birthday.slice(0, 4)) - (end.slice(5) < birthday.slice(5) ? 1 : 0);
}

export function collectCredits(data) {
  const unique = new Map();
  for (const row of [...(data?.cast || []), ...(data?.crew || [])]) {
    if (!row.id || !['movie','tv'].includes(row.media_type)) continue;
    const key = creditKey(row);
    const previous = unique.get(key);
    const roles = [...new Set([...(previous?.roles || []), row.character || row.job].filter(Boolean))];
    unique.set(key, { ...row, ...(previous || {}), roles });
  }
  return [...unique.values()];
}

export function creditStats(credits, today = new Date().toISOString().slice(0, 10)) {
  const released = credits.filter(c => validDate(creditDate(c)) && creditDate(c) <= today);
  const years = released.map(c => Number(creditDate(c).slice(0, 4)));
  return {
    movies: released.filter(c => c.media_type === 'movie').length,
    series: released.filter(c => c.media_type === 'tv').length,
    first: years.length ? Math.min(...years) : null,
    last: years.length ? Math.max(...years) : null,
    upcoming: credits.filter(c => validDate(creditDate(c)) && creditDate(c) > today).sort((a,b) => creditDate(a).localeCompare(creditDate(b)))
  };
}

export function sortCredits(credits, sort = 'recent') {
  return [...credits].sort((a,b) => sort === 'rating'
    ? (b.vote_count >= 100 ? b.vote_average || 0 : -1) - (a.vote_count >= 100 ? a.vote_average || 0 : -1) || (b.vote_count || 0) - (a.vote_count || 0)
    : creditDate(b).localeCompare(creditDate(a)) || creditTitle(a).localeCompare(creditTitle(b), 'es'));
}

export function featuredCredits(credits) {
  return credits.filter(c => c.poster_path && c.vote_count > 100 && !c.character?.toLowerCase().includes('self'))
    .sort((a,b) => b.vote_count * (b.vote_average || 0) - a.vote_count * (a.vote_average || 0)).slice(0,15);
}

// A name alone is not enough to distinguish homonyms. Corroborate by film credits.
export function matchOscarCredits(rows, credits) {
  const titles = new Map(credits.filter(c => c.media_type === 'movie').flatMap(c => [c.title,c.original_title].filter(Boolean).map(title => [normalized(title),creditTitle(c)])));
  const confirmed = rows.filter(row => row.Film && row.Film.split('|').some(title => titles.has(normalized(title))))
    .map(row => ({...row, displayFilm: row.Film.split('|').map(title => titles.get(normalized(title)) || title).join(' · ')}));
  const extra = confirmed.length ? rows.filter(row => !row.Film && row.Winner === 'True') : [];
  const seen = new Set();
  return [...confirmed, ...extra].sort((a,b) => b.Ceremony - a.Ceremony).filter(row => {
    const key = JSON.stringify([row.Ceremony,row.CanonicalCategory,row.Film,row.Name,row.Winner]);
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

export function profileLinks(ids = {}) {
  const links = [];
  if (/^nm\d+$/.test(ids.imdb_id || '')) links.push(['IMDb', `https://www.imdb.com/name/${ids.imdb_id}/`]);
  for (const [label, key, prefix] of [['Instagram','instagram_id','https://www.instagram.com/'],['Facebook','facebook_id','https://www.facebook.com/'],['X','twitter_id','https://x.com/'],['TikTok','tiktok_id','https://www.tiktok.com/@']]) {
    if (/^[A-Za-z0-9._-]+$/.test(ids[key] || '')) links.push([label,prefix + encodeURIComponent(ids[key])]);
  }
  if (/^Q\d+$/.test(ids.wikidata_id || '')) links.push(['Wikidata',`https://www.wikidata.org/wiki/${ids.wikidata_id}`]);
  if (/^[A-Za-z0-9_-]+$/.test(ids.youtube_id || '')) links.push(['YouTube',`https://www.youtube.com/channel/${ids.youtube_id}`]);
  return links;
}
