import { test, expect } from './fixture.mjs'
import { filmGroups } from '../../src/games/cinemaDeck.js'
import { challengeIds } from '../../src/games/challenges.js'
import { duelModes, modeIds } from '../../src/games/duel.js'

const person = id=>({id,name:'Persona '+id,profile_path:'/test.jpg'})
function movie(id,bridge) {
  const group = theme => filmGroups[theme].findIndex(set=>set.includes(id))
  const director = 100+group('director')
  const saga = group('saga')
  const regulars = filmGroups.actor.flatMap((set,i)=>set.includes(id) ? [person(200+i)] : [])
  const cast = [1,2,3,4].map(number=>person(id*10+1000+number))
  cast[0].character='Angela'
  if (bridge) cast.splice(1,0,person(1))
  return {
    id,title:'Obra '+id,poster_path:'/test.jpg',release_date:(1980+10*group('decade'))+'-05-01',
    belongs_to_collection:saga>=0?{id:saga+1,name:'Saga '+saga}:null,
    overview:'Ángela y su familia regresan al pueblo donde nacieron. Una carta misteriosa les obliga a reparar un antiguo reloj para recuperar el tiempo perdido.',
    genres:[{name:'Fantasía'}], runtime:id, vote_count:id, vote_average:(id%20+1)/10, budget:id*100, revenue:id*200,
    credits:{crew:[{...person(director),job:'Director'}],cast:bridge?cast:[...cast,...regulars]}
  }
}
const online=process.env.VITE_CINEMA_GAME_SCORES==='true'
async function mockCatalog(page) {
  if (online) {
    const scores=new Map()
    await page.route('**/rest/v1/cinema_game_scores*',route=>{
      const headers={'access-control-allow-origin':'*'}
      if(route.request().method()==='POST'){
        const row=route.request().postDataJSON()
        if (!scores.has(row.game) || row.score>scores.get(row.game).score) scores.set(row.game,row)
        return route.fulfill({json:{score:scores.get(row.game).score},headers})
      }
      const game = new URL(route.request().url()).searchParams.get('game')?.slice(3)
      const rows = [...scores.values()].filter(row=>!game || game===row.game)
      return route.fulfill({json:rows,headers})
    })
  }
  await page.route('**/api/tmdb?**',route=>{
    const params = new URL(route.request().url()).searchParams
    const path = params.get('path')
    const duel = new URL(page.url()).pathname==='/taquilla'
    if (path==='discover/movie') {
      const first = 100000+Number(params.get('page'))*20
      if (duel) expect(params.get('sort_by')).not.toBe('vote_average.desc')
      return route.fulfill({json:{results:Array.from({length:20},(_,i)=>movie(first+i))}})
    }
    if (!/^movie\/\d+$/.test(path)) return route.fallback()
    const id = Number(path.split('/')[1])
    const data=movie(id,page.url().endsWith('/seis-grados'))
    if (duel) {
      const index=id%20
      data.release_date=(2005-index)+'-04-03'
      data.revenue=data.budget*(2+index)
      data.credits=params.get('append_to_response')==='credits'
        ? {cast:Array.from({length:3+index},(_,i)=>person(i+1))} : undefined
    }
    return route.fulfill({json:data})
  })
}

const next = async page=>{
  await expect(page.locator('.game-feedback')).toBeVisible()
  await page.locator('.game-feedback button').click()
}

test('los seis retos explican las reglas sin descargar rondas si no hay sesión',async({page})=>{
  await page.goto('/juegos')
  await page.getByRole('button',{name:/Nuevos/}).click()
  await expect(page.locator('.game-card')).toHaveCount(6)
  await expect(page).toHaveURL(/grupo=nuevos/)
  await expect(page.getByRole('link',{name:'El infiltrado',exact:true})).toBeVisible()
  await page.getByRole('button',{name:/Clásicos/}).click()
  await expect(page.locator('.game-card')).toHaveCount(6)
  for(const id of challengeIds) {
    await page.goto('/'+id)
    await expect(page.getByRole('button',{name:'Inicia sesión para jugar'})).toBeVisible()
    await expect(page.locator('.challenge-stage')).toHaveCount(0)
  }
})

test.describe('Nuevos juegos',()=>{
  test.use({member:true})
  test.beforeEach(async({page})=>mockCatalog(page))

  test('el infiltrado da cuatro explicaciones y permite repetir sin sumar dos veces',async({page})=>{
    await page.goto('/infiltrado')
    const themes=new Set()
    for(let i=0;i<4;i++) {
      const note=page.locator('.game-note')
      await expect(note).toBeVisible()
      themes.add(await note.textContent())
      const choices=page.locator('.cinema-choices button')
      await choices.first().click()
      await expect(page.locator('.cinema-choices [data-answer=yes]')).toHaveCount(1)
      await expect(page.locator('.cinema-choices button:disabled')).toHaveCount(4)
      await expect(page.locator('.game-feedback p')).toContainText(/otras tres/i)
      await next(page)
    }
    expect(themes.size).toBe(4)
    await page.getByRole('button',{name:'Volver a jugar'}).click()
    await expect(page.getByText('Ronda 1/4')).toBeVisible()
    await expect(page.getByText('Total: 0 pts')).toBeVisible()
  })

  test('duelo mixto compara las ocho categorías, reinicia la racha y guarda el récord del usuario',async({page,db})=>{
    await page.goto('/taquilla')
    await expect(page.getByRole('heading',{name:'Duelo de películas'})).toBeVisible()
    await expect(page.locator('.duel-modes button')).toHaveCount(9)
    await page.getByRole('button',{name:'Mixto',exact:true}).click()
    const questions=new Set()
    for(let i=0;i<10;i++) {
      const choices=page.locator('.cinema-choices button')
      await expect(choices).toHaveCount(2)
      questions.add(await page.locator('.game-prompt').textContent())
      const ids=(await choices.locator('b').allTextContents()).map(s=>Number(s.split(' ')[1]))
      if (i===3) await expect(page.locator('.duel-streak')).toContainText('Racha de 0')
      const pick = i===2 ? Math.min(...ids) : Math.max(...ids)
      await choices.nth(ids.indexOf(pick)).click()
      await expect(page.locator('.game-feedback')).toHaveAttribute('data-success',String(i!==2))
      await next(page)
    }
    expect(questions.size).toBe(8)
    await expect(page.locator('.game-results>strong')).toHaveText('1450 pts')
    await expect(page.locator('.game-results')).toContainText('Mejor racha de 7')
    await expect(page.getByRole('status')).toContainText(online?'1450 puntos':'este dispositivo')
    await page.getByRole('button',{name:'Cambiar modalidad'}).click()
    await expect(page.getByRole('button',{name:'Mixto',exact:true})).toContainText('1450 pts')
    await page.locator('.game-nav>a').first().click()
    const ticket=page.locator('.game-card').filter({hasText:'Duelo de películas'})
    await expect(ticket).toContainText('Mixto · 1450 pts')
    await ticket.getByRole('link',{name:'Clasificación de Duelo de películas'}).click()
    await expect(page).toHaveURL(/leaderboard\?juego=taquilla&modo=mixto$/)
    await expect(page.locator('.board-list')).toContainText('Tester')
    await expect(page.locator('.board-list')).toContainText('1450 pts')
    expect(db.writes).toEqual([])
  })

  test('duelo deja jugar cada categoría, oculta la fecha y enseña los cálculos',async({page})=>{
    await page.goto('/taquilla?modo=desconocido')
    for (const id of modeIds.slice(1)) {
      const {name,question}=duelModes[id]
      await page.getByRole('button',{name,exact:true}).click()
      await expect(page.locator('.game-prompt')).toHaveText(question)
      if (id==='estreno') await expect(page.locator('.choices-taquilla small')).toHaveCount(0)
      await page.locator('.choices-taquilla button').first().click()
      await expect(page.locator('.choices-taquilla small')).toHaveCount(2)
      if (id==='rentabilidad') await expect(page.locator('.duel-calculation').first()).toContainText('USD ÷')
      await next(page)
      await expect(page.locator('.game-prompt')).toHaveText(question)
      await page.locator('.duel-change').click()
    }
  })

  test('duelo separa los récords de taquilla y estreno y conserva el mixto anterior',async({page,db})=>{
    test.setTimeout(55000)
    if (!online) await page.addInitScript(id=>{
      const key='hal:cinema:'+id+':taquilla'
      if (!localStorage.getItem(key)) localStorage.setItem(key,'225')
    },db.user.id)
    await page.goto('/taquilla')
    if (!online) await expect(page.getByRole('button',{name:'Mixto',exact:true})).toContainText('225 pts')
    for (const id of ['taquilla','estreno']) {
      const {name,question}=duelModes[id]
      const menu=page.getByRole('button',{name,exact:true})
      await expect(menu).not.toContainText('Récord')
      await menu.click()
      for(let i=0;i<10;i++){
        await expect(page.locator('.game-prompt')).toHaveText(question)
        const choices=page.locator('.choices-taquilla button')
        const ids=(await choices.locator('b').allTextContents()).map(s=>Number(s.split(' ')[1]))
        const pick=id==='estreno' && i===0 ? Math.min(...ids) : Math.max(...ids)
        await choices.nth(ids.indexOf(pick)).click()
        await next(page)
      }
      await expect(page.getByRole('status')).toContainText(online?'puntos':'este dispositivo')
      await page.getByRole('button',{name:'Cambiar modalidad'}).click()
    }
    await expect(page.getByRole('button',{name:'Estreno',exact:true})).toContainText('1800 pts')
    await page.reload()
    await expect(page.getByRole('button',{name:'Taquilla',exact:true})).toContainText('2125 pts')
    await expect(page.getByRole('button',{name:'Estreno',exact:true})).toContainText('1800 pts')
    await page.getByRole('button',{name:'Taquilla',exact:true}).click()
    await expect(page.locator('.choices-taquilla button')).toHaveCount(2)
    await page.getByRole('link',{name:'Clasificación de Duelo de películas'}).click()
    await expect(page).toHaveURL(/leaderboard\?juego=taquilla&modo=taquilla$/)
    const board=page.locator('.board-list')
    await expect(board).toContainText('2125 pts')
    const mode=page.getByRole('combobox',{name:'Modalidad'})
    await expect(mode).toHaveValue('taquilla')
    await mode.selectOption('estreno')
    await expect(board).toContainText('1800 pts')
    await expect(board).not.toContainText('2125 pts')
    await page.reload()
    await expect(mode).toHaveValue('estreno')
    await expect(board).toContainText('1800 pts')
    if (!online) {
      await mode.selectOption('mixto')
      await expect(board).toContainText('225 pts')
    }
  })

  test('reparto abre cinco pistas por orden, baja el premio y conserva la marca al recargar',async({page})=>{
    await page.goto('/reparto')
    for(let i=0;i<5;i++){
      await expect(page.locator('.secret-cast img')).toHaveCount(1)
      for(let j=0;j<i;j++) await page.locator('.hint-row button').click()
      await expect(page.locator('.secret-cast img')).toHaveCount(1+i)
      const personId = (await page.locator('.secret-cast b').first().textContent()).split(' ')[1]
      const title='Obra '+Math.floor((Number(personId)-1000)/10)
      await page.locator('.mystery-options button').filter({hasText:title}).click()
      await expect(page.locator('.game-feedback strong')).toContainText('+'+[1000,750,500,250,100][i])
      await next(page)
    }
    await expect(page.locator('.game-results')).toContainText('2600 pts')
    await expect(page.getByRole('status')).toContainText(online?'2600 puntos':'este dispositivo')
    await page.getByRole('link',{name:'Ver clasificación'}).click()
    await expect(page).toHaveURL(/leaderboard\?juego=reparto$/)
    await expect(page.locator('.board-list')).toContainText('2600 pts')
    await page.reload()
    await expect(page.locator('.board-list')).toContainText('2600 pts')
  })

  test('seis grados permite retroceder, encontrar la ruta óptima y revelar otra solución',async({page})=>{
    await page.goto('/seis-grados')
    for(let i=0;i<2;i++) {
      const destination=await page.locator('.degree-header>div:last-child span:last-child').innerText()
      const name=destination.match(/Persona \d+/)[0]
      const targetMovie='Obra '+Math.floor((Number(name.split(' ')[1])-1000)/10)
      const options=page.locator('.degree-options button')
      await options.first().click()
      await page.getByRole('button',{name:'Atrás'}).click()
      await expect(page.locator('.game-prompt')).toContainText('película')
      await options.first().click()
      await page.getByRole('button',{name:'Persona 1',exact:true}).click()
      await page.getByRole('button',{name:targetMovie,exact:true}).click()
      await page.getByRole('button',{name,exact:true}).click()
      await expect(page.locator('.game-feedback')).toContainText('+1000 pts')
      await expect(page.locator('.cinema-path li')).toHaveCount(2)
      await next(page)
    }
    await page.getByText('Ver solución · 0 pts').click()
    await expect(page.locator('.cinema-path li')).toHaveCount(2)
    await next(page)
    await expect(page.locator('.game-results')).toContainText('2000 pts')
  })

  test('dirección prepara cinco tríos diferentes y cuatro retratos por ronda',async({page})=>{
    await page.goto('/direccion')
    const hits=new Set()
    for(let i=0;i<5;i++){
      await expect(page.locator('.director-strip img')).toHaveCount(3)
      await expect(page.locator('.cinema-choices img')).toHaveCount(4)
      const movieId=Number((await page.locator('.director-strip b').first().textContent()).split(' ')[1])
      const name=movie(movieId).credits.crew[0].name
      hits.add(name)
      await page.getByRole('button',{name,exact:true}).click()
      await next(page)
    }
    expect(hits.size).toBe(5)
    await expect(page.locator('.game-results')).toContainText('500 pts')
  })

  test('sinopsis oculta personajes y admite un fallo del catálogo sin reiniciar',async({page})=>{
    await page.goto('/sinopsis')
    await expect(page.locator('.blind-script p')).toContainText('▰▰▰')
    await expect(page.locator('.blind-script p')).not.toContainText('Ángela')
    for(let i=0;i<3;i++)await page.locator('.hint-row button').click()
    await expect(page.locator('.blind-script')).toContainText('Fantasía')
    await expect(page.locator('.challenge-question>span')).toHaveText('250 pts')
    await page.locator('.mystery-options button').first().click()
    const total = await page.locator('.game-stats strong').textContent()
    const fail=route=>route.fulfill({json:{}})
    await page.route('**/api/tmdb?**',fail)
    await next(page)
    await expect(page.getByRole('alert')).toContainText('Conservas tus puntos')
    await page.unroute('**/api/tmdb?**',fail)
    await page.getByText('Reintentar').click()
    await expect(page.locator('.mystery-options button')).toHaveCount(4)
    await expect(page.locator('.game-stats strong')).toHaveText(total)
    await expect(page.getByText('Ronda 2/5')).toBeVisible()
    for(let i=1;i<5;i++) {
      await page.locator('.mystery-options button').first().click()
      await next(page)
    }
    await expect(page.locator('.game-results')).toBeVisible()
  })
})
