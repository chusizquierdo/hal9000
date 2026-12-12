// All TMDB data requests go through our server. Image CDN URLs stay public.
export function tmdbUrl(path) {
  const [endpoint, ...query] = path.split('?');
  const params = new URLSearchParams(query.join('?'));
  params.set('path', endpoint);
  return '/api/tmdb?' + params.toString();
}
