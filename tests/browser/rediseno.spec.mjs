import {test,expect} from './fixture.mjs'

test.use({member:true})

function seed(db){
  db.media.push({id:1,api_id:'550',title:'Fight Club',media_type:'movie',poster_url:'https://image.tmdb.org/t/p/w500/poster.jpg'})
  db.reviews.push({id:1,user_id:db.user.id,media_id:1,rating:8,comment:'Inicio [spoiler]secreto[/spoiler]',created_at:'2026-03-08'})
}

const button=(page,name)=>page.getByRole('button',{name,exact:true})
async function chooseFilm(page){
  const search=page.getByPlaceholder('Busca películas o series...')
  await search.fill('Fight Club')
  await search.press('Enter')
  await page.getByRole('button',{name:/Fight Club/}).click()
}

test('menús con teclado, foco de retorno y accesos de una cuenta normal',async ({page})=>{
  await page.goto('/')
  const explore=button(page,'Explorar')
  await explore.press('Enter')
  await expect(explore).toHaveAttribute('aria-expanded','true')
  await explore.press('ArrowDown')
  await expect(page.locator('.hal-menu:visible :focus')).toHaveCount(1)
  await page.keyboard.press('Escape')
  await expect(explore).toBeFocused()
  await expect(explore).toHaveAttribute('aria-expanded','false')
  await button(page,'Perfil de Tester').click()
  await expect(page.locator('header a[href="/settings"]:visible')).toBeVisible()
  await expect(page.locator('header a[href="/admin-panel"]')).toHaveCount(0)
  await page.keyboard.press('Escape')
  await button(page,'Mi cine').click()
  await page.getByRole('link',{name:'Películas pendientes'}).click()
  await expect(page).toHaveURL(/\/watchlist$/)
  await button(page,'Nueva reseña').click()
  await expect(page).toHaveURL(/\/create$/)
})

test('vista persistente, sin spoilers, pendientes y filtros reversibles',async ({page,db})=>{
  seed(db)
  await page.goto('/')
  await expect(page.getByText('Inicio [Spoiler]')).toBeVisible()
  await expect(page.getByText(/secreto/)).toHaveCount(0)
  await expect(page.getByLabel('Ya valorada')).toBeVisible()
  await button(page,'Añadir a pendientes · Fight Club').click()
  await expect.poll(()=>db.watchlist.length).toBe(1)
  await button(page,'Quitar de pendientes · Fight Club').click()
  await expect.poll(()=>db.watchlist.length).toBe(0)
  await button(page,'Vista de lista').click()
  await page.reload()
  await expect(button(page,'Vista de lista')).toHaveAttribute('aria-pressed','true')
  await expect(page.locator('.list .film-card')).toBeVisible()
  await button(page,'Filtros').click()
  await page.getByRole('combobox',{name:'Tipo'}).selectOption('tv')
  await expect(page.getByText('No hay títulos que coincidan.')).toBeVisible()
  await button(page,'Limpiar filtros').click()
  await expect(page.getByRole('heading',{name:'Fight Club'})).toBeVisible()
  await button(page,'Vista de cuadrícula').click()
  await expect(page.locator('.grid .film-card')).toBeVisible()
})

test('medias estrellas, límites y borrador recuperado antes de publicar',async ({page,db})=>{
  await page.goto('/create')
  await chooseFilm(page)
  const slider=page.getByRole('slider',{name:'Tu puntuación'})
  const textarea=page.getByLabel('Escribe tu reseña')
  await expect(textarea).toBeInViewport()
  await slider.press('Home')
  await expect(button(page,'Bajar medio punto')).toBeDisabled()
  await slider.press('End')
  await expect(button(page,'Subir medio punto')).toBeDisabled()
  await slider.press('ArrowLeft')
  await expect(slider).toHaveAttribute('aria-valuenow','9.5')
  await button(page,'Bajar medio punto').click()
  await button(page,'Bajar medio punto').click()
  await textarea.fill('Opinión de prueba')
  await page.reload()
  await chooseFilm(page)
  await expect(textarea).toHaveValue('Opinión de prueba')
  await expect(slider).toHaveAttribute('aria-valuenow','8.5')
  await page.getByRole('button',{name:/Publicar y registrar/i}).click()
  await expect.poll(()=>db.reviews[0]?.rating).toBe(8.5)
})

test('qué ver conserva etiquetas, búsqueda y valores iniciales',async ({page})=>{
  await page.goto('/suggestions')
  const genre=page.getByRole('combobox',{name:'Género'})
  const min=page.getByLabel('Nota mínima')
  await genre.selectOption('878')
  await min.fill('8')
  await button(page,'Netflix').click()
  await expect(button(page,'Netflix')).toHaveAttribute('aria-pressed','true')
  const actor=page.getByLabel('Actor o director')
  await actor.fill('Test Actor')
  const applied=page.waitForRequest(r=>new URL(r.url()).searchParams.has('with_people'))
  await actor.press('Enter')
  await applied
  await button(page,'Limpiar filtros').click()
  await expect(min).toHaveValue('6')
  await expect(genre).toHaveValue('')
  await expect(actor).toHaveValue('')
  await expect(button(page,'Netflix')).toHaveAttribute('aria-pressed','false')
})

test('menús y contenido se adaptan al girar y al cambiar de ancho',async ({page,db})=>{
  seed(db)
  await page.goto('/')
  const first=page.getByRole('heading',{name:'Fight Club'})
  await expect(first).toBeVisible()
  for (const width of [320,360,375,390,430,768,844,1024,1051,1150,1440]) {
    const height=width===844?390:width===1024?768:844
    await page.setViewportSize({width,height})
    await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))))
    expect(await page.evaluate(()=>document.documentElement.scrollWidth),String(width)).toBeLessThanOrEqual(width+1)
    if (width===390) {
      await expect(first).toBeInViewport()
      await expect(page.locator('blockquote')).toBeInViewport()
    }
    await button(page,width<=1050?'Más':'Comunidad').click()
    const menu=page.locator('.hal-menu:visible')
    await expect(menu).toBeVisible()
    const bounds=await menu.boundingBox()
    expect(Math.min(bounds.x,bounds.y)).toBeGreaterThanOrEqual(0)
    expect(bounds.x+bounds.width).toBeLessThanOrEqual(width+1)
    expect(bounds.y+bounds.height).toBeLessThanOrEqual(height+1)
    await page.keyboard.press('Escape')
    await expect(menu).toHaveCount(0)
  }
})

for(const path of ['/create','/donde-esta']){
  test('Buscar se lee en una sola línea en '+path,async ({page})=>{
    await page.goto(path)
    const search=button(page,'Buscar')
    await expect(search).toBeVisible()
    await page.evaluate(()=>document.fonts.ready)
    for (const width of [320,360,375,390,430,541,640,768,1024,1440]) {
      await page.setViewportSize({width,height:844})
      const fits=await search.evaluate(control=>{
        const label=control.querySelector('span')
        const range=document.createRange()
        range.selectNodeContents(label)
        const box=range.getBoundingClientRect()
        const bounds=control.getBoundingClientRect()
        return range.getClientRects().length===1 && box.left>=bounds.left && box.right<=bounds.right &&
          bounds.right<=window.innerWidth && bounds.height>=44 && document.documentElement.scrollWidth<=window.innerWidth+1
      })
      expect(fits,'Ancho '+width).toBe(true)
    }
  })
}
