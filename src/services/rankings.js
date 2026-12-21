import { fetchCatalog, tmdbUrl } from './tmdb.js';

// El 7 es una referencia fija del ranking, no una media atribuida a TMDB.
export const BASE_SCORE = 7;
export const RATING_RULES = {
  movie: { limit: 200, thresholds: [500, 2500, 10000], weight: 1000 },
  tv: { limit: 100, thresholds: [150, 750, 3000], weight: 300 },
};

function uniqueTitles(items) {
  return [...new Map(items.map(item => [item.id, item])).values()];
}

export function rankTitles(items, type) {
  const { thresholds, weight, limit } = RATING_RULES[type];
  return uniqueTitles(items)
    .filter(({ vote_count: votes, vote_average: rating }) =>
      Number.isInteger(votes) && votes >= thresholds[0] &&
      Number.isFinite(rating) && rating > 0 && rating <= 10)
    .map(item => ({
      ...item,
      score: (item.vote_count * item.vote_average + weight * BASE_SCORE) / (item.vote_count + weight),
    }))
    .sort((a, b) => b.score - a.score || b.vote_count - a.vote_count || a.id - b.id)
    .slice(0, limit);
}

async function catalog(path, signal) {
  const response = await fetchCatalog(tmdbUrl(path), { signal });
  if (!response.ok) throw new Error(`Error de TMDB (${response.status}) al consultar el ranking`);
  return response.json();
}

export async function fetchRatings(type, genre, signal) {
  // TMDB devuelve 20 títulos por página. Dejamos una página de margen por
  // grupo para compensar duplicados y cambios de orden al ponderar.
  const maxPages = Math.ceil(RATING_RULES[type].limit / 20) + 1;
  const groups = await Promise.all(RATING_RULES[type].thresholds.map(async minimum => {
    const params = new URLSearchParams({
      language: 'es-ES', sort_by: 'vote_average.desc', 'vote_count.gte': minimum,
    });
    if (genre !== 'all') params.set('with_genres', genre);
    const path = `discover/${type}?${params}&page=`;
    const items = [];
    for (let page = 1; page <= maxPages; page++) {
      const data = await catalog(path + page, signal);
      if (signal?.aborted) throw signal.reason;
      items.push(...data.results);
      if (!data.results.length || !(data.total_pages > page)) break;
    }
    return items;
  }));
  return rankTitles(groups.flat(), type);
}

export async function fetchBoxOfficePage(page, signal) {
  const data = await catalog(`discover/movie?language=es-ES&sort_by=revenue.desc&page=${page}`, signal);
  const movies = uniqueTitles(data.results);
  const items = [];
  let detailError;
  // Discover ordena por recaudación pero el importe viene en la ficha.
  // Limitar las consultas simultáneas y tolerar fichas individuales sin datos.
  for (let i = 0; i < movies.length; i += 5) {
    const batch = await Promise.allSettled(movies.slice(i, i + 5).map(movie =>
      catalog(`movie/${movie.id}?language=es-ES`, signal)));
    if (signal?.aborted) throw signal.reason;
    for (const result of batch) {
      if (result.status === 'rejected') {
        detailError = result.reason;
      } else if (Number.isFinite(result.value?.revenue) && result.value.revenue > 0) {
        items.push(result.value);
      }
    }
  }
  if (!items.length && detailError) throw detailError;
  return {
    items,
    incomplete: items.length < movies.length,
    hasMore: page < Math.min(5, data.total_pages),
  };
}

export function mergeBoxOffice(previous, next) {
  return uniqueTitles([...previous, ...next]).sort((a, b) => b.revenue - a.revenue || a.id - b.id);
}
