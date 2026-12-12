import {test,expect} from './fixture.mjs'

test.use({member:true})
const button=(page,name)=>page.getByRole('button',{name})

test('Quiz completa 20 preguntas y reinicia',async ({page})=>{
  await page.goto('/quiz')
  for(let i=0;i<20;i++){
    const answer=page.locator('button').filter({has:page.getByText(/^a$/i)}).first()
    await answer.click()
    await expect(answer).toBeDisabled()
    await button(page,/Siguiente Archivo|Finalizar Análisis/i).click()
  }
  await expect(page.getByText('Puntuación Final')).toBeVisible()
  await button(page,/Reiniciar Test/i).click()
  await expect(page.getByText(/Pregunta: 1\/20/)).toBeVisible()
})

test('Pixel responde y carga el siguiente rostro',async ({page})=>{
  const request=page.waitForRequest(r=>new URL(r.url()).searchParams.get('path')==='search/person')
  await page.goto('/pixel')
  const name=new URL((await request).url()).searchParams.get('query')
  await page.getByText(name,{exact:true}).first().click()
  await expect(page.getByText(/Concedido/)).toBeVisible()
  await button(page,/Siguiente Rostro/i).click()
  await expect(page.getByText(/Rostro: 2\/20/)).toBeVisible()
})

test('Cronología ordena cinco tarjetas y verifica',async ({page})=>{
  let year=1990
  await page.route('**/api/tmdb?**',async route=>{
    year++
    await route.fulfill({json:{results:[{id:year,title:'Obra '+year,release_date:year+'-01-01'}]}})
  })
  await page.goto('/timeline')
  const titles=page.locator('[draggable=true] h4')
  await expect(titles).toHaveCount(5)
  await button(page,/▼/).first().click()
  for(let i=0;i<5;i++){
    const index=(await titles.allTextContents()).map(s=>s.trim()).indexOf('Obra '+(1991+i))
    expect(index).toBeGreaterThanOrEqual(i)
    for(let j=index;j>i;j--) await button(page,/▲/).nth(j).click()
  }
  await button(page,/Verificar Secuencia/i).click()
  await expect(page.getByText(/Sincronizada/)).toBeVisible()
})

test('Wordle acierta en el cuarto intento sin restar puntos',async ({page})=>{
  const request=page.waitForRequest(r=>new URL(r.url()).searchParams.get('path')==='search/movie')
  await page.goto('/wordle')
  const title=new URL((await request).url()).searchParams.get('query')
  for(let i=0;i<3;i++) await button(page,/Pasar fotograma/).click()
  await expect(page.getByText('Intento 4 / 4')).toBeVisible()
  await page.getByPlaceholder(/Empieza a escribir/).fill(title)
  await button(page,/Probar/).click()
  await expect(page.getByText(/¡Correcto!/)).toBeVisible()
  await expect(page.getByText(/Total: \d+ pts/)).toBeVisible()
})

test('Sopa cambia dificultad y marca una palabra real',async ({page})=>{
  await page.goto('/soup')
  await button(page,/Difícil/).click()
  await expect(page.locator('[data-r]')).toHaveCount(324)
  await button(page,/Salir/).click()
  await button(page,/Fácil/).click()
  const cells=page.locator('[data-r]')
  await expect(cells).toHaveCount(144)
  const letters=await cells.allTextContents()
  const word=await page.locator('div[title]:has(span.truncate)').first().getAttribute('title')
  for(let i=0;i<144;i++) for(const step of [1,12,13]){
    if(step!==12 && i%12+word.length>12) continue
    if(![...word].every((c,j)=>letters[i+j*step]===c)) continue
    await cells.nth(i).dispatchEvent('mousedown')
    await cells.nth(i+(word.length-1)*step).dispatchEvent('mouseover')
    await cells.nth(i).dispatchEvent('mouseup')
    await expect(page.getByTitle(word,{exact:true})).toHaveClass(/line-through/)
    return
  }
  throw Error('Palabra ausente en la cuadrícula')
})

test('CineMatch empareja ocho actores y registra la puntuación',async ({page,db})=>{
  await page.goto('/match')
  await button(page,/Modo Fácil/).click()
  const movies=page.locator('img[alt^="Obra de "]')
  await expect(movies).toHaveCount(8)
  const names=await movies.evaluateAll(nodes=>nodes.map(n=>n.alt.slice(8)))
  for(const name of names){
    await page.getByText(name,{exact:true}).first().click()
    await page.getByText('Obra de '+name,{exact:true}).first().click()
  }
  await expect(page.getByText(/Has completado el panel/)).toBeVisible()
  await expect.poll(()=>db.profile.match_easy_score).toBe(800)
})

test('Cronología rechaza una ronda sin películas y permite reintentar',async ({page})=>{
  let available=false
  let calls=0
  await page.route('**/api/tmdb?**',route=>{
    calls++
    const year=1900+calls
    return route.fulfill({json:{results:available?[{id:year,title:'Obra '+year,release_date:year+'-01-01'}]:[]}})
  })
  await page.goto('/timeline')
  await expect(page.getByRole('alert')).toContainText('No se pudo completar la ronda')
  await expect(button(page,/Verificar Secuencia/i)).toHaveCount(0)
  expect(calls).toBeLessThanOrEqual(15)
  available=true
  await button(page,/Reintentar/i).click()
  await expect(page.locator('[draggable=true] h4')).toHaveCount(5)
})
