import { limited } from '../server/limit.js'
const allowedPath = /^(?:trending\/all\/week|tv\/on_the_air|search\/(?:movie|tv|multi|person)|discover\/(?:movie|tv)|genre\/(?:movie|tv)\/list|(?:movie|tv)\/(?:top_rated|upcoming)|(?:movie|tv)\/\d+(?:\/(?:credits|videos|recommendations|images|keywords|watch\/providers))?|person\/\d+(?:\/(?:combined_credits|movie_credits))?|watch\/providers\/regions)$/;
const allowedParams = new Set(['language','timezone','query','page','region','sort_by','vote_count.gte','with_genres','primary_release_date.lte','primary_release_date.gte','watch_region','with_watch_monetization_types','release_date.gte','release_date.lte','with_release_type','append_to_response','with_watch_providers','with_cast','with_crew','with_people','vote_average.gte','vote_average.lte','primary_release_year','year','with_original_language','first_air_date_year','include_adult','with_runtime.gte','with_runtime.lte','with_companies','with_keywords','without_genres','with_origin_country']);
// Public, read-only catalog filters used by the preview UI. Only copy validated
// values. The target host, locale and region are never supplied by a caller.
const previewFilters = new Map([
  ['sort_by', /^(popularity\.desc|revenue\.desc|release_date\.asc|vote_average\.desc)$/],
  ['vote_count.gte', /^\d{1,8}$/], ['vote_average.gte', /^(?:\d(?:\.\d)?|10(?:\.0)?)$/],
  ['with_genres', /^\d{1,6}$/], ['primary_release_year', /^\d{4}$/], ['with_people', /^\d{1,12}$/],
  ['with_watch_providers', /^\d{1,6}(?:\|\d{1,6}){0,6}$/], ['watch_region', /^ES$/],
  ['with_watch_monetization_types', /^flatrate\|rent\|buy\|free\|ads$/], ['with_release_type', /^3\|2$/],
  ...['primary_release_date.lte','primary_release_date.gte','release_date.lte','release_date.gte']
    .map(name=>[name, /^\d{4}-\d{2}-\d{2}$/]),
]);

function json(res, status, body) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.end(JSON.stringify(body));
}
export function createTmdbHandler(getKey, isPreview = () => false) {
  return async function handler(req, res) {
    const origin = req.headers?.origin;
    res.setHeader('Vary', 'Origin');
    if (origin === 'capacitor://localhost' || origin === 'https://localhost') {
      res.setHeader('Access-Control-Allow-Origin', origin);
    }
    if (req.method !== 'GET') {
      res.setHeader('Allow', 'GET');
      return json(res, 405, { error: 'Method not allowed' });
    }
    const input = new URL(req.url, 'http://localhost').searchParams;
    const path = input.get('path') || '';
    if (!allowedPath.test(path) || input.toString().length > 4096) return json(res, 400, { error: 'Invalid TMDB request' });
    const key = getKey();
    let upstream;
    if (key) {
      upstream = new URL('https://api.themoviedb.org/3/' + path);
      for (const [name, value] of input) {
        if (allowedParams.has(name)) upstream.searchParams.set(name, value);
      }
      const append = upstream.searchParams.get('append_to_response');
      if (append !== null && append !== 'credits' && !(/^person\/\d+$/.test(path) && append === 'images,external_ids')) return json(res, 400, { error: 'Invalid append_to_response' });
      upstream.searchParams.set('api_key', key);
    } else if (isPreview()) {
      // Preview has no key. Read public cards, profiles and catalog searches through
      // the deployed proxy. Never forward headers, credentials or arbitrary params.
      const feed = input.get('feed') === '1' && /^(movie|tv)\/\d+$/.test(path);
      const debate = input.get('debate') === '1' && /^(movie|tv)\/\d+(\/(credits|videos|recommendations|keywords|watch\/providers))?$/.test(path);
      const catalog = input.get('catalog') === '1';
      const detail = catalog && /^(movie|tv)\/\d+(\/(credits|videos|recommendations|images|watch\/providers))?$/.test(path);
      const discover = catalog && /^discover\/(movie|tv)$/.test(path);
      const list = catalog && /^(movie\/upcoming|tv\/on_the_air|trending\/all\/week|watch\/providers\/regions|genre\/(tv|movie)\/list|person\/\d+\/movie_credits)$/.test(path);
      const person = /^person\/\d+(\/combined_credits)?$/.test(path);
      const query = input.get('query')?.trim() || '';
      const search = (/^search\/(person|movie|tv)$/.test(path) || (catalog && path === 'search/multi')) && query.length >= 2 && query.length <= 160;
      if (!feed && !debate && !person && !search && !detail && !discover && !list) return json(res, 503, { error: 'TMDB is not configured' });
      upstream = new URL('https://hal9000movies.vercel.app/api/tmdb');
      upstream.searchParams.set('language', 'es-ES');
      upstream.searchParams.set('path', path);
      if (search) upstream.searchParams.set('query', query);
      if (detail && !input.has('language')) upstream.searchParams.delete('language');
      if (detail && /^movie\/\d+$/.test(path) && input.get('append_to_response') === 'credits') {
        upstream.searchParams.set('append_to_response','credits');
      }
      if (discover) {
        for (const [name,pattern] of previewFilters) {
          const value = input.get(name);
          if (value && pattern.test(value)) upstream.searchParams.set(name,value);
        }
      }
      if (discover || list) {
        if (input.get('region') === 'ES') upstream.searchParams.set('region','ES');
        if (input.get('timezone') === 'Atlantic/Canary') upstream.searchParams.set('timezone','Atlantic/Canary');
      }
      if (search || discover || list) {
        const page = Number(input.get('page'));
        if (Number.isInteger(page) && page > 1 && page <= 500) upstream.searchParams.set('page',String(page));
      }
      if (/^person\/\d+$/.test(path) && input.get('append_to_response') === 'images,external_ids') {
        upstream.searchParams.set('append_to_response', 'images,external_ids');
      }
    } else {
      return json(res, 503, { error: 'TMDB is not configured' });
    }
    try {
      const response = await fetch(upstream, { signal: AbortSignal.timeout(8000), redirect: 'error' });
      if (!response.ok) return json(res, response.status === 429 ? 429 : response.status === 404 ? 404 : 502, { error: 'TMDB request failed' });
      const data = await response.json();
      res.setHeader('Cache-Control', 'public, max-age=60, s-maxage=300, stale-while-revalidate=60');
      return json(res, 200, data);
    } catch {
      return json(res, 502, { error: 'TMDB unavailable' });
    }
  };
}
export default limited(createTmdbHandler(() => process.env.TMDB_API_KEY, () => process.env.VERCEL_ENV === 'preview'), 900, process.env.VERCEL === '1')
