import { webOrigin } from './webOrigin.js';

// All TMDB data requests go through our server. Image CDN URLs stay public.
export function tmdbUrl(path) {
  const [endpoint, ...query] = path.split('?');
  const params = new URLSearchParams(query.join('?'));
  params.set('path', endpoint);
  if (import.meta.env?.CATALOG_PREVIEW && !params.has('feed') && !params.has('debate')) {
    params.set('catalog', '1');
  }
  return webOrigin + '/api/tmdb?' + params.toString();
}

// El servidor publicado es del mismo origen en la web. Las apps usan su
// transporte nativo solo para el catálogo, sin modificar fetch ni Supabase.
export async function fetchCatalog(url, options = {}) {
  if (!webOrigin || !url.startsWith(webOrigin + '/api/tmdb?')) return fetch(url, options);
  const { Capacitor, CapacitorHttp } = await import('@capacitor/core');
  if (!Capacitor.isNativePlatform()) return fetch(url, options);
  return nativeCatalogRequest(CapacitorHttp, url, options.signal);
}

export async function nativeCatalogRequest(http, url, signal) {
  if (signal?.aborted) throw signal.reason || new DOMException('Cancelado', 'AbortError');
  let cancel;
  const aborted = new Promise((_, reject) => {
    cancel = () => reject(signal.reason || new DOMException('Cancelado', 'AbortError'));
    signal?.addEventListener('abort', cancel, { once: true });
  });
  try {
    const request = http.get({ url, responseType: 'json', connectTimeout: 8000, readTimeout: 12000 });
    const { status, data } = await Promise.race([request, aborted]);
    return new Response(JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json' } });
  } finally {
    signal?.removeEventListener('abort', cancel);
  }
}
