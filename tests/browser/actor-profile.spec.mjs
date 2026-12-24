import {test,expect} from './fixture.mjs';

test('ficha enriquecida sin popularidad, muestra Óscar, fotos, enlaces y filmografía',async ({page,db})=>{
  const film={id:550,title:'Fight Club',original_title:'Fight Club',media_type:'movie',release_date:'1999-10-15',poster_path:'/movie.jpg',vote_count:1000,vote_average:8.5,character:'Actor'};
  const series={id:550,name:'Test Series',media_type:'tv',first_air_date:'2000-01-01',poster_path:'/series.jpg',vote_count:300,vote_average:9};
  db.historic_oscars=[{Name:'Test Actor',Film:'Fight Club',Ceremony:72,Year:'1999',CanonicalCategory:'ACTOR IN A LEADING ROLE',Winner:'True'},{Name:'Test Actor',Film:'Not in credits',Ceremony:73,Year:'2000',CanonicalCategory:'ACTOR IN A LEADING ROLE',Winner:'True'}];
  await page.route('**/api/tmdb?**',route=>{
    const params=new URL(route.request().url()).searchParams;
    if(params.get('path')==='person/1') return route.fulfill({json:{name:'Test Actor',birthday:'1970-01-01',deathday:'2025-01-02',popularity:777,known_for_department:'Acting',biography:'Biografía de prueba',profile_path:'/test.jpg',external_ids:{imdb_id:'nm0000001'},images:{profiles:[{file_path:'/test.jpg'},{file_path:'/photo.jpg'}]}}});
    if(params.get('path')==='person/1/combined_credits') return route.fulfill({json:{cast:[film,series,{...film,id:777,title:'Estreno futuro',release_date:'2099-01-01',vote_count:0}],crew:[{...film,character:undefined,job:'Producer'}]}});
    return route.fallback();
  });
  await page.goto('/actor/1');
  await expect(page.getByRole('heading',{name:'Test Actor'})).toBeVisible();
  await expect(page.getByText('55 años')).toBeVisible();
  await expect(page.getByText('Interpretación')).toBeVisible();
  await expect(page.getByText('Películas estrenadas')).toBeVisible();
  await expect(page.getByText('Series estrenadas')).toBeVisible();
  await expect(page.getByText(/años entre el primer y último crédito/)).toHaveCount(0);
  await expect(page.getByText('1999–2000', {exact:true})).toHaveCount(0);
  await expect(page.getByText(/Popularidad en la Industria/)).toHaveCount(0);
  await expect(page.getByText('1 premio · 1 nominación')).toBeVisible();
  await expect(page.getByText('Not in credits')).toHaveCount(0);
  await expect(page.getByRole('link',{name:/IMDb/})).toHaveAttribute('href','https://www.imdb.com/name/nm0000001/');
  await expect(page.getByRole('img',{name:'Test Actor · foto 1'})).toBeVisible();
  await expect(page.getByRole('link',{name:'Estreno futuro'})).toBeVisible();
  await page.getByRole('button',{name:/Filmografía completa/}).click();
  await page.getByLabel('Tipo').selectOption('tv');
  await page.getByLabel('Orden').selectOption('rating');
  await expect(page.getByText('1 título', {exact:false})).toBeVisible();
  expect(db.writes).toEqual([]);
});
