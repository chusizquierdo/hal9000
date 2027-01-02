import {test, expect} from './fixture.mjs'

test.use({member:true})

test('Juegos reúne los doce retos, explica las reglas y abre el ranking elegido',async({page,db})=>{
  db.profile.sopa_easy_time=47
  await page.goto('/')
  await page.getByRole('button',{name:page.viewportSize().width<=1050?'Más':'Juegos',exact:true}).click()
  await page.getByRole('link',{name:'Todos los juegos'}).click()
  await expect(page).toHaveURL(/\/juegos$/)
  await expect(page.locator('.game-card')).toHaveCount(12)
  await expect(page.getByText('Récord 8 / 20')).toBeVisible()
  await expect(page.getByText('Fácil 47 s')).toBeVisible()
  await page.getByRole('button',{name:'Cómo jugar a Pixelado'}).click()
  await expect(page.getByRole('dialog')).toContainText('120 puntos')
  await page.keyboard.press('Escape')
  await page.getByRole('link',{name:'Clasificación de Sopa de Letras'}).click()
  await expect(page).toHaveURL(/leaderboard\?juego=sopa$/)
  await expect(page.locator('main button[aria-pressed=true]').first()).toContainText(/Sopa/i)
})

test('Pixelado espera a que se vea el rostro antes de iniciar el reloj',async({page})=>{
  let show
  const loaded = new Promise(resolve=>{show=resolve})
  await page.route('**/w500/test.jpg',async route=>{
    await loaded
    return route.fallback()
  })
  await page.goto('/pixel',{waitUntil:'domcontentloaded'})
  const answer=page.locator('.game-options button').first()
  await expect(answer).toBeDisabled()
  await page.waitForTimeout(800)
  await expect(page.locator('.game-clock')).toHaveText('120 pts')
  show()
  await expect(answer).toBeEnabled()
  await expect(page.locator('.game-clock')).not.toHaveText('120 pts')
})

test('CineMatch rechaza tableros ambiguos y permite volver a empezar',async({page,db})=>{
  const credits='**/api/tmdb?**'
  await page.route(credits,route => {
    if(!new URL(route.request().url()).searchParams.get('path').endsWith('movie_credits')) return route.fallback()
    return route.fulfill({json:{cast:[{id:14,title:'Compartida',poster_path:'/poster.jpg',order:0}]}})
  })
  await page.goto('/match')
  await page.getByRole('button',{name:/Modo Fácil/}).click()
  await expect(page.getByRole('alert')).toContainText('ocho parejas distintas')
  await expect(page.locator('.match-board button')).toHaveCount(0)
  expect(db.writes.filter(w=>w.body.match_easy_score)).toHaveLength(0)
  await page.unroute(credits)
  await page.getByRole('button',{name:'Reintentar'}).click()
  await expect(page.locator('.match-board button')).toHaveCount(16)
})

test('Cronología revela el orden correcto tras el segundo intento',async({page})=>{
  await page.goto('/timeline')
  await page.getByRole('button',{name:'Comprobar orden'}).click()
  await expect(page.getByRole('status')).toContainText('Último intento')
  await page.getByRole('button',{name:/Bajar /}).first().click()
  await page.getByRole('button',{name:/Subir /}).nth(1).click()
  await page.getByRole('button',{name:'Comprobar orden'}).click()
  const years=(await page.locator('.time-list strong').allTextContents()).map(Number)
  expect(years).toHaveLength(5)
  expect(years).toEqual([...years].sort((a,b)=>a-b))
  await expect(page.getByText('Total: 0 pts')).toBeVisible()
})

test('Wordle permite revisar pistas sin gastar intentos y elegir sugerencias con teclado',async({page})=>{
  await page.goto('/wordle')
  const pic=page.locator('.guess-screen img')
  await expect(pic).toBeVisible()
  const first=await pic.getAttribute('src')
  await page.getByRole('button',{name:/Pasar fotograma/}).click()
  await expect(pic).not.toHaveAttribute('src',first)
  await page.locator('.frame-strip button').first().click()
  await expect(pic).toHaveAttribute('src',first)
  const input=page.getByRole('combobox')
  await input.fill('metr')
  await input.press('ArrowDown')
  const option=page.getByRole('option').first()
  await expect(option).toHaveAttribute('aria-selected','true')
  const title=await option.innerText()
  await input.press('Enter')
  await expect(input).toHaveValue(title)
  await expect(page.getByText('Intento 2 / 4')).toBeVisible()
})

test('Wordle no inventa una película cuando no hay cuatro imágenes',async({page})=>{
  await page.route('**/api/tmdb?**', route=>{
    if(!new URL(route.request().url()).searchParams.get('path').endsWith('/images')) return route.fallback()
    return route.fulfill({json:{backdrops:Array(4).fill({file_path:'/same.jpg'})}})
  })
  await page.goto('/wordle')
  await expect(page.getByRole('alert')).toContainText('cuatro fotogramas distintos')
  await page.unroute('**/api/tmdb?**')
  await page.getByRole('button',{name:'Reintentar'}).click()
  await expect(page.getByText('Intento 1 / 4')).toBeVisible()
})

test('Sopa termina por teclado y conserva el mejor tiempo de cada nivel',async({page,db})=>{
  db.profile.sopa_normal_time=90
  await page.goto('/soup')
  await page.getByRole('button',{name:/Fácil/}).click()
  const cells=page.locator('.soup-grid button')
  await expect(cells).toHaveCount(144)
  const letters=await cells.allTextContents()
  const words=await page.locator('.soup-words span').allTextContents()
  expect(words).toHaveLength(10)
  for(const word of words){
    const paths=[1,12,13].map(step=>{
      const start=letters.findIndex((_,i)=>(step===12 || i%12+word.length<=12) &&
        [...word].every((letter,n)=>letters[i+n*step]===letter))
      return {step,start}
    })
    const {step,start}=paths.find(p=>p.start!==-1)
    await cells.nth(start).press('Enter')
    await cells.nth(start+(word.length-1)*step).press('Enter')
  }
  await expect(page.getByText('¡Sopa de letras completada!')).toBeVisible()
  await expect.poll(()=>db.profile.sopa_easy_time).toBeGreaterThan(0)
  expect(db.profile.sopa_normal_time).toBe(90)
})

test('CineMatch guarda la mejor marca y no suma dos veces un acierto',async({page,db})=>{
  db.profile.match_normal_score=700
  await page.goto('/match')
  await page.getByRole('button',{name:/Modo Medio/}).click()
  const board=page.locator('.match-board')
  const actors=board.locator('div').first().locator('button')
  await expect(actors).toHaveCount(8)
  const names=await actors.allTextContents()
  await actors.first().click()
  await board.getByText('Obra de '+names[0],{exact:true}).click()
  await expect(actors.first()).toBeDisabled()
  await expect(page.getByText('100 pts',{exact:true})).toBeVisible()
  for(let n=0;n<3;n++) {
    await actors.nth(1).click()
    await board.getByText('Obra de '+names[2],{exact:true}).click()
  }
  await expect(page.getByText('Te has quedado sin vidas')).toBeVisible()
  await expect(page.getByText('Se mantiene tu marca anterior.')).toBeVisible()
  expect(db.profile.match_normal_score).toBe(700)
})
