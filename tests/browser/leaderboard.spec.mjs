import {test,expect} from './fixture.mjs'
import {gameIds,games} from '../../src/games/gameCatalog.js'
import {challengeIds} from '../../src/games/challenges.js'
import {modeIds,duelScoreId} from '../../src/games/duel.js'

const online = process.env.VITE_CINEMA_GAME_SCORES==='true'
const headers={'access-control-allow-origin':'*'}
const profiles=Array.from({length:24},(_,i)=>({
  id:'member-'+i, username:'Usuario '+String(i+1).padStart(2,'0'),review_count:i,
  sopa_easy_time:i+20, sopa_hard_time:100-i, match_normal_score:i*10
}))

async function publicData(page) {
  await page.route('**/rest/v1/hal_public_profiles?**',route=>route.fulfill({headers,json:profiles}))
}

async function pick(page,name) {
  await page.locator('.board-picker').waitFor()
  const toggle=page.locator('.board-toggle')
  if (await toggle.isVisible()) await toggle.click()
  await page.locator('.board-tabs').getByRole('button',{name,exact:true}).click()
}

test('la sala y el panel enlazan las doce clasificaciones con los nombres de los juegos',async({page})=>{
  await page.goto('/juegos')
  for (const id of gameIds) {
    const link=page.getByRole('link',{name:'Clasificación de '+games[id].name,exact:true})
    await expect(link).toHaveAttribute('href','/leaderboard?juego='+(id==='soup'?'sopa':id))
  }
  await page.getByRole('link',{name:'Clasificación de El infiltrado'}).click()
  await expect(page.locator('.board-heading h2')).toHaveText('El infiltrado')
  await expect(page.locator('.board-tabs button')).toHaveCount(13)
  await pick(page,'Duelo de películas')
  await expect(page.getByRole('combobox',{name:'Modalidad'}).locator('option')).toHaveCount(9)
  await page.getByRole('combobox',{name:'Modalidad'}).selectOption('rentabilidad')
  await expect(page.getByRole('link',{name:'Jugar',exact:true})).toHaveAttribute('href','/taquilla?modo=rentabilidad')
  await pick(page,'Críticos')
  await expect(page).toHaveURL(/\/leaderboard$/)
})

test.describe('clasificaciones con sesión',()=>{
  test.use({member:true})
  test('la búsqueda mantiene el puesto y los cambios de dificultad reinician la página',async({page})=>{
    await publicData(page)
    await page.goto('/leaderboard?juego=sopa')
    const rows=page.locator('.board-row')
    await expect(rows).toHaveCount(10)
    await expect(rows.first()).toContainText('Usuario 01')
    await expect(rows.first()).toContainText('0:20 min')
    await page.getByRole('button',{name:'Siguiente página'}).click()
    await expect(rows.first()).toContainText('Usuario 11')
    await page.getByRole('searchbox').fill('Usuario 18')
    await expect(rows).toHaveCount(1)
    await expect(rows.first().locator('.board-position')).toHaveText('18')
    await page.getByRole('button',{name:'Difícil',exact:true}).click()
    await expect(page.getByRole('searchbox')).toHaveValue('')
    await expect(rows.first()).toContainText('Usuario 24')
    await expect(page).toHaveURL(/juego=sopa&nivel=hard/)
    await page.getByRole('link',{name:'Jugar',exact:true}).click()
    await expect(page.locator('[data-r]')).toHaveCount(324)
    await page.getByRole('link',{name:'Clasificación de Sopa de Letras'}).click()
    await expect(page).toHaveURL(/juego=sopa&nivel=hard/)
    await pick(page,'CineMatch')
    await page.getByRole('button',{name:'Medio',exact:true}).click()
    await expect(rows.first()).toContainText('230 pts')
    await page.reload()
    await expect(rows.first()).toContainText('230 pts')
    await page.getByRole('link',{name:'Jugar',exact:true}).click()
    await expect(page.getByRole('link',{name:'Clasificación de CineMatch'})).toHaveAttribute('href','/leaderboard?juego=match&nivel=normal')
  })

  test('cada juego y modalidad lee su propia marca y conserva la selección al recargar',async({page,db})=>{
    const keys=[...challengeIds.filter(game=>game!=='taquilla'),...modeIds.map(duelScoreId)]
    const records=Object.fromEntries(keys.map((key,i)=>[key,100*(i+1)]))
    if (online) {
      await page.route('**/rest/v1/cinema_game_scores*',route=>{
        const field=new URL(route.request().url()).searchParams.get('game').slice(3)
        return route.fulfill({headers,json:[{user_id:db.user.id,score:records[field]}]})
      })
    } else {
      await page.addInitScript(({id,records})=>{
        for(const [key,value] of Object.entries(records))localStorage.setItem('hal:cinema:'+id+':'+key,String(value))
        localStorage.setItem('hal:cinema:another:taquilla','2125')
      },{id:db.user.id,records})
    }
    await page.goto('/leaderboard')
    const row=page.locator('.board-list strong')
    for(const id of challengeIds) {
      await pick(page,games[id].name)
      await expect(row).toHaveText(records[id]+' pts')
    }
    await pick(page,'Duelo de películas')
    const select=page.getByRole('combobox',{name:'Modalidad'})
    for(const mode of modeIds) {
      await select.selectOption(mode)
      await expect(row).toHaveText(records[duelScoreId(mode)]+' pts')
    }
    await page.reload()
    await expect(select).toHaveValue('reparto')
    await expect(row).toHaveText(records['duelo-reparto']+' pts')
    expect(db.writes).toEqual([])
  })
})

if (online) test('la clasificación compartida incluye jugadores más allá del primer grupo de diez',async({page})=>{
  await publicData(page)
  await page.route('**/rest/v1/cinema_game_scores*',route=>{
    const params=new URL(route.request().url()).searchParams
    const players=profiles.map(({id},i)=>({user_id:id,score:100*(i+1)})).reverse()
    const offset=Number(params.get('offset'))||0
    const limit=Number(params.get('limit'))||players.length
    return route.fulfill({headers,json:players.slice(offset,offset+limit)})
  })
  await page.goto('/leaderboard?juego=reparto')
  await expect(page.locator('.board-row').first()).toContainText('2400 pts')
  await page.getByRole('searchbox').fill('Usuario 01')
  await expect(page.locator('.board-position')).toHaveText('24')
  await expect(page.locator('.board-list strong')).toHaveText('100 pts')
})
