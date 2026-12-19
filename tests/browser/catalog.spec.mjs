import {test,expect} from './fixture.mjs'

test('Tops conserva el tipo de la serie', async ({page})=>{
  await page.goto('/rankings')
  await page.locator('select').first().selectOption('tv')
  await page.getByText('Test Series').click()
  await expect(page).toHaveURL(/media\/tv\/550/)
  await expect(page.getByText('Test Series').first()).toBeVisible()
})

test('búsqueda sin resultados, serie y cambio de país', async ({page})=>{
  await page.goto('/donde-esta')
  const query=page.getByPlaceholder('Busca películas o series...')
  await query.fill('Sin coincidencias')
  await query.press('Enter')
  await expect(page.getByText(/No se encontraron películas/)).toBeVisible()
  await query.fill('Test Series')
  await query.press('Enter')
  await page.getByRole('button',{name:/Test Series/}).click()
  await expect(page).toHaveURL(/donde-esta\/tv\/550/)
  await expect(page.getByText('Cine Local')).toBeVisible()
  await page.locator('select').selectOption('FR')
  await expect(page.getByText(/No hay plataformas/)).toBeVisible()
})

for (const theme of ['light', 'dark']) {
  test('ficha, reparto y filmografía en '+theme, async ({page})=>{
    await page.goto('/media/movie/550')
    if (theme === 'dark') await page.getByRole('button',{name:'Modo oscuro'}).click()
    await page.getByText('Test Actor').first().click()
    await expect(page).toHaveURL(/actor\/1/)
    await expect(page.getByRole('heading',{name:/Filmografía Destacada/})).toBeVisible()
    await page.getByTitle('Fight Club',{exact:true}).click()
    await expect(page).toHaveURL(/media\/movie\/550/)
    await expect(page.getByText('Test synopsis').first()).toBeVisible()
  })
}

test('estrenos cambia el periodo y puede volver',async ({page})=>{
  await page.goto('/upcoming')
  const prev=page.getByRole('button',{name:/Anterior/}).first()
  await expect(prev).toBeDisabled()
  await page.getByRole('button',{name:/Siguientes/}).click()
  await expect(prev).toBeEnabled()
  await prev.click()
  await expect(prev).toBeDisabled()
})

test('tráiler con enlace al vídeo seleccionado',async ({page})=>{
  await page.goto('/trailers')
  await expect(page.getByText('Estreno local')).toBeVisible()
  await expect(page.locator('a[href*="youtube.com/watch"]')).toHaveAttribute('href','https://www.youtube.com/watch?v=local-trailer')
})

test('filtrar por plataforma y abrir sugerencia',async ({page})=>{
  await page.goto('/suggestions')
  await page.getByText('Netflix').first().click()
  await page.getByText('Fight Club').first().click()
  await expect(page).toHaveURL(/media\/movie\/550/)
})

test('leer noticia y volver',async ({page})=>{
  await page.goto('/news')
  await page.getByText('Rodaje local').click()
  await expect(page.getByText(/Crónica completa/)).toBeVisible()
  await page.getByRole('button',{name:/Volver al listado/}).click()
  await expect(page.getByText('Rodaje local')).toBeVisible()
})

test('ranking de críticos abre la reseña y su ficha',async ({page,db})=>{
  db.reviews.push({id:9,user_id:db.user.id,comment:'Comentario local',rating:7,created_at:'2026-01-01',media_items:{id:550,title:'Fight Club',media_type:'movie'}})
  await page.goto('/leaderboard')
  await page.getByPlaceholder(/Buscar usuario/).fill('Test')
  await page.getByText('Tester',{exact:true}).first().click()
  await page.getByText('Fight Club').first().click()
  await expect(page).toHaveURL(/media\/movie\/550/)
})

test('ficha de streaming recupera una respuesta ilegible',async ({page})=>{
  let broken=true
  await page.route('**/api/tmdb?**',route=>{
    if(broken && new URL(route.request().url()).searchParams.get('path')==='movie/550'){
      broken=false
      return route.fulfill({contentType:'application/json',body:'{'})
    }
    return route.fallback()
  })
  await page.goto('/donde-esta/movie/550')
  await expect(page.getByText('No se pudo cargar la ficha.')).toBeVisible()
  await page.getByRole('button',{name:'Reintentar'}).click()
  await expect(page.getByRole('heading',{name:'Fight Club'})).toBeVisible()
})

test('noticias, filtros y secciones de TMDB',async ({page})=>{
  await page.goto('/news')
  const search = page.getByRole('searchbox',{name:'Buscar noticias'})
  await search.fill('inexistente')
  await expect(page.getByText('No hay coincidencias.')).toBeVisible()
  await search.fill('espinof')
  await expect(page.getByText('Rodaje local')).toBeVisible()
  for (const [name,title] of [['Tendencias','Fight Club'],['Series','Test Series'],['Estrenos','Estreno local']]) {
    await page.getByRole('button',{name,exact:true}).click()
    await expect(page.getByRole('link',{name:new RegExp(title)})).toBeVisible()
  }
  await page.getByRole('button',{name:'Mis intereses',exact:true}).click()
  await expect(page.getByText(/Inicia sesión y añade títulos/)).toBeVisible()
})
