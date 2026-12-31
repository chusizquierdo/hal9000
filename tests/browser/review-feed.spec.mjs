import { test, expect } from './fixture.mjs';

function seed(db) {
  for (let i = 0; i < 35; i++) {
    const id = 8000 + i;
    db.media.push({ id, api_id: String(id), title: 'Registro '+id, media_type: i % 2 ? 'movie' : 'tv' });
    db.reviews.push({ id: 100+i, media_id: id, user_id:'other', rating:i === 0 ? 10 : 7,
      comment:'Comentario '+id, created_at:new Date(Date.UTC(2026,1,i+1)).toISOString(), is_spoiler:i === 34 });
  }
}

test('feed asks only for 16 cards and loads the next slice without duplicate titles', async ({page,db}) => {
  seed(db);
  await page.goto('/');
  await page.getByRole('button',{name:'Filtros'}).click();
  await expect(page.getByRole('heading', {name:'Serie 8034'})).toBeVisible();
  await expect(page.getByText('Comentario 8034')).toHaveCount(0);
  await expect(page.getByText('Mostrando 1 - 16 de 35 títulos')).toBeVisible();
  expect(db.feedReads).toEqual([{offset:0,limit:16,type:undefined,results:16}]);
  await page.getByTitle('Siguiente página').click();
  await expect(page.getByRole('heading', {name:'Serie 8018'})).toBeVisible();
  await expect(page.getByRole('heading', {name:'Serie 8034'})).toHaveCount(0);
  await expect(page.getByText('Mostrando 17 - 32 de 35 títulos')).toBeVisible();
  expect(db.feedReads.at(-1)).toMatchObject({offset:16,limit:16,results:16});
});

test('feed rating and type cover all titles, with links preserving TV type', async ({page,db}) => {
  seed(db);
  await page.goto('/feed');
  await page.getByRole('button',{name:'Filtros'}).click();
  // Verifica las tarjetas ya traducidas antes de cambiar el filtro que cancela la carga anterior.
  const cards = page.getByRole('heading', {level:2, name:/^(Serie|Película) 8[0-9]{3}$/});
  await expect(cards).toHaveCount(16);
  await page.locator('select').nth(0).selectOption('tv');
  await expect(page.getByRole('heading', {level:2, name:/^Serie 8[0-9]{3}$/})).toHaveCount(16);
  await page.locator('select').nth(2).selectOption('rating');
  await expect(cards).toHaveCount(16);
  await expect(page.getByRole('heading', {name:'Serie 8000'})).toBeVisible();
  await expect(page.getByText('Mostrando 1 - 16 de 18 títulos')).toBeVisible();
  expect(db.feedReads.at(-1)).toMatchObject({offset:0,type:'tv',limit:16});
  await page.getByRole('heading', {name:'Serie 8000'}).click();
  await expect(page).toHaveURL(/\/media\/tv\/8000$/);
});

test('localized search can find titles beyond the initial page', async ({page,db}) => {
  seed(db);
  await page.goto('/');
  await page.getByRole('button',{name:'Filtros'}).click();
  await expect(page.getByRole('heading', {name:'Serie 8034'})).toBeVisible();
  await page.getByPlaceholder('Buscar título...').fill('Serie 8000');
  await expect(page.getByRole('heading', {name:'Serie 8000'})).toBeVisible({timeout:15000});
  await expect(page.getByRole('heading', {name:'Serie 8034'})).toHaveCount(0);
  await page.getByPlaceholder('Buscar título...').fill('Sin coincidencias');
  await expect(page.getByText('No hay títulos que coincidan.')).toBeVisible();
});

test('genre and year filters still work across pages', async ({page,db}) => {
  seed(db);
  await page.goto('/');
  await page.getByRole('button',{name:'Filtros'}).click();
  const movie = page.getByRole('heading', {name:'Película 8033'});
  await expect(page.getByRole('heading', {level:2, name:/^(Serie|Película) 8[0-9]{3}$/})).toHaveCount(16);
  await page.locator('select').nth(1).selectOption('Drama');
  await expect(page.getByText('Mostrando 1 - 16 de 18 títulos')).toBeVisible({timeout:15000});
  await expect(page.getByRole('heading', {name:'Película 8033'})).toHaveCount(0);
  await page.locator('select').nth(1).selectOption('all');
  await expect(movie).toBeVisible();
  await page.locator('select').nth(2).selectOption('year_old');
  await expect(page.locator('h2')).toHaveText(Array(16).fill(/^Serie /), {timeout:15000});
});

test('both alphabetic directions ignore opening quotes and reuse the global catalogue', async ({page,db}) => {
  seed(db);
  Object.assign(db.media[0], {title:'Alien', media_type:'movie'});
  Object.assign(db.media[1], {title:'“Cumbres Borrascosas”'});
  Object.assign(db.media[2], {title:'Ágora'});
  Object.assign(db.media[3], {title:'Blade Runner'});
  let release;
  const gate = new Promise(resolve => { release = resolve; });
  let advanced = false;
  const details = [];
  await page.route('**/api/tmdb?**', async route => {
    const path = new URL(route.request().url()).searchParams.get('path');
    if (!advanced || !/^(movie|tv)\/\d+$/.test(path)) return route.fallback();
    details.push(path);
    await gate;
    return route.fallback();
  });
  await page.goto('/');
  await page.getByRole('button',{name:'Filtros'}).click();
  // Wait for the last ordinary card so only the alphabetic page is counted.
  await expect(page.getByRole('heading', {name:'Película 8019'})).toBeVisible();
  expect(db.feedReads).toEqual([{offset:0,limit:16,type:undefined,results:16}]);
  advanced = true;
  try {
    await page.locator('select').nth(2).selectOption('title');
    const cards = page.getByRole('heading', {level:2});
    await expect(cards.nth(0)).toHaveText('Ágora');
    await expect(cards.nth(1)).toHaveText('Alien');
    await expect(cards.nth(2)).toHaveText('Blade Runner');
    await expect(cards.nth(3)).toHaveText('“Cumbres Borrascosas”');
    await expect(page.getByText('Mostrando 1 - 16 de 35 títulos')).toBeVisible();
    await expect.poll(() => details.length).toBeGreaterThan(0);
    expect(details.length).toBeLessThanOrEqual(16);
    expect(db.feedReads).toHaveLength(2);
  } finally { release(); }
  await expect(page.getByRole('heading', {name:'Alien',exact:true})).toBeVisible();
  const cards = page.getByRole('heading', {level:2});
  const sort = page.locator('select').nth(2);
  await sort.selectOption({label:'Alfabético (Z–A)'});
  await expect(cards.nth(0)).toHaveText('Registro 8034');
  await expect(cards.nth(1)).toHaveText('Registro 8033');
  await expect(page.getByRole('heading', {name:'Alien',exact:true})).toHaveCount(0);
  await sort.selectOption({label:'Alfabético (A–Z)'});
  await expect(cards.nth(0)).toHaveText('Ágora');
  await expect(cards.nth(1)).toHaveText('Alien');
  expect(db.feedReads).toHaveLength(2);
});

test('one Spanish genre matches TV combinations and reuses the full catalogue on filter changes', async ({page,db}) => {
  seed(db);
  await page.route('**/api/tmdb?**', route => {
    const path = new URL(route.request().url()).searchParams.get('path');
    if (path === 'tv/8000') return route.fulfill({ json:{name:'Serie 8000', first_air_date:'1990-04-08', genres:[{id:10759,name:'Action & Adventure'},{id:10765,name:'Sci-Fi & Fantasy'}]} });
    if (path === 'movie/8001') return route.fulfill({ json:{title:'Película 8001', release_date:'2000-01-01', genres:[{id:28,name:'Acción'}]} });
    return route.fallback();
  });
  await page.goto('/');
  await page.getByRole('button',{name:'Filtros'}).click();
  const genre = page.locator('select').nth(1);
  await expect(genre.getByRole('option', {name:'Acción',exact:true})).toHaveCount(1);
  await expect(genre.getByRole('option', {name:/Action & Adventure|Sci-Fi & Fantasy|^Kids$|^Soap$|^Talk$/})).toHaveCount(0);
  await genre.selectOption('Acción');
  await expect(page.getByRole('heading', {name:'Serie 8000'})).toBeVisible();
  await expect(page.getByRole('heading', {name:'Película 8001'})).toBeVisible();
  await page.locator('select').nth(2).selectOption('year_old');
  await expect(page.getByRole('heading', {level:2}).first()).toHaveText('Serie 8000');
  await genre.selectOption('Ciencia ficción');
  await expect(page.getByRole('heading', {name:'Película 8001'})).toHaveCount(0);
  await expect(page.getByRole('heading', {name:'Serie 8000'})).toBeVisible();
  expect(db.feedReads.filter(read => read.limit > 16)).toHaveLength(1);
});

test('indexed year and genre filters use one catalogue read and no extra TMDB details', async ({page,db}) => {
  seed(db);
  for (const [i,row] of db.media.entries()) {
    row.feed_release_year = 1980 + i;
    row.feed_genre_ids = i % 2 ? [28] : [10759,10765];
  }
  let filterActive = false;
  const fetched = [];
  await page.route('**/api/tmdb?**', route => {
    if (filterActive) fetched.push(new URL(route.request().url()).searchParams.get('path'));
    return route.fallback();
  });
  await page.goto('/');
  await page.getByRole('button',{name:'Filtros'}).click();
  await expect(page.getByRole('heading', {name:'Película 8019'})).toBeVisible();
  filterActive = true;
  await page.locator('select').nth(2).selectOption('year_old');
  await expect(page.getByRole('heading', {level:2}).first()).toHaveText('Registro 8000');
  await page.locator('select').nth(1).selectOption('Ciencia ficción');
  await expect(page.getByText('Mostrando 1 - 16 de 18 títulos')).toBeVisible();
  await page.locator('select').nth(2).selectOption('year_new');
  await expect(page.getByRole('heading', {level:2}).first()).toHaveText('Registro 8034');
  expect(fetched).toEqual([]);
  expect(db.feedReads.filter(read => read.limit > 16)).toHaveLength(1);
});

test('year sorting fills incomplete metadata without fetching complete titles', async ({page,db}) => {
  seed(db);
  for (const [i,row] of db.media.entries()) {
    row.feed_release_year = 1980 + i;
    row.feed_genre_ids = [28];
  }
  Object.assign(db.media[0], {feed_release_year: null});
  Object.assign(db.media[1], {feed_release_year: null, feed_genre_ids: null});
  let filterActive = false;
  const fetched = [];
  await page.route('**/api/tmdb?**', route => {
    const path = new URL(route.request().url()).searchParams.get('path');
    if (filterActive && /^(movie|tv)\/\d+$/.test(path)) fetched.push(path);
    if (path === 'tv/8000') return route.fulfill({ json:{name:'Serie 8000', first_air_date:'1970-01-01', genres:[{id:18}]} });
    if (path === 'movie/8001') return route.fulfill({ json:{title:'Película 8001', release_date:'1971-01-01', genres:[{id:28}]} });
    return route.fallback();
  });
  await page.goto('/');
  await page.getByRole('button',{name:'Filtros'}).click();
  await expect(page.getByRole('heading', {name:'Película 8019'})).toBeVisible();
  filterActive = true;
  await page.locator('select').nth(2).selectOption('year_old');
  const cards = page.getByRole('heading', {level:2});
  await expect(cards.nth(0)).toHaveText('Serie 8000');
  await expect(cards.nth(1)).toHaveText('Película 8001');
  await page.locator('select').nth(1).selectOption('Acción');
  await expect(cards.nth(0)).toHaveText('Serie 8000');
  expect(fetched.sort()).toEqual(['movie/8001','tv/8000']);
});
