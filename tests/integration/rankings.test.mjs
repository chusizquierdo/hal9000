import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fetchBoxOfficePage, fetchRatings, mergeBoxOffice, rankTitles } from '../../src/services/rankings.js';

const title = (id, vote_average, vote_count) => ({ id, vote_average, vote_count });

test('una nota alta con pocos votos pesa menos y el año no condiciona el resultado', () => {
  const items = [
    title('Batman', 9, 560),
    title('Avatar Aang', 8.9, 1533),
    title('Intercambiados', 8.8, 2356),
    title('Socias por accidente', 8.8, 412),
    { ...title('Clásico', 8.7, 20000), release_date: '1972-01-01' },
    { ...title('Estreno', 8.9, 20000), release_date: '2026-01-01' },
  ];
  const result = rankTitles(items, 'movie');
  assert.deepEqual(result.map(item => item.id), ['Estreno', 'Clásico', 'Intercambiados', 'Avatar Aang', 'Batman']);
  assert.equal(result.at(-1).score.toFixed(2), '7.72');
  assert.equal(result.at(-1).vote_average, 9);
});

test('aplica los mínimos por tipo, evita duplicados y corta después de ordenar', () => {
  const items = [title(1, 10, 149), title(2, 8.5, 150), title(3, 10, 0), title(4, null, 3000)];
  assert.deepEqual(rankTitles(items, 'tv').map(item => item.id), [2]);
  assert.deepEqual(rankTitles(items, 'movie'), []);
  const movies = Array.from({ length: 280 }, (_, i) => title(i, 8, 500 + i));
  const top = rankTitles([...movies, ...movies], 'movie');
  assert.equal(top.length, 200);
  assert.equal(top[0].id, 279);
  assert.equal(top.at(-1).id, 80);
});

test('busca más allá de la primera página y mantiene el filtro en todos los grupos', async t => {
  const calls = [];
  t.mock.method(globalThis, 'fetch', async url => {
    const params = new URL(url, 'http://localhost').searchParams;
    assert.equal(params.get('path'), 'discover/tv');
    assert.equal(params.get('with_genres'), '18');
    assert.equal(params.get('sort_by'), 'vote_average.desc');
    const min = Number(params.get('vote_count.gte'));
    const page = Number(params.get('page'));
    calls.push([min, page]);
    const results = page === 2 ? [title(2, 8.9, 20000)] : [title(1, 9, 3000)];
    return Response.json({ results, total_pages: min === 3000 ? 2 : 1 });
  });
  const result = await fetchRatings('tv', '18');
  assert.deepEqual(calls, [[150, 1], [750, 1], [3000, 1], [3000, 2]]);
  assert.deepEqual(result.map(item => item.id), [2, 1]);
});

test('taquilla conserva los importes válidos si faltan fichas y limita el top a cinco páginas', async t => {
  t.mock.method(globalThis, 'fetch', async url => {
    const params = new URL(url, 'http://localhost').searchParams;
    const path = params.get('path');
    if (path === 'discover/movie') {
      assert.equal(params.get('sort_by'), 'revenue.desc');
      return Response.json({ total_pages: 500, results: [1, 2, 3].map(id => ({ id })) });
    }
    if (path === 'movie/1') return new Response(null, {status: 404});
    if (path === 'movie/2') return Response.json({id: 2, revenue: 0});
    return Response.json({id: 3, revenue: 500000000});
  });
  const last = await fetchBoxOfficePage(5);
  assert.equal(last.hasMore, false);
  assert.equal(last.incomplete, true);
  assert.deepEqual(last.items, [{id: 3, revenue: 500000000}]);
  const merged = mergeBoxOffice([{id: 4, revenue: 300000000}, ...last.items], last.items);
  assert.deepEqual(merged.map(item => item.id), [3, 4]);
});

test('un fallo de todas las fichas permite reintentar la página', async t => {
  t.mock.method(globalThis, 'fetch', async url => url.includes('revenue.desc')
    ? Response.json({ results: [{id: 1}], total_pages: 1 })
    : new Response(null, {status: 429}));
  await assert.rejects(fetchBoxOfficePage(1), /429/);
});
