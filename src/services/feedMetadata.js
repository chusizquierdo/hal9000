import { fetchCatalog, tmdbUrl } from './tmdb.js';

const genreById = {
  12: ['Aventura'], 14: ['Fantasía'], 16: ['Animación'], 18: ['Drama'],
  27: ['Terror'], 28: ['Acción'], 35: ['Comedia'], 36: ['Historia'],
  37: ['Western'], 53: ['Suspense'], 80: ['Crimen'], 99: ['Documental'],
  878: ['Ciencia ficción'], 9648: ['Misterio'], 10402: ['Música'],
  10749: ['Romance'], 10751: ['Familia'], 10752: ['Bélica'], 10759: ['Acción', 'Aventura'],
  10762: ['Infantil'], 10763: ['Noticias'], 10764: ['Telerrealidad'],
  10765: ['Ciencia ficción', 'Fantasía'], 10766: ['Telenovela'],
  10767: ['Entrevistas'], 10768: ['Bélica', 'Política'], 10770: ['Película de TV'],
};

export const feedCollator = new Intl.Collator('es', { sensitivity: 'base', ignorePunctuation: true, numeric: true });

export const feedGenres = [...new Set(Object.values(genreById).flat())].sort(feedCollator.compare);

export function normalizeFeedGenres(genres) {
  return [...new Set((genres || []).flatMap(({id}) => genreById[id] || []))];
}

function titleKey(title) {
  return (title || '').normalize('NFC').replace(/^[\p{P}\p{S}\s]+/u, '');
}

export function compareFeedTitles(a, b) {
  return feedCollator.compare(titleKey(a.title), titleKey(b.title)) || feedCollator.compare(String(a.id), String(b.id));
}

const CACHE_PREFIX = 'hal9000.feed-metadata.v1.';
const MAX_CACHE_AGE = 7 * 24 * 60 * 60 * 1000;

export async function enrichFeedCard(item, signal, preserveTitle = false, forceLocalized = false) {
  if (item.metadataAvailable && !forceLocalized) return item;
  const type = item.media_type === 'tv' ? 'tv' : 'movie';
  const key = `${CACHE_PREFIX}${type}.${item.api_id}`;
  let metadata;
  try {
    const saved = JSON.parse(localStorage.getItem(key) || 'null');
    if (saved && Date.now() - saved.savedAt < MAX_CACHE_AGE) metadata = saved.data;
  } catch { /* The feed also works without storage. */ }

  try {
    if (!metadata) {
      const response = await fetchCatalog(tmdbUrl(`${type}/${item.api_id}?language=es-ES&feed=1`), { signal });
      if (!response.ok) return { ...item, tmdbLoaded: true };
      const data = await response.json();
      metadata = {
        title: data.title || data.name || '',
        year: Number((data.release_date || data.first_air_date || '').slice(0, 4)) || 0,
        genres: normalizeFeedGenres(data.genres),
        poster: data.poster_path || '',
      };
      if (!signal.aborted) {
        try {
          localStorage.setItem(key, JSON.stringify({ savedAt: Date.now(), data: metadata }));
        } catch { /* The feed also works without storage. */ }
      }
    }
    return {
      ...item,
      catalogTitle: item.title,
      localizedTitle: metadata.title || item.title,
      title: preserveTitle ? item.title : metadata.title || item.title,
      year: item.year || metadata.year,
      genres: Array.isArray(item.feed_genre_ids) ? item.genres : metadata.genres,
      poster_url: item.poster_url || (metadata.poster ? `https://image.tmdb.org/t/p/w500${metadata.poster}` : ''),
      tmdbLoaded: true,
      metadataAvailable: true,
    };
  } catch {
    return { ...item, tmdbLoaded: true };
  }
}

export async function enrichFeedIndex(rows, signal, forceLocalized = false) {
  const result = Array(rows.length);
  let next = 0;
  await Promise.all(Array.from({ length: Math.min(rows.length, 8) }, async () => {
    while (!signal.aborted && next < rows.length) {
      const index = next++;
      result[index] = await enrichFeedCard(rows[index], signal, false, forceLocalized);
    }
  }));
  return result;
}
